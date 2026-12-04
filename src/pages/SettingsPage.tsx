import { useMemo, useRef, useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { DeleteAccountSection } from "@/components/settings/DeleteAccountSection";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  useCategories,
  useCreateCategory,
  useDeleteCategory,
  useUpdateCategory,
} from "@/hooks/useCategories";
import { useApiKeyStatus, useDeleteApiKey, useSaveApiKey } from "@/hooks/useApiKeySettings";
import { useSetPassword } from "@/hooks/usePasswordSettings";
import { useAuth } from "@/context/useAuth";
import ImportWizard from "@/components/settings/ImportWizard";
import NotificationPreferencesSection from "@/components/settings/NotificationPreferencesSection";
import RemindersSection from "@/components/settings/RemindersSection";
import SubcategoryManager from "@/components/settings/SubcategoryManager";
import { useTheme } from "@/hooks/useTheme";
import { apiFetchBlob } from "@/api";
import { CATEGORY_COLORS, getCategoryColor, getCategoryEmoji } from "@/lib/categoryDisplay";
import type { Category } from "@/types/transaction";
import type { ApiKeyProvider } from "@/types/settings";

export default function SettingsPage() {
  const { data: categories = [], isLoading: categoriesLoading } = useCategories();
  const { data: apiKeyStatus, isLoading: apiKeyStatusLoading } = useApiKeyStatus();
  const createCategory = useCreateCategory();
  const deleteCategory = useDeleteCategory();
  const updateCategory = useUpdateCategory();
  const saveApiKey = useSaveApiKey();
  const removeApiKey = useDeleteApiKey();
  const { isDark, toggleTheme } = useTheme();
  const { user, refreshUser } = useAuth();
  const setPassword = useSetPassword();

  const [newCatName, setNewCatName] = useState("");
  const [newCatType, setNewCatType] = useState<"expense" | "income">("expense");
  const [newCatEmoji, setNewCatEmoji] = useState("");
  const [newCatColor, setNewCatColor] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editingCategoryValue, setEditingCategoryValue] = useState("");
  const [savingCategoryId, setSavingCategoryId] = useState<string | null>(null);
  const ignoreCategoryBlurRef = useRef(false);
  const [editingEmojiId, setEditingEmojiId] = useState<string | null>(null);
  const [editingEmojiValue, setEditingEmojiValue] = useState("");
  const ignoreEmojiBlurRef = useRef(false);
  const [provider, setProvider] = useState<ApiKeyProvider>("google");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [isExportingCsv, setIsExportingCsv] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");

  const expenseCategories = categories.filter((cat) => cat.type === "expense");
  const incomeCategories = categories.filter((cat) => cat.type === "income");

  const normalizeCategoryName = (value: string) => value.trim();

  const startCategoryEdit = (category: Category) => {
    setEditingCategoryId(category.id);
    setEditingCategoryValue(category.name);
  };

  const cancelCategoryEdit = () => {
    setEditingCategoryId(null);
    setEditingCategoryValue("");
  };

  const commitCategoryEdit = async (category: Category) => {
    if (savingCategoryId === category.id) return;

    const trimmed = editingCategoryValue.trim();
    if (!trimmed) {
      cancelCategoryEdit();
      return;
    }

    const normalized = normalizeCategoryName(trimmed);
    const currentNormalized = normalizeCategoryName(category.name);
    if (normalized === currentNormalized) {
      cancelCategoryEdit();
      return;
    }

    setSavingCategoryId(category.id);
    try {
      await updateCategory.mutateAsync({ id: category.id, name: trimmed });
      cancelCategoryEdit();
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo actualizar la categoria";
      toast.error(message);
    } finally {
      setSavingCategoryId(null);
    }
  };

  const commitEmojiEdit = async (category: Category) => {
    if (savingCategoryId === category.id) return;

    const trimmed = editingEmojiValue.trim();
    if (trimmed === (category.emoji ?? "")) {
      setEditingEmojiId(null);
      setEditingEmojiValue("");
      return;
    }

    setSavingCategoryId(category.id);
    try {
      await updateCategory.mutateAsync({ id: category.id, emoji: trimmed || null });
      setEditingEmojiId(null);
      setEditingEmojiValue("");
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo actualizar el emoji";
      toast.error(message);
    } finally {
      setSavingCategoryId(null);
    }
  };

  const handleColorChange = async (category: Category, color: string) => {
    setSavingCategoryId(category.id);
    try {
      await updateCategory.mutateAsync({ id: category.id, color });
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo actualizar el color";
      toast.error(message);
    } finally {
      setSavingCategoryId(null);
    }
  };

  const renderCategoryChip = (category: Category) => {
    const isEditing = editingCategoryId === category.id;
    const isEditingEmoji = editingEmojiId === category.id;
    const isSaving = savingCategoryId === category.id;
    const catColor = getCategoryColor(category);

    return (
      <div
        key={category.id}
        className="group flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full border border-border bg-card text-[12.5px] transition-colors hover:border-muted-foreground/40"
      >
        {isEditingEmoji ? (
          <input
            type="text"
            value={editingEmojiValue}
            onChange={(event) => setEditingEmojiValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === "Tab") {
                event.preventDefault();
                ignoreEmojiBlurRef.current = true;
                void commitEmojiEdit(category);
              }
              if (event.key === "Escape") {
                event.preventDefault();
                ignoreEmojiBlurRef.current = true;
                setEditingEmojiId(null);
                setEditingEmojiValue("");
              }
            }}
            onBlur={() => {
              if (ignoreEmojiBlurRef.current) {
                ignoreEmojiBlurRef.current = false;
                return;
              }
              void commitEmojiEdit(category);
            }}
            disabled={isSaving}
            autoFocus
            maxLength={8}
            placeholder=":-)"
            className="w-7 bg-transparent text-[12.5px] outline-none text-center"
          />
        ) : (
          <button
            type="button"
            onClick={() => { setEditingEmojiId(category.id); setEditingEmojiValue(category.emoji ?? ""); }}
            className="w-7 h-5 flex items-center justify-center text-[12.5px] rounded-full transition-colors hover:bg-muted"
            title="Editar emoji"
          >
            {getCategoryEmoji(category) || (
              <span className="text-muted-foreground">:)</span>
            )}
          </button>
        )}

        {isEditing ? (
          <input
            type="text"
            value={editingCategoryValue}
            onChange={(event) => setEditingCategoryValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                ignoreCategoryBlurRef.current = true;
                void commitCategoryEdit(category);
              }
              if (event.key === "Escape") {
                event.preventDefault();
                ignoreCategoryBlurRef.current = true;
                cancelCategoryEdit();
              }
            }}
            onBlur={() => {
              if (ignoreCategoryBlurRef.current) {
                ignoreCategoryBlurRef.current = false;
                return;
              }
              void commitCategoryEdit(category);
            }}
            disabled={isSaving}
            autoFocus
            className="bg-transparent text-[12.5px] outline-none min-w-[120px]"
          />
        ) : (
          <button
            type="button"
            onClick={() => startCategoryEdit(category)}
            className="text-left transition-colors hover:text-foreground"
          >
            {category.name}
          </button>
        )}

        <Popover>
          <PopoverTrigger
            className="p-0.5 rounded transition-opacity opacity-100 hover:bg-muted"
            disabled={isSaving}
          >
            <div
              className="w-3.5 h-3.5 rounded-full border border-border/50"
              style={{ background: catColor }}
            />
          </PopoverTrigger>
          <PopoverContent className="w-auto p-3">
            <div className="flex flex-wrap gap-1 max-w-[164px]">
              {CATEGORY_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => handleColorChange(category, c)}
                  className="w-5 h-5 rounded-full border border-border/50 transition-transform hover:scale-125 focus:scale-125"
                  style={{ background: c }}
                  aria-label={c}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => handleColorChange(category, "")}
              className="mt-2 w-full text-[11px] text-muted-foreground hover:text-foreground transition-colors"
            >
              Quitar color
            </button>
          </PopoverContent>
        </Popover>

        {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
        <button
          type="button"
          onClick={() => setDeleteTarget(category)}
          disabled={isEditing || isEditingEmoji || isSaving}
          className="text-muted-foreground/40 hover:text-destructive text-sm leading-none ml-0.5 transition-opacity disabled:opacity-30"
          aria-label={`Eliminar categoria ${category.name}`}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  };

  const statusText = useMemo(() => {
    if (apiKeyStatusLoading) {
      return "Cargando estado...";
    }
    if (apiKeyStatus?.has_key) {
      const providerLabel = apiKeyStatus.provider === "groq" ? "Groq" : "Google AI Studio";
      return `API key guardada (${providerLabel}).`;
    }
    return "No hay API key guardada.";
  }, [apiKeyStatus?.has_key, apiKeyStatus?.provider, apiKeyStatusLoading]);

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    createCategory.mutate(
      { name: trimmed, type: newCatType, emoji: newCatEmoji || null, color: newCatColor },
      { onSuccess: () => { setNewCatName(""); setNewCatEmoji(""); setNewCatColor(null); } }
    );
  };

  const handleDeleteCategory = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (!deleteTarget) return;
    deleteCategory.mutate(deleteTarget.id, {
      onSuccess: () => setDeleteTarget(null),
    });
  };

  const handleSaveUserApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedApiKey = apiKeyInput.trim();
    if (!normalizedApiKey) {
      toast.error("Ingresá una API key válida");
      return;
    }

    try {
      await saveApiKey.mutateAsync({
        provider,
        api_key: normalizedApiKey,
      });
      setApiKeyInput("");
      toast.success("API key guardada");
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo guardar la API key";
      toast.error(message);
    }
  };

  const handleDeleteUserApiKey = async () => {
    try {
      await removeApiKey.mutateAsync();
      toast.success("API key eliminada");
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo eliminar la API key";
      toast.error(message);
    }
  };

  const handleSetPassword = async () => {
    if (newPassword.length < 8) {
      toast.error("La contraseña debe tener al menos 8 caracteres");
      return;
    }
    if (newPassword !== passwordConfirmation) {
      toast.error("Las contraseñas no coinciden");
      return;
    }

    try {
      await setPassword.mutateAsync(newPassword);
      await refreshUser();
      setNewPassword("");
      setPasswordConfirmation("");
      toast.success("Contraseña creada");
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo crear la contraseña";
      toast.error(message);
    }
  };

  const handleExportCsv = async () => {
    if (isExportingCsv) return;

    setIsExportingCsv(true);
    try {
      const response = await apiFetchBlob("/expenses/export");
      const blob = await response.blob();
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;

      const contentDisposition = response.headers.get("Content-Disposition") || "";
      const filenameMatch = contentDisposition.match(/filename="?([^";]+)"?/i);
      link.download = filenameMatch?.[1] || "transactions.csv";

      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(downloadUrl);
      toast.success("CSV exportado correctamente");
    } catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo exportar el CSV";
      toast.error(message);
    } finally {
      setIsExportingCsv(false);
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="mb-8">
        <div className="font-serif text-2xl font-medium tracking-tight">
          Configuración
        </div>
        <div className="text-[12.5px] text-muted-foreground mt-0.5">
          Preferencias y datos
        </div>
      </div>

      {/* API Key */}
      <section className="mb-8">
        <div className="text-[11px] font-mono tracking-widest uppercase text-muted-foreground/60 mb-3 pb-2 border-b border-border">
          API Key
        </div>

        <Link
          to="/api-keys-guide"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors mb-3"
        >
          ¿Cómo obtengo una key gratis?
          <ExternalLink className="h-3 w-3" />
        </Link>

        <div className="rounded-lg border border-border bg-card p-4 sm:p-5">
          <div className="text-xs text-muted-foreground mb-3">{statusText}</div>

          <form onSubmit={handleSaveUserApiKey} className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="text-xs text-muted-foreground">
                Proveedor
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value as ApiKeyProvider)}
                  className="mt-1 w-full px-3 py-2 border border-border rounded-lg bg-card text-sm outline-none cursor-pointer"
                >
                  <option value="google">Google AI Studio</option>
                  <option value="groq">Groq</option>
                </select>
              </label>

              <label className="text-xs text-muted-foreground">
                API key
                <input
                  type="password"
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder="Pegá tu API key"
                  className="mt-1 w-full px-3 py-2 border border-border rounded-lg bg-card text-sm outline-none transition-colors focus:border-muted-foreground"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                size="sm"
                disabled={saveApiKey.isPending || !apiKeyInput.trim()}
              >
                {saveApiKey.isPending ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Guardando
                  </>
                ) : (
                  "Guardar"
                )}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleDeleteUserApiKey}
                disabled={removeApiKey.isPending}
              >
                {removeApiKey.isPending ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Eliminando
                  </>
                ) : (
                  "Eliminar"
                )}
              </Button>
            </div>
          </form>

          <p className="text-xs text-muted-foreground mt-3">
            Tu API key se almacena encriptada y se usa exclusivamente para procesar tus mensajes con el agente de IA.
          </p>
        </div>
      </section>

      {user && !user.has_password && (
        <section className="mb-8">
          <div className="text-[11px] font-mono tracking-widest uppercase text-muted-foreground/60 mb-3 pb-2 border-b border-border">
            Contraseña
          </div>
          <div className="rounded-lg border border-border bg-card p-4 sm:p-5 space-y-3">
            <p className="text-xs text-muted-foreground">
              Agregá una contraseña para poder entrar también con tu mail.
            </p>
            <input
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Enter") void handleSetPassword(); }}
              placeholder="Nueva contraseña"
              autoComplete="new-password"
              maxLength={128}
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none transition-colors focus:border-muted-foreground"
            />
            <input
              type="password"
              value={passwordConfirmation}
              onChange={(event) => setPasswordConfirmation(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Enter") void handleSetPassword(); }}
              placeholder="Repetí la contraseña"
              autoComplete="new-password"
              maxLength={128}
              className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none transition-colors focus:border-muted-foreground"
            />
            <Button type="button" size="sm" onClick={() => void handleSetPassword()} disabled={setPassword.isPending}>
              {setPassword.isPending ? "Creando..." : "Crear contraseña"}
            </Button>
          </div>
        </section>
      )}

      <RemindersSection />

      <NotificationPreferencesSection />

      {/* Categorías */}
      <section className="mb-8">
        <div className="text-[11px] font-mono tracking-widest uppercase text-muted-foreground/60 mb-3 pb-2 border-b border-border">
          Categorías
        </div>

        {categoriesLoading ? (
          <div className="space-y-3 mb-3">
            <div>
              <Skeleton className="h-4 w-16 mb-2" />
              <div className="flex flex-wrap gap-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={`expense-${i}`} className="h-8 w-24 rounded-full" />
                ))}
              </div>
            </div>
            <div>
              <Skeleton className="h-4 w-16 mb-2" />
              <div className="flex flex-wrap gap-2">
                {Array.from({ length: 2 }).map((_, i) => (
                  <Skeleton key={`income-${i}`} className="h-8 w-24 rounded-full" />
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3 mb-3">
            <div>
              <div className="text-[11px] font-mono tracking-wide uppercase text-muted-foreground mb-1.5">
                Gastos
              </div>
              <div className="flex flex-wrap gap-2">
                {expenseCategories.length === 0 ? (
                  <div className="text-xs text-muted-foreground">Sin categorías de gasto</div>
                ) : (
                  expenseCategories.map((cat) => renderCategoryChip(cat))
                )}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-mono tracking-wide uppercase text-muted-foreground mb-1.5">
                Ingresos
              </div>
              <div className="flex flex-wrap gap-2">
                {incomeCategories.length === 0 ? (
                  <div className="text-xs text-muted-foreground">Sin categorías de ingreso</div>
                ) : (
                  incomeCategories.map((cat) => renderCategoryChip(cat))
                )}
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleAddCategory} className="rounded-lg border border-border bg-card p-4 space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Nueva categoría..."
              className="w-full sm:max-w-[200px] px-3 py-2 border border-border rounded-lg bg-card text-sm outline-none transition-colors focus:border-muted-foreground"
            />
            <select
              value={newCatType}
              onChange={(e) => setNewCatType(e.target.value as "expense" | "income")}
              className="w-full sm:w-auto px-3 py-2 border border-border rounded-lg bg-card text-sm outline-none cursor-pointer"
            >
              <option value="expense">Gasto</option>
              <option value="income">Ingreso</option>
            </select>
            <input
              type="text"
              value={newCatEmoji}
              onChange={(e) => setNewCatEmoji(e.target.value)}
              maxLength={8}
              placeholder=":-)"
              className="w-full sm:w-11 px-3 py-2 border border-border rounded-lg bg-card text-sm outline-none transition-colors focus:border-muted-foreground text-center"
            />
            <Popover>
              <PopoverTrigger className="p-2 border border-border rounded-lg hover:bg-muted transition-colors inline-flex items-center justify-center">
                <div
                  className="w-5 h-5 rounded-full border border-border/50"
                  style={{ background: newCatColor ?? "#8a8a84" }}
                />
              </PopoverTrigger>
              <PopoverContent className="w-auto p-3">
                <div className="flex flex-wrap gap-1 max-w-[164px]">
                  {CATEGORY_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewCatColor(c)}
                      className="w-5 h-5 rounded-full border border-border/50 transition-transform hover:scale-125 focus:scale-125"
                      style={{ background: c }}
                      aria-label={c}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setNewCatColor(null)}
                  className="mt-2 w-full text-[11px] text-muted-foreground hover:text-foreground transition-colors"
                >
                  Usar color por defecto
                </button>
              </PopoverContent>
            </Popover>
            <Button
              type="submit"
              variant="outline"
              size="sm"
              disabled={!newCatName.trim() || createCategory.isPending}
            >
              {createCategory.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                "+ Agregar"
              )}
            </Button>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Tip: usá el selector de emojis de tu teclado
          </p>
        </form>
      </section>

      {/* Subcategorías */}
      <section className="mb-8">
        <div className="text-[11px] font-mono tracking-widest uppercase text-muted-foreground/60 mb-3 pb-2 border-b border-border">
          Subcategorías
        </div>
        <SubcategoryManager
          categories={categories}
          loadingCategories={categoriesLoading}
        />
      </section>

      {/* Apariencia */}
      <section className="mb-8">
        <div className="text-[11px] font-mono tracking-widest uppercase text-muted-foreground/60 mb-3 pb-2 border-b border-border">
          Apariencia
        </div>
        <div className="rounded-lg border border-border bg-card">
          <div className="flex items-center justify-between px-4 py-3.5">
            <div>
              <div className="text-[13.5px]">Modo oscuro</div>
              <div className="text-xs text-muted-foreground mt-0.5">
                Cambia el tema de la interfaz
              </div>
            </div>
            <button
              onClick={toggleTheme}
              className={`relative w-9 h-5 rounded-full transition-colors flex-shrink-0 ${
                isDark ? "bg-green-500" : "bg-border"
              }`}
            >
              <div
                className={`absolute top-[3px] left-[3px] w-3.5 h-3.5 rounded-full bg-white shadow-sm transition-transform ${
                  isDark ? "translate-x-4" : ""
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      {/* Exportación */}
      <section className="mb-8">
        <div className="text-[11px] font-mono tracking-widest uppercase text-muted-foreground/60 mb-3 pb-2 border-b border-border">
          Exportación
        </div>
        <div className="rounded-lg border border-border bg-card p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-[13.5px]">Exportar transacciones</div>
              <div className="text-xs text-muted-foreground mt-0.5">
                Descargá todas tus transacciones en un archivo CSV.
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={handleExportCsv}
              disabled={isExportingCsv}
            >
              {isExportingCsv ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Exportando
                </>
              ) : (
                "Exportar CSV"
              )}
            </Button>
          </div>
        </div>
      </section>

      <ImportWizard />

      {/* Delete Account */}
      <DeleteAccountSection />

      {/* Delete category confirm */}
      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar categoría?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará la categoría "{deleteTarget?.name}". Esta acción no
              se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteCategory}
              disabled={deleteCategory.isPending}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {deleteCategory.isPending && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
