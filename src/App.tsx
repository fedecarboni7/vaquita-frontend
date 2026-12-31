import { useEffect } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import ChatPage from "./pages/ChatPage";
import LoginPage from "./pages/LoginPage";
import TransactionsPage from "./pages/TransactionsPage";
import AccountsPage from "./pages/AccountsPage";
import SettingsPage from "./pages/SettingsPage";
import PrivacyPage from "./pages/PrivacyPage";
import ApiKeysGuidePage from "./pages/ApiKeysGuidePage";
import StatsPage from "./pages/StatsPage";
import ProtectedRoute from "./components/ProtectedRoute";
import AppLayout from "./components/layout/AppLayout";
import VerifyEmailPage from "./pages/VerifyEmailPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";

const pageTitles: Record<string, string> = {
  "/": "Agente",
  "/transactions": "Registros",
  "/stats": "Estadísticas",
  "/accounts": "Cuentas",
  "/settings": "Configuración",
  "/privacy": "Privacidad",
  "/api-keys-guide": "API Keys",
  "/login": "Iniciar sesión",
  "/verify-email": "Verificar email",
  "/forgot-password": "Restablecer contraseña",
  "/reset-password": "Nueva contraseña",
};

function PageTitle() {
  const { pathname } = useLocation();

  useEffect(() => {
    const pageTitle = pageTitles[pathname];
    document.title = pageTitle ? `Vaquita | ${pageTitle}` : "Vaquita";
  }, [pathname]);

  return null;
}

function App() {
  return (
    <BrowserRouter>
      <PageTitle />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/" element={<ChatPage />} />
            <Route path="/transactions" element={<TransactionsPage />} />
            <Route path="/stats" element={<StatsPage />} />
            <Route path="/accounts" element={<AccountsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/api-keys-guide" element={<ApiKeysGuidePage />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;