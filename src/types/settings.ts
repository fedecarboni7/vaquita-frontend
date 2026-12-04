export type ApiKeyProvider = "google" | "groq";

export interface ApiKeyStatusResponse {
  provider: ApiKeyProvider | null;
  has_key: boolean;
}

export interface ApiKeyUpsertRequest {
  provider: ApiKeyProvider;
  api_key: string;
}

export interface NotificationPreferences {
  email_reminders_enabled: boolean;
  email_card_alerts_enabled: boolean;
}

export type NotificationPreferencesUpdate = Partial<NotificationPreferences>;
