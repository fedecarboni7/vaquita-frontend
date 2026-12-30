import { useState, useCallback, type ChangeEvent, type KeyboardEvent } from "react";
import { Calculator } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { getRawAmount, sanitizeAmountInput } from "@/lib/amountInput";
import { cn } from "@/lib/utils";

interface AmountInputProps {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onValueChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  suffix?: string;
}

function formatForDisplay(value: number | null): string {
  if (value == null || !Number.isFinite(value)) {
    return "0";
  }
  return new Intl.NumberFormat("es-AR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
}

function sanitizeExpression(expr: string): string {
  return expr.replace(/[^0-9+\-*/.()]/g, "");
}

function evaluateExpression(expr: string): number | null {
  if (!expr.trim()) {
    return null;
  }
  try {
    const sanitized = sanitizeExpression(expr);
    const result = Function("return " + sanitized)();
    if (typeof result !== "number" || !Number.isFinite(result)) {
      return null;
    }
    return result;
  } catch {
    return null;
  }
}

function toggleSign(value: string): string {
  if (!value || value === "0") {
    return "0";
  }
  return value.startsWith("-") ? value.slice(1) : "-" + value;
}

function computeResult(prev: string, current: string, op: string): string {
  const a = parseFloat(prev);
  const b = parseFloat(current);
  switch (op) {
    case "+":
      return (a + b).toString();
    case "-":
      return (a - b).toString();
    case "*":
      return (a * b).toString();
    case "/":
      return b !== 0 ? (a / b).toString() : "0";
    default:
      return current;
  }
}

function toDisplayOperator(op: string | null): string {
  switch (op) {
    case "+":
      return "+";
    case "-":
      return "−";
    case "*":
      return "×";
    case "/":
      return "÷";
    default:
      return "";
  }
}

export default function AmountInput({
  value,
  onChange,
  onValueChange,
  placeholder = "0,00",
  className,
  suffix,
}: AmountInputProps) {
  const baseButtonClass = "h-9 rounded-md border text-sm font-medium border-white/10 hover:bg-white/10 transition-colors";
  const operatorButtonClass = "bg-[var(--color-background-info)] text-[var(--color-text-info)]";
  const [isOpen, setIsOpen] = useState(false);
  const [currentValue, setCurrentValue] = useState("0");
  const [result, setResult] = useState<number | null>(null);
  const [confirmedResult, setConfirmedResult] = useState<number | null>(null);
  const [previousValue, setPreviousValue] = useState<string | null>(null);
  const [operator, setOperator] = useState<string | null>(null);
  const [shouldResetDisplay, setShouldResetDisplay] = useState(false);

  const handleClose = useCallback(() => {
    setIsOpen(false);
    setCurrentValue("0");
    setResult(null);
    setConfirmedResult(null);
    setPreviousValue(null);
    setOperator(null);
    setShouldResetDisplay(false);
  }, []);

  const handleOpenChange = useCallback(
    (open: boolean) => {
      setIsOpen(open);
      if (open) {
        const rawAmount = getRawAmount(value);
        const sanitized = sanitizeAmountInput(rawAmount).replace(/,/g, ".");
        const numericValue = Number.parseFloat(sanitized);
        setCurrentValue(Number.isFinite(numericValue) && numericValue !== 0 ? sanitized : "0");
        setConfirmedResult(Number.isFinite(numericValue) && numericValue !== 0 ? numericValue : null);
        setResult(null);
        setPreviousValue(null);
        setOperator(null);
        setShouldResetDisplay(false);
      }
    },
    [value]
  );

  const setConfirmedValue = useCallback((value: string) => {
    const numericValue = Number.parseFloat(value);
    setConfirmedResult(Number.isFinite(numericValue) ? numericValue : null);
  }, []);

  const handleCurrentValueChange = (event: ChangeEvent<HTMLInputElement>) => {
    const nextValue = event.target.value.replace(",", ".");
    if (!/^-?\d*\.?\d*$/.test(nextValue)) {
      return;
    }

    setCurrentValue(nextValue);
    setShouldResetDisplay(false);
    const numericValue = Number.parseFloat(nextValue);
    const confirmedValue = Number.isFinite(numericValue) ? numericValue : null;
    setResult(confirmedValue);
    setConfirmedResult(confirmedValue);
  };

  const handleUseResult = useCallback(() => {
    if (confirmedResult != null && Number.isFinite(confirmedResult)) {
      const rawValue = confirmedResult.toString();
      onValueChange(rawValue);
    }
    handleClose();
  }, [confirmedResult, onValueChange, handleClose]);

  const handleCalculatorKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }

    const { key } = event;
    const isValueInput = event.target instanceof HTMLInputElement;
    const isValueEntry = /^\d$/.test(key) || key === "." || key === ",";

    if (isValueInput && (isValueEntry || key === "Backspace" || key === "Delete")) {
      if (shouldResetDisplay && isValueEntry) {
        event.preventDefault();
        handleKeyPress(key === "." ? "," : key);
      }
      return;
    }

    const calculatorKey = /^\d$/.test(key)
      ? key
      : key === "." || key === ","
        ? ","
        : key === "Backspace"
          ? "⌫"
          : key === "Delete" || key.toLowerCase() === "c"
            ? "C"
            : key === "Enter" || key === "="
              ? "="
              : key === "x" || key === "X"
                ? "*"
                : ["/", "*", "+", "-"].includes(key)
                  ? key
                  : null;

    if (calculatorKey !== null) {
      event.preventDefault();
      handleKeyPress(calculatorKey);
    }
  };

  const handleKeyPress = useCallback((key: string) => {
    setCurrentValue((prev) => {
      let nextValue = prev;

      if (key === "⌫") {
        if (prev === "0") {
          return prev;
        }
        nextValue = prev.slice(0, -1) || "0";
        setResult(evaluateExpression(nextValue));
        setConfirmedValue(nextValue);
        return nextValue;
      }

      switch (key) {
        case "C":
          setResult(null);
          setConfirmedResult(null);
          setPreviousValue(null);
          setOperator(null);
          setShouldResetDisplay(false);
          return "0";
        case "±":
          nextValue = toggleSign(prev);
          setResult(evaluateExpression(nextValue));
          setConfirmedValue(nextValue);
          return nextValue;
        case ",":
          if (shouldResetDisplay) {
            nextValue = "0.";
            setShouldResetDisplay(false);
          } else if (!prev.includes(".")) {
            nextValue = prev === "0" ? "0." : prev + ".";
          } else {
            nextValue = prev;
          }
          setResult(evaluateExpression(nextValue));
          setConfirmedValue(nextValue);
          return nextValue;
        case "=": {
          if (!operator || previousValue === null) {
            return prev;
          }
          const computed = computeResult(previousValue, prev || "0", operator);
          setPreviousValue(null);
          setOperator(null);
          setShouldResetDisplay(true);
          setResult(Number.parseFloat(computed));
          setConfirmedResult(Number.parseFloat(computed));
          return computed;
        }
        case "+":
        case "-":
        case "*":
        case "/": {
          const activeValue = prev || "0";
          if (previousValue === null) {
            setPreviousValue(activeValue);
          } else if (operator && !shouldResetDisplay) {
            const computed = computeResult(previousValue, activeValue, operator);
            setPreviousValue(computed);
            setResult(parseFloat(computed));
            nextValue = activeValue;
          }
          setOperator(key);
          setShouldResetDisplay(true);
          return activeValue;
        }
        default:
          if (key === "00") {
            if (shouldResetDisplay) {
              nextValue = "0";
              setShouldResetDisplay(false);
            } else {
              nextValue = prev === "0" ? "0" : prev + "00";
            }
            setResult(evaluateExpression(nextValue));
            setConfirmedValue(nextValue);
            return nextValue;
          }
          if (/^\d$/.test(key)) {
            if (shouldResetDisplay) {
              nextValue = key;
              setShouldResetDisplay(false);
            } else {
              nextValue = prev === "0" ? key : prev + key;
            }
            setResult(evaluateExpression(nextValue));
            setConfirmedValue(nextValue);
            return nextValue;
          }
          return prev;
      }
    });
  }, [operator, previousValue, shouldResetDisplay, setConfirmedValue]);

  const displayResult = result != null && Number.isFinite(result)
    ? formatForDisplay(result)
    : "";
  const displayConfirmedResult = confirmedResult != null && Number.isFinite(confirmedResult)
    ? formatForDisplay(confirmedResult)
    : "0";
  const displayExpression = previousValue && operator
    ? shouldResetDisplay
      ? `${previousValue} ${toDisplayOperator(operator)}`
      : `${previousValue} ${toDisplayOperator(operator)} ${currentValue}`
    : currentValue === "0"
      ? ""
      : currentValue;

  return (
    <div className="min-w-0">
      <div className="relative min-w-0">
        <input
          type="text"
          inputMode="decimal"
          value={value}
          onChange={onChange}
          className={cn(className, "min-w-0 w-full pr-11", suffix && "pr-20")}
          placeholder={placeholder}
        />
        {suffix && (
          <span className="pointer-events-none absolute right-11 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
            {suffix}
          </span>
        )}
        <Popover open={isOpen} onOpenChange={handleOpenChange}>
          <PopoverTrigger
            render={
              <button
                type="button"
                className="absolute right-0 top-0 flex h-full w-10 items-center justify-center border-l border-border bg-transparent text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                aria-label="Abrir calculadora"
              />
            }
          >
            <Calculator className="h-4 w-4 text-muted-foreground" />
          </PopoverTrigger>
          <PopoverContent className="w-[220px] p-2" onKeyDown={handleCalculatorKeyDown}>
          <div
            className="bg-secondary rounded-md p-[10px] mb-2"
            style={{ background: "var(--color-background-secondary)" }}
          >
            <div className="text-xs text-muted-foreground truncate mb-1">{displayExpression}</div>
            <input
              type="text"
              inputMode="decimal"
              aria-label="Valor de la calculadora"
              autoComplete="off"
              spellCheck={false}
              value={currentValue}
              onChange={handleCurrentValueChange}
              className="w-full bg-transparent text-lg font-medium outline-none"
            />
            {displayResult && (
              <div className="text-xs text-muted-foreground text-right">{displayResult}</div>
            )}
          </div>
          <div className="grid grid-cols-4 gap-1">
            {[
              { key: "C" },
              { key: "⌫" },
              { key: "±" },
              { key: "/", display: "÷", isOperator: true },
            ].map(({ key, display, isOperator }) => (
              <button
                key={display ?? key}
                type="button"
                onClick={() => handleKeyPress(key)}
                className={cn(baseButtonClass, isOperator && operatorButtonClass)}
                style={{
                  borderRadius: "var(--border-radius-md)",
                }}
              >
                {display ?? key}
              </button>
            ))}
            {[
              { key: "7" },
              { key: "8" },
              { key: "9" },
              { key: "*", display: "×", isOperator: true },
            ].map(({ key, display, isOperator }) => (
              <button
                key={display ?? key}
                type="button"
                onClick={() => handleKeyPress(key)}
                className={cn(baseButtonClass, isOperator && operatorButtonClass)}
                style={{
                  borderRadius: "var(--border-radius-md)",
                }}
              >
                {display ?? key}
              </button>
            ))}
            {[
              { key: "4" },
              { key: "5" },
              { key: "6" },
              { key: "-", display: "−", isOperator: true },
            ].map(({ key, display, isOperator }) => (
              <button
                key={display ?? key}
                type="button"
                onClick={() => handleKeyPress(key)}
                className={cn(baseButtonClass, isOperator && operatorButtonClass)}
                style={{
                  borderRadius: "var(--border-radius-md)",
                }}
              >
                {display ?? key}
              </button>
            ))}
            {[
              { key: "1" },
              { key: "2" },
              { key: "3" },
              { key: "+", isOperator: true },
            ].map(({ key, isOperator }) => (
              <button
                key={key}
                type="button"
                onClick={() => handleKeyPress(key)}
                className={cn(baseButtonClass, isOperator && operatorButtonClass)}
                style={{
                  borderRadius: "var(--border-radius-md)",
                }}
              >
                {key}
              </button>
            ))}
            {[
              { key: "0" },
              { key: "00" },
              { key: "," },
              { key: "=" },
            ].map(({ key }) => (
              <button
                key={key}
                type="button"
                onClick={() => handleKeyPress(key)}
                className={baseButtonClass}
                style={{
                  borderRadius: "var(--border-radius-md)",
                }}
              >
                {key}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleUseResult}
            className="w-full h-9 mt-2 rounded-md border text-sm font-medium bg-transparent hover:bg-secondary transition-colors"
            style={{
              border: "0.5px solid var(--color-border-tertiary)",
              borderRadius: "var(--border-radius-md)",
            }}
          >
            Usar {displayConfirmedResult}
          </button>
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}