import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

export const GOOGLE_CALENDAR_SCOPES = [
  "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
  "https://www.googleapis.com/auth/calendar.events",
] as const;

const GOOGLE_CALENDAR_APPOINTMENT_ORIGIN = "https://shehealy.com";

export function buildGoogleCalendarHealerAppointmentUrl(
  appointmentId: string,
): string {
  return `${GOOGLE_CALENDAR_APPOINTMENT_ORIGIN}/healer/consultations/${encodeURIComponent(appointmentId)}`;
}

export type GoogleCalendarSyncAction = "upsert" | "delete";

export type GoogleCalendarSyncQueueStatus =
  | "pending"
  | "processing"
  | "succeeded"
  | "failed"
  | "cancelled";

export type GoogleCalendarConnectionStatus =
  | "not_connected"
  | "connected"
  | "error"
  | "disconnected";

export type GoogleCalendarConnectionSummary = {
  connected: boolean;
  google_account_email: string | null;
  selected_calendar_id: string | null;
  selected_calendar_summary: string | null;
  sync_enabled: boolean;
  sync_status: GoogleCalendarConnectionStatus;
  last_error: string | null;
  connected_at: string | null;
  disconnected_at: string | null;
};

export type GoogleCalendarOption = {
  id: string;
  summary: string;
  primary: boolean;
  access_role: string;
};

export type GoogleCalendarEventPayload = {
  summary: string;
  description: string;
  start: {
    dateTime: string;
  };
  end: {
    dateTime: string;
  };
  visibility: "private";
  transparency: "opaque";
  location?: string;
  reminders: {
    useDefault: true;
  };
  extendedProperties: {
    private: {
      shehealyAppointmentId: string;
    };
  };
};

type AppointmentStatus =
  | "payment_pending"
  | "requested"
  | "confirmed"
  | "completed"
  | "cancelled"
  | "no_show"
  | "payment_failed"
  | "payment_expired"
  | string;

type HealerGoogleCalendarConnectionRow = {
  id: string;
  healer_user_id: string;
  google_account_email: string | null;
  refresh_token_encrypted: string | null;
  access_token_encrypted: string | null;
  access_token_expires_at: string | null;
  selected_calendar_id: string | null;
  selected_calendar_summary: string | null;
  scopes: string[] | null;
  sync_enabled: boolean;
  sync_status: GoogleCalendarConnectionStatus;
  last_error: string | null;
  connected_at: string | null;
  disconnected_at: string | null;
  created_at: string;
  updated_at: string;
};

type AppointmentGoogleCalendarEventRow = {
  id: string;
  appointment_id: string;
  healer_user_id: string;
  calendar_id: string;
  provider_event_id: string | null;
  provider_event_etag: string | null;
  html_link: string | null;
  sync_status: "synced" | "deleted" | "failed";
  last_synced_at: string | null;
  last_error: string | null;
};

type GoogleCalendarSyncJobRow = {
  id: string;
  appointment_id: string;
  healer_user_id: string;
  action: GoogleCalendarSyncAction;
  queue_status: GoogleCalendarSyncQueueStatus;
  retry_count: number;
};

type AppointmentSyncLookup = {
  id: string;
  healie_user_id: string;
  healer_user_id: string;
  slot_id: string | null;
  starts_at: string;
  ends_at: string | null;
  mode: string;
  status: AppointmentStatus;
};

type GoogleCalendarListEntry = {
  id?: string;
  summary?: string;
  primary?: boolean;
  accessRole?: string;
};

type GoogleTokenResponse = {
  access_token?: string;
  expires_in?: number;
  refresh_token?: string;
  scope?: string;
  token_type?: string;
  error?: string;
  error_description?: string;
};

type GoogleEventResponse = {
  id?: string;
  etag?: string;
  htmlLink?: string;
  error?: {
    code?: number;
    message?: string;
  };
};

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_CALENDAR_API_BASE = "https://www.googleapis.com/calendar/v3";
const TOKEN_ENCRYPTION_VERSION = "v1";
const OAUTH_STATE_TTL_MS = 10 * 60_000;
const DEFAULT_APPOINTMENT_DURATION_MINUTES = 30;
const MAX_DISPATCH_BATCH_SIZE = 20;
const MAX_SYNC_ATTEMPTS = 5;
const RETRY_DELAYS_MINUTES = [5, 15, 60, 360, 1440] as const;

function getGoogleClientId(): string | null {
  return process.env.GOOGLE_CLIENT_ID?.trim() || null;
}

function getGoogleClientSecret(): string | null {
  return process.env.GOOGLE_CLIENT_SECRET?.trim() || null;
}

function getGoogleRedirectUri(): string | null {
  return process.env.GOOGLE_CALENDAR_REDIRECT_URI?.trim() || null;
}

function getGoogleTokenEncryptionKey(): string | null {
  return process.env.GOOGLE_TOKEN_ENCRYPTION_KEY?.trim() || null;
}

export function getGoogleCalendarSyncSecret(): string | null {
  return (
    process.env.GOOGLE_CALENDAR_SYNC_SECRET?.trim() ||
    process.env.CRON_SECRET?.trim() ||
    null
  );
}

function assertGoogleOAuthConfig(): {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
} {
  const clientId = getGoogleClientId();
  const clientSecret = getGoogleClientSecret();
  const redirectUri = getGoogleRedirectUri();

  if (!clientId) {
    throw new Error("Missing env var: GOOGLE_CLIENT_ID");
  }

  if (!clientSecret) {
    throw new Error("Missing env var: GOOGLE_CLIENT_SECRET");
  }

  if (!redirectUri) {
    throw new Error("Missing env var: GOOGLE_CALENDAR_REDIRECT_URI");
  }

  return { clientId, clientSecret, redirectUri };
}

function assertTokenEncryptionKey(): string {
  const key = getGoogleTokenEncryptionKey();

  if (!key) {
    throw new Error("Missing env var: GOOGLE_TOKEN_ENCRYPTION_KEY");
  }

  return key;
}

function getEncryptionKeyBuffer(): Buffer {
  return createHash("sha256").update(assertTokenEncryptionKey()).digest();
}

function encodeBase64Url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

function decodeBase64Url(input: string): Buffer {
  return Buffer.from(input, "base64url");
}

function encryptToken(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKeyBuffer(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return [
    TOKEN_ENCRYPTION_VERSION,
    encodeBase64Url(iv),
    encodeBase64Url(tag),
    encodeBase64Url(encrypted),
  ].join(":");
}

function decryptToken(value: string): string {
  const [version, ivValue, tagValue, encryptedValue] = value.split(":");

  if (
    version !== TOKEN_ENCRYPTION_VERSION ||
    !ivValue ||
    !tagValue ||
    !encryptedValue
  ) {
    throw new Error("Stored Google token uses an unsupported format.");
  }

  const decipher = createDecipheriv(
    "aes-256-gcm",
    getEncryptionKeyBuffer(),
    decodeBase64Url(ivValue),
  );
  decipher.setAuthTag(decodeBase64Url(tagValue));

  return Buffer.concat([
    decipher.update(decodeBase64Url(encryptedValue)),
    decipher.final(),
  ]).toString("utf8");
}

function safeTimingEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  return (
    leftBuffer.length === rightBuffer.length &&
    timingSafeEqual(leftBuffer, rightBuffer)
  );
}

function signValue(value: string): string {
  return createHmac("sha256", assertGoogleOAuthConfig().clientSecret)
    .update(value)
    .digest("base64url");
}

function isMissingGoogleCalendarTableError(error: {
  message?: string | null;
  details?: string | null;
} | null | undefined): boolean {
  const combinedMessage =
    `${error?.message ?? ""} ${error?.details ?? ""}`.toLowerCase();

  return (
    combinedMessage.includes("healer_google_calendar_connections") ||
    combinedMessage.includes("appointment_google_calendar_events") ||
    combinedMessage.includes("google_calendar_sync_jobs") ||
    combinedMessage.includes("schema cache")
  );
}

function getSafeErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown Google Calendar sync error.";
}

function getRetryDelayMs(retryCount: number): number {
  const delayMinutes =
    RETRY_DELAYS_MINUTES[Math.min(retryCount, RETRY_DELAYS_MINUTES.length - 1)];
  return delayMinutes * 60_000;
}

async function getServerDeps() {
  const [{ supabaseServer }, { withTimeout }] = await Promise.all([
    import("@/lib/supabase-server"),
    import("@/lib/withTimeout"),
  ]);

  return { supabaseServer, withTimeout };
}

function toConnectionSummary(
  row: HealerGoogleCalendarConnectionRow | null,
): GoogleCalendarConnectionSummary {
  return {
    connected: Boolean(row?.refresh_token_encrypted && row.sync_status === "connected"),
    google_account_email: row?.google_account_email ?? null,
    selected_calendar_id: row?.selected_calendar_id ?? null,
    selected_calendar_summary: row?.selected_calendar_summary ?? null,
    sync_enabled: Boolean(row?.sync_enabled),
    sync_status: row?.sync_status ?? "not_connected",
    last_error: row?.last_error ?? null,
    connected_at: row?.connected_at ?? null,
    disconnected_at: row?.disconnected_at ?? null,
  };
}

function getHealieFirstName(healieName: string | null | undefined): string {
  const trimmed = healieName?.trim();

  if (!trimmed) {
    return "Healie";
  }

  return trimmed.split(/\s+/)[0] || "Healie";
}

function normalizeDateTime(value: string, label: string): Date {
  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    throw new Error(`${label} must be a valid date-time.`);
  }

  return date;
}

export function buildGoogleCalendarEventPayload(params: {
  appointmentId: string;
  healieName?: string | null;
  startsAt: string;
  endsAt?: string | null;
  consultationMode: string;
  locationLabel?: string | null;
  healerAppointmentUrl: string;
}): GoogleCalendarEventPayload {
  const start = normalizeDateTime(params.startsAt, "startsAt");
  const end = params.endsAt
    ? normalizeDateTime(params.endsAt, "endsAt")
    : new Date(start.getTime() + DEFAULT_APPOINTMENT_DURATION_MINUTES * 60_000);

  if (end.getTime() <= start.getTime()) {
    throw new Error("endsAt must be after startsAt.");
  }

  const payload: GoogleCalendarEventPayload = {
    summary: `SheHealy: ${getHealieFirstName(params.healieName)} - ${params.consultationMode}`,
    description: [
      "SheHealy appointment.",
      "",
      `Open in SheHealy: ${params.healerAppointmentUrl}`,
    ].join("\n"),
    start: {
      dateTime: start.toISOString(),
    },
    end: {
      dateTime: end.toISOString(),
    },
    visibility: "private",
    transparency: "opaque",
    reminders: {
      useDefault: true,
    },
    extendedProperties: {
      private: {
        shehealyAppointmentId: params.appointmentId,
      },
    },
  };

  if (params.consultationMode === "in_person" && params.locationLabel?.trim()) {
    payload.location = params.locationLabel.trim();
  }

  return payload;
}

export function getGoogleCalendarSyncActionForAppointmentChange(params: {
  previousStatus: AppointmentStatus;
  nextStatus: AppointmentStatus;
  startsChanged?: boolean;
}): GoogleCalendarSyncAction | null {
  if (params.nextStatus === "confirmed") {
    if (params.previousStatus !== "confirmed" || params.startsChanged) {
      return "upsert";
    }

    return null;
  }

  if (
    params.previousStatus === "confirmed" &&
    ["cancelled", "no_show", "payment_failed", "payment_expired"].includes(
      params.nextStatus,
    )
  ) {
    return "delete";
  }

  return null;
}

export function createGoogleCalendarOAuthState(params: {
  healerUserId: string;
  returnPath?: string | null;
}): string {
  const payload = encodeBase64Url(
    JSON.stringify({
      healerUserId: params.healerUserId,
      returnPath: params.returnPath?.startsWith("/")
        ? params.returnPath
        : "/healer/profile",
      expiresAt: Date.now() + OAUTH_STATE_TTL_MS,
      nonce: randomBytes(16).toString("base64url"),
    }),
  );
  return `${payload}.${signValue(payload)}`;
}

function parseGoogleCalendarOAuthState(state: string): {
  healerUserId: string;
  returnPath: string;
} {
  const [payload, signature] = state.split(".");

  if (!payload || !signature || !safeTimingEqual(signValue(payload), signature)) {
    throw new Error("Google Calendar authorization state is invalid.");
  }

  const parsed = JSON.parse(decodeBase64Url(payload).toString("utf8")) as {
    healerUserId?: unknown;
    returnPath?: unknown;
    expiresAt?: unknown;
  };

  if (
    typeof parsed.healerUserId !== "string" ||
    !parsed.healerUserId ||
    typeof parsed.expiresAt !== "number" ||
    parsed.expiresAt <= Date.now()
  ) {
    throw new Error("Google Calendar authorization state has expired.");
  }

  return {
    healerUserId: parsed.healerUserId,
    returnPath:
      typeof parsed.returnPath === "string" && parsed.returnPath.startsWith("/")
        ? parsed.returnPath
        : "/healer/profile",
  };
}

export function createGoogleCalendarConnectUrl(params: {
  healerUserId?: string;
  returnPath?: string | null;
}): string {
  const { clientId, redirectUri } = assertGoogleOAuthConfig();
  const url = new URL(GOOGLE_AUTH_URL);
  const healerUserId = params.healerUserId;

  if (!healerUserId) {
    throw new Error("A healer user id is required to connect Google Calendar.");
  }

  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("include_granted_scopes", "true");
  url.searchParams.set("scope", GOOGLE_CALENDAR_SCOPES.join(" "));
  url.searchParams.set(
    "state",
    createGoogleCalendarOAuthState({
      healerUserId,
      returnPath: params.returnPath,
    }),
  );

  return url.toString();
}

async function exchangeGoogleAuthorizationCode(
  code: string,
): Promise<GoogleTokenResponse> {
  const { clientId, clientSecret, redirectUri } = assertGoogleOAuthConfig();
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  const data = (await response.json()) as GoogleTokenResponse;

  if (!response.ok || !data.access_token) {
    throw new Error(
      data.error_description ||
        data.error ||
        "Google Calendar authorization failed.",
    );
  }

  return data;
}

async function refreshGoogleAccessToken(
  connection: HealerGoogleCalendarConnectionRow,
): Promise<string> {
  if (
    connection.access_token_encrypted &&
    connection.access_token_expires_at &&
    new Date(connection.access_token_expires_at).getTime() > Date.now() + 60_000
  ) {
    return decryptToken(connection.access_token_encrypted);
  }

  if (!connection.refresh_token_encrypted) {
    throw new Error("Google Calendar is not connected.");
  }

  const { clientId, clientSecret } = assertGoogleOAuthConfig();
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: decryptToken(connection.refresh_token_encrypted),
      grant_type: "refresh_token",
    }),
  });
  const data = (await response.json()) as GoogleTokenResponse;

  if (!response.ok || !data.access_token) {
    await markConnectionErrored(
      connection.healer_user_id,
      data.error_description || data.error || "Google token refresh failed.",
    );
    throw new Error(
      data.error_description || data.error || "Google token refresh failed.",
    );
  }

  const expiresAt = new Date(
    Date.now() + Math.max(data.expires_in ?? 3600, 60) * 1000,
  ).toISOString();
  const { supabaseServer, withTimeout } = await getServerDeps();
  await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_google_calendar_connections")
        .update({
          access_token_encrypted: encryptToken(data.access_token ?? ""),
          access_token_expires_at: expiresAt,
          sync_status: "connected",
          last_error: null,
          disconnected_at: null,
        })
        .eq("id", connection.id))(),
    8000,
  );

  return data.access_token;
}

async function fetchGoogleCalendarList(
  accessToken: string,
): Promise<GoogleCalendarOption[]> {
  const response = await fetch(
    `${GOOGLE_CALENDAR_API_BASE}/users/me/calendarList`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );
  const data = (await response.json()) as {
    items?: GoogleCalendarListEntry[];
    error?: { message?: string };
  };

  if (!response.ok) {
    throw new Error(data.error?.message || "Failed to load Google calendars.");
  }

  return (data.items ?? [])
    .filter((entry) => {
      const accessRole = entry.accessRole ?? "";
      return (
        Boolean(entry.id) &&
        (accessRole === "owner" || accessRole === "writer")
      );
    })
    .map((entry) => ({
      id: entry.id ?? "",
      summary: entry.summary?.trim() || entry.id || "Google Calendar",
      primary: Boolean(entry.primary),
      access_role: entry.accessRole ?? "",
    }));
}

async function getConnectionByHealerUserId(
  healerUserId: string,
): Promise<HealerGoogleCalendarConnectionRow | null> {
  const { supabaseServer, withTimeout } = await getServerDeps();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_google_calendar_connections")
        .select(
          "id, healer_user_id, google_account_email, refresh_token_encrypted, access_token_encrypted, access_token_expires_at, selected_calendar_id, selected_calendar_summary, scopes, sync_enabled, sync_status, last_error, connected_at, disconnected_at, created_at, updated_at",
        )
        .eq("healer_user_id", healerUserId)
        .eq("provider", "google")
        .maybeSingle<HealerGoogleCalendarConnectionRow>())(),
    8000,
  );

  if (error) {
    if (isMissingGoogleCalendarTableError(error)) {
      return null;
    }

    throw new Error(error.message || "Failed to load Google Calendar connection.");
  }

  return data ?? null;
}

async function markConnectionErrored(
  healerUserId: string,
  errorMessage: string,
): Promise<void> {
  const { supabaseServer, withTimeout } = await getServerDeps();
  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_google_calendar_connections")
        .update({
          sync_status: "error",
          sync_enabled: false,
          last_error: errorMessage,
        })
        .eq("healer_user_id", healerUserId)
        .eq("provider", "google"))(),
    8000,
  );

  if (error && !isMissingGoogleCalendarTableError(error)) {
    throw new Error(error.message || "Failed to update Google Calendar connection.");
  }
}

export async function getHealerGoogleCalendarConnectionStatus(
  healerUserId: string,
): Promise<GoogleCalendarConnectionSummary> {
  return toConnectionSummary(await getConnectionByHealerUserId(healerUserId));
}

export async function completeGoogleCalendarOAuthCallback(params: {
  code: string;
  state: string;
}): Promise<{ returnPath: string; connection: GoogleCalendarConnectionSummary }> {
  const state = parseGoogleCalendarOAuthState(params.state);
  const tokenResponse = await exchangeGoogleAuthorizationCode(params.code);
  const existingConnection = await getConnectionByHealerUserId(state.healerUserId);
  const refreshToken =
    tokenResponse.refresh_token ??
    (existingConnection?.refresh_token_encrypted
      ? decryptToken(existingConnection.refresh_token_encrypted)
      : null);

  if (!refreshToken) {
    throw new Error(
      "Google did not return a refresh token. Please reconnect Google Calendar.",
    );
  }

  const accessToken = tokenResponse.access_token ?? "";
  const calendars = await fetchGoogleCalendarList(accessToken);
  const selectedCalendar =
    calendars.find((calendar) => calendar.primary) ?? calendars[0] ?? null;
  const primaryCalendar = calendars.find((calendar) => calendar.primary) ?? null;
  const nowIso = new Date().toISOString();
  const expiresAt = new Date(
    Date.now() + Math.max(tokenResponse.expires_in ?? 3600, 60) * 1000,
  ).toISOString();
  const { supabaseServer, withTimeout } = await getServerDeps();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_google_calendar_connections")
        .upsert(
          {
            healer_user_id: state.healerUserId,
            provider: "google",
            google_account_email: primaryCalendar?.id ?? null,
            refresh_token_encrypted: encryptToken(refreshToken),
            access_token_encrypted: encryptToken(accessToken),
            access_token_expires_at: expiresAt,
            selected_calendar_id: selectedCalendar?.id ?? null,
            selected_calendar_summary: selectedCalendar?.summary ?? null,
            scopes: tokenResponse.scope?.split(" ").filter(Boolean) ?? [
              ...GOOGLE_CALENDAR_SCOPES,
            ],
            sync_enabled: Boolean(selectedCalendar),
            sync_status: "connected",
            last_error: null,
            connected_at: existingConnection?.connected_at ?? nowIso,
            disconnected_at: null,
          },
          { onConflict: "healer_user_id,provider" },
        )
        .select(
          "id, healer_user_id, google_account_email, refresh_token_encrypted, access_token_encrypted, access_token_expires_at, selected_calendar_id, selected_calendar_summary, scopes, sync_enabled, sync_status, last_error, connected_at, disconnected_at, created_at, updated_at",
        )
        .single<HealerGoogleCalendarConnectionRow>())(),
    8000,
  );

  if (error || !data) {
    throw new Error(error?.message || "Failed to save Google Calendar connection.");
  }

  return {
    returnPath: state.returnPath,
    connection: toConnectionSummary(data),
  };
}

export async function listHealerGoogleCalendars(
  healerUserId: string,
): Promise<{
  connection: GoogleCalendarConnectionSummary;
  calendars: GoogleCalendarOption[];
}> {
  const connection = await getConnectionByHealerUserId(healerUserId);

  if (!connection?.refresh_token_encrypted) {
    return {
      connection: toConnectionSummary(connection),
      calendars: [],
    };
  }

  try {
    const accessToken = await refreshGoogleAccessToken(connection);
    return {
      connection: toConnectionSummary({
        ...connection,
        sync_status: "connected",
        last_error: null,
      }),
      calendars: await fetchGoogleCalendarList(accessToken),
    };
  } catch (error) {
    return {
      connection: {
        ...toConnectionSummary(connection),
        sync_status: "error",
        sync_enabled: false,
        last_error: getSafeErrorMessage(error),
      },
      calendars: [],
    };
  }
}

export async function updateHealerGoogleCalendarSettings(params: {
  healerUserId?: string;
  selectedCalendarId: string | null;
  syncEnabled: boolean;
}): Promise<GoogleCalendarConnectionSummary> {
  const healerUserId = params.healerUserId;

  if (!healerUserId) {
    throw new Error("healerUserId is required.");
  }

  const connection = await getConnectionByHealerUserId(healerUserId);

  if (!connection?.refresh_token_encrypted) {
    throw new Error("Connect Google Calendar before changing sync settings.");
  }

  const accessToken = await refreshGoogleAccessToken(connection);
  const calendars = await fetchGoogleCalendarList(accessToken);
  const selectedCalendar = params.selectedCalendarId
    ? calendars.find((calendar) => calendar.id === params.selectedCalendarId)
    : null;

  if (params.selectedCalendarId && !selectedCalendar) {
    throw new Error("Choose a writable Google calendar.");
  }

  const { supabaseServer, withTimeout } = await getServerDeps();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_google_calendar_connections")
        .update({
          selected_calendar_id: selectedCalendar?.id ?? null,
          selected_calendar_summary: selectedCalendar?.summary ?? null,
          sync_enabled: Boolean(params.syncEnabled && selectedCalendar),
          sync_status: "connected",
          last_error: null,
          disconnected_at: null,
        })
        .eq("id", connection.id)
        .select(
          "id, healer_user_id, google_account_email, refresh_token_encrypted, access_token_encrypted, access_token_expires_at, selected_calendar_id, selected_calendar_summary, scopes, sync_enabled, sync_status, last_error, connected_at, disconnected_at, created_at, updated_at",
        )
        .single<HealerGoogleCalendarConnectionRow>())(),
    8000,
  );

  if (error || !data) {
    throw new Error(error?.message || "Failed to update Google Calendar settings.");
  }

  return toConnectionSummary(data);
}

export async function disconnectHealerGoogleCalendar(
  healerUserId: string,
): Promise<GoogleCalendarConnectionSummary> {
  const nowIso = new Date().toISOString();
  const { supabaseServer, withTimeout } = await getServerDeps();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_google_calendar_connections")
        .update({
          refresh_token_encrypted: null,
          access_token_encrypted: null,
          access_token_expires_at: null,
          selected_calendar_id: null,
          selected_calendar_summary: null,
          sync_enabled: false,
          sync_status: "disconnected",
          last_error: null,
          disconnected_at: nowIso,
        })
        .eq("healer_user_id", healerUserId)
        .eq("provider", "google")
        .select(
          "id, healer_user_id, google_account_email, refresh_token_encrypted, access_token_encrypted, access_token_expires_at, selected_calendar_id, selected_calendar_summary, scopes, sync_enabled, sync_status, last_error, connected_at, disconnected_at, created_at, updated_at",
        )
        .maybeSingle<HealerGoogleCalendarConnectionRow>())(),
    8000,
  );

  if (error) {
    if (isMissingGoogleCalendarTableError(error)) {
      return toConnectionSummary(null);
    }

    throw new Error(error.message || "Failed to disconnect Google Calendar.");
  }

  await withTimeout(
    (async () =>
      supabaseServer
        .from("google_calendar_sync_jobs")
        .update({
          queue_status: "cancelled",
          completed_at: nowIso,
          last_error: "Google Calendar disconnected.",
        })
        .eq("healer_user_id", healerUserId)
        .in("queue_status", ["pending", "processing"]))(),
    8000,
  );

  return toConnectionSummary(data ?? null);
}

export async function queueAppointmentGoogleCalendarSyncJob(params: {
  appointmentId: string;
  healerUserId?: string;
  action: GoogleCalendarSyncAction;
  idempotencyKey?: string;
  dispatchImmediately?: boolean;
}): Promise<{ queued: boolean; jobId: string | null; reason?: string }> {
  const healerUserId = params.healerUserId;

  if (!healerUserId) {
    throw new Error("A healer user id is required to queue Google Calendar sync.");
  }

  const connection = await getConnectionByHealerUserId(healerUserId);

  if (!connection?.sync_enabled || !connection.selected_calendar_id) {
    return {
      queued: false,
      jobId: null,
      reason: "Google Calendar sync is not enabled for this healer.",
    };
  }

  const nowIso = new Date().toISOString();
  const { supabaseServer, withTimeout } = await getServerDeps();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("google_calendar_sync_jobs")
        .upsert(
          {
            appointment_id: params.appointmentId,
            healer_user_id: healerUserId,
            action: params.action,
            idempotency_key:
              params.idempotencyKey ??
              `google_calendar:${params.appointmentId}:${params.action}`,
            queue_status: "pending",
            scheduled_for: nowIso,
            processing_started_at: null,
            completed_at: null,
            retry_count: 0,
            last_error: null,
          },
          { onConflict: "idempotency_key" },
        )
        .select("id")
        .single<{ id: string }>())(),
    8000,
  );

  if (error || !data) {
    if (isMissingGoogleCalendarTableError(error)) {
      return {
        queued: false,
        jobId: null,
        reason: "Google Calendar sync tables are not available.",
      };
    }

    throw new Error(error?.message || "Failed to queue Google Calendar sync.");
  }

  if (params.dispatchImmediately !== false) {
    await dispatchPendingGoogleCalendarSyncJobs({
      batchSize: 1,
      healerUserId,
      jobId: data.id,
    });
  }

  return { queued: true, jobId: data.id };
}

export async function enqueueAppointmentGoogleCalendarSyncFromStatusChange(params: {
  appointmentId: string;
  healerUserId: string;
  previousStatus: AppointmentStatus;
  nextStatus: AppointmentStatus;
  startsChanged?: boolean;
}): Promise<{ queued: boolean; jobId: string | null; reason?: string } | null> {
  const action = getGoogleCalendarSyncActionForAppointmentChange(params);

  if (!action) {
    return null;
  }

  return queueAppointmentGoogleCalendarSyncJob({
    appointmentId: params.appointmentId,
    healerUserId: params.healerUserId,
    action,
  });
}

async function getAppointmentSyncLookup(
  appointmentId: string,
): Promise<AppointmentSyncLookup | null> {
  const { supabaseServer, withTimeout } = await getServerDeps();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointments")
        .select(
          "id, healie_user_id, healer_user_id:healer_user_id, slot_id, starts_at, ends_at, mode, status",
        )
        .eq("id", appointmentId)
        .maybeSingle<AppointmentSyncLookup>())(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load appointment for calendar sync.");
  }

  return data ?? null;
}

async function getAppointmentLocationLabel(
  slotId: string | null,
): Promise<string | null> {
  if (!slotId) {
    return null;
  }

  const { supabaseServer, withTimeout } = await getServerDeps();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("healer_availability_slots")
        .select("location_label")
        .eq("id", slotId)
        .maybeSingle<{ location_label: string | null }>())(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load appointment location.");
  }

  return data?.location_label?.trim() || null;
}

async function getHealieDisplayName(healieUserId: string): Promise<string | null> {
  try {
    const { getUserDirectoryEntry } = await import("@/src/shared/lib/userDirectory");
    const user = await getUserDirectoryEntry(healieUserId);
    return user?.full_name?.trim() || null;
  } catch (error) {
    console.warn("Failed to load healie name for Google Calendar sync.", {
      healieUserId,
      error: getSafeErrorMessage(error),
    });
    return null;
  }
}

async function getAppointmentCalendarEvent(
  appointmentId: string,
  healerUserId: string,
): Promise<AppointmentGoogleCalendarEventRow | null> {
  const { supabaseServer, withTimeout } = await getServerDeps();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointment_google_calendar_events")
        .select(
          "id, appointment_id, healer_user_id, calendar_id, provider_event_id, provider_event_etag, html_link, sync_status, last_synced_at, last_error",
        )
        .eq("appointment_id", appointmentId)
        .eq("healer_user_id", healerUserId)
        .eq("provider", "google")
        .maybeSingle<AppointmentGoogleCalendarEventRow>())(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load Google Calendar event mapping.");
  }

  return data ?? null;
}

async function requestGoogleCalendarEvent(params: {
  accessToken: string;
  method: "POST" | "PATCH" | "DELETE";
  calendarId: string;
  eventId?: string;
  payload?: GoogleCalendarEventPayload;
}): Promise<{ response: Response; data: GoogleEventResponse | null }> {
  const path = params.eventId
    ? `/calendars/${encodeURIComponent(params.calendarId)}/events/${encodeURIComponent(params.eventId)}`
    : `/calendars/${encodeURIComponent(params.calendarId)}/events`;
  const url = new URL(`${GOOGLE_CALENDAR_API_BASE}${path}`);
  url.searchParams.set("sendUpdates", "none");

  const response = await fetch(url, {
    method: params.method,
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      ...(params.payload ? { "Content-Type": "application/json" } : {}),
    },
    body: params.payload ? JSON.stringify(params.payload) : undefined,
  });
  const data =
    params.method === "DELETE"
      ? null
      : ((await response.json()) as GoogleEventResponse);

  return { response, data };
}

async function upsertAppointmentCalendarEvent(params: {
  connection: HealerGoogleCalendarConnectionRow;
  appointment: AppointmentSyncLookup;
}): Promise<void> {
  if (params.appointment.status !== "confirmed") {
    return;
  }

  if (!params.connection.selected_calendar_id) {
    throw new Error("No Google calendar has been selected.");
  }

  const [healieName, locationLabel, existingEvent] = await Promise.all([
    getHealieDisplayName(params.appointment.healie_user_id),
    getAppointmentLocationLabel(params.appointment.slot_id),
    getAppointmentCalendarEvent(params.appointment.id, params.appointment.healer_user_id),
  ]);
  const accessToken = await refreshGoogleAccessToken(params.connection);
  const payload = buildGoogleCalendarEventPayload({
    appointmentId: params.appointment.id,
    healieName,
    startsAt: params.appointment.starts_at,
    endsAt: params.appointment.ends_at,
    consultationMode: params.appointment.mode,
    locationLabel,
    healerAppointmentUrl: buildGoogleCalendarHealerAppointmentUrl(
      params.appointment.id,
    ),
  });
  const shouldMoveCalendarEvent = Boolean(
    existingEvent?.provider_event_id &&
      existingEvent.calendar_id !== params.connection.selected_calendar_id,
  );

  if (
    shouldMoveCalendarEvent &&
    existingEvent?.provider_event_id &&
    existingEvent.calendar_id
  ) {
    const deleteResult = await requestGoogleCalendarEvent({
      accessToken,
      method: "DELETE",
      calendarId: existingEvent.calendar_id,
      eventId: existingEvent.provider_event_id,
    });

    if (!deleteResult.response.ok && deleteResult.response.status !== 404) {
      throw new Error("Failed to move Google Calendar event.");
    }
  }

  let googleEvent = existingEvent?.provider_event_id && !shouldMoveCalendarEvent
    ? await requestGoogleCalendarEvent({
        accessToken,
        method: "PATCH",
        calendarId: existingEvent.calendar_id,
        eventId: existingEvent.provider_event_id,
        payload,
      })
    : null;

  if (!googleEvent || googleEvent.response.status === 404) {
    googleEvent = await requestGoogleCalendarEvent({
      accessToken,
      method: "POST",
      calendarId: params.connection.selected_calendar_id,
      payload,
    });
  }

  if (!googleEvent.response.ok || !googleEvent.data?.id) {
    throw new Error(
      googleEvent.data?.error?.message || "Failed to sync Google Calendar event.",
    );
  }

  const nowIso = new Date().toISOString();
  const { supabaseServer, withTimeout } = await getServerDeps();
  const { error } = await withTimeout(
    (async () =>
      supabaseServer.from("appointment_google_calendar_events").upsert(
        {
          appointment_id: params.appointment.id,
          healer_user_id: params.appointment.healer_user_id,
          provider: "google",
          calendar_id: params.connection.selected_calendar_id,
          provider_event_id: googleEvent.data?.id ?? null,
          provider_event_etag: googleEvent.data?.etag ?? null,
          html_link: googleEvent.data?.htmlLink ?? null,
          sync_status: "synced",
          last_synced_at: nowIso,
          last_error: null,
        },
        { onConflict: "provider,healer_user_id,appointment_id" },
      ))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to save Google Calendar event mapping.");
  }
}

async function deleteAppointmentCalendarEvent(params: {
  connection: HealerGoogleCalendarConnectionRow;
  appointmentId: string;
  healerUserId: string;
}): Promise<void> {
  const existingEvent = await getAppointmentCalendarEvent(
    params.appointmentId,
    params.healerUserId,
  );

  if (!existingEvent?.provider_event_id) {
    return;
  }

  const accessToken = await refreshGoogleAccessToken(params.connection);
  const result = await requestGoogleCalendarEvent({
    accessToken,
    method: "DELETE",
    calendarId: existingEvent.calendar_id,
    eventId: existingEvent.provider_event_id,
  });

  if (!result.response.ok && result.response.status !== 404) {
    throw new Error("Failed to delete Google Calendar event.");
  }

  const nowIso = new Date().toISOString();
  const { supabaseServer, withTimeout } = await getServerDeps();
  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointment_google_calendar_events")
        .update({
          sync_status: "deleted",
          last_synced_at: nowIso,
          last_error: null,
        })
        .eq("id", existingEvent.id))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to update Google Calendar event mapping.");
  }
}

async function markJobCompleted(
  jobId: string,
  status: Extract<GoogleCalendarSyncQueueStatus, "succeeded" | "cancelled">,
  message?: string,
): Promise<void> {
  const { supabaseServer, withTimeout } = await getServerDeps();
  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("google_calendar_sync_jobs")
        .update({
          queue_status: status,
          completed_at: new Date().toISOString(),
          processing_started_at: null,
          last_error: message ?? null,
        })
        .eq("id", jobId))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to update Google Calendar sync job.");
  }
}

async function markJobFailed(
  job: GoogleCalendarSyncJobRow,
  errorMessage: string,
): Promise<void> {
  const nextRetryCount = job.retry_count + 1;
  const shouldRetry = nextRetryCount < MAX_SYNC_ATTEMPTS;
  const { supabaseServer, withTimeout } = await getServerDeps();
  const { error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("google_calendar_sync_jobs")
        .update({
          queue_status: shouldRetry ? "pending" : "failed",
          scheduled_for: new Date(
            Date.now() + getRetryDelayMs(nextRetryCount),
          ).toISOString(),
          processing_started_at: null,
          completed_at: shouldRetry ? null : new Date().toISOString(),
          retry_count: nextRetryCount,
          last_error: errorMessage,
        })
        .eq("id", job.id))(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to update Google Calendar sync job.");
  }
}

async function processGoogleCalendarSyncJob(
  job: GoogleCalendarSyncJobRow,
): Promise<void> {
  const connection = await getConnectionByHealerUserId(job.healer_user_id);

  if (!connection?.sync_enabled || !connection.selected_calendar_id) {
    await markJobCompleted(
      job.id,
      "cancelled",
      "Google Calendar sync is not enabled.",
    );
    return;
  }

  const appointment = await getAppointmentSyncLookup(job.appointment_id);

  if (!appointment) {
    await markJobCompleted(job.id, "cancelled", "Appointment no longer exists.");
    return;
  }

  if (job.action === "upsert") {
    await upsertAppointmentCalendarEvent({ connection, appointment });
  } else {
    await deleteAppointmentCalendarEvent({
      connection,
      appointmentId: appointment.id,
      healerUserId: appointment.healer_user_id,
    });
  }

  await markJobCompleted(job.id, "succeeded");
}

export async function dispatchPendingGoogleCalendarSyncJobs(params?: {
  batchSize?: number;
  healerUserId?: string;
  jobId?: string;
}): Promise<{
  attempted: number;
  succeeded: number;
  failed: number;
  cancelled: number;
}> {
  const batchSize = Math.min(
    Math.max(params?.batchSize ?? MAX_DISPATCH_BATCH_SIZE, 1),
    MAX_DISPATCH_BATCH_SIZE,
  );
  const { supabaseServer, withTimeout } = await getServerDeps();
  let query = supabaseServer
    .from("google_calendar_sync_jobs")
    .select("id, appointment_id, healer_user_id, action, queue_status, retry_count")
    .eq("queue_status", "pending")
    .lte("scheduled_for", new Date().toISOString())
    .order("scheduled_for", { ascending: true })
    .limit(batchSize);

  if (params?.healerUserId) {
    query = query.eq("healer_user_id", params.healerUserId);
  }

  if (params?.jobId) {
    query = query.eq("id", params.jobId);
  }

  const { data, error } = await withTimeout(
    (async () => query.returns<GoogleCalendarSyncJobRow[]>())(),
    8000,
  );

  if (error) {
    if (isMissingGoogleCalendarTableError(error)) {
      return { attempted: 0, succeeded: 0, failed: 0, cancelled: 0 };
    }

    throw new Error(error.message || "Failed to load Google Calendar sync jobs.");
  }

  const result = {
    attempted: 0,
    succeeded: 0,
    failed: 0,
    cancelled: 0,
  };

  for (const job of data ?? []) {
    result.attempted += 1;

    const { data: claimedJob, error: claimError } = await withTimeout(
      (async () =>
        supabaseServer
          .from("google_calendar_sync_jobs")
          .update({
            queue_status: "processing",
            processing_started_at: new Date().toISOString(),
          })
          .eq("id", job.id)
          .eq("queue_status", "pending")
          .select("id, appointment_id, healer_user_id, action, queue_status, retry_count")
          .maybeSingle<GoogleCalendarSyncJobRow>())(),
      8000,
    );

    if (claimError || !claimedJob) {
      result.cancelled += 1;
      continue;
    }

    try {
      await processGoogleCalendarSyncJob(claimedJob);
      result.succeeded += 1;
    } catch (caughtError) {
      await markJobFailed(claimedJob, getSafeErrorMessage(caughtError));
      result.failed += 1;
    }
  }

  return result;
}

export async function resyncHealerGoogleCalendar(
  healerUserId: string,
): Promise<{ queued: number; dispatched: Awaited<ReturnType<typeof dispatchPendingGoogleCalendarSyncJobs>> }> {
  const connection = await getConnectionByHealerUserId(healerUserId);

  if (!connection?.sync_enabled || !connection.selected_calendar_id) {
    throw new Error("Enable Google Calendar sync before resyncing appointments.");
  }

  const { supabaseServer, withTimeout } = await getServerDeps();
  const { data, error } = await withTimeout(
    (async () =>
      supabaseServer
        .from("appointments")
        .select("id")
        .eq("healer_user_id", healerUserId)
        .eq("status", "confirmed")
        .gte("starts_at", new Date().toISOString())
        .order("starts_at", { ascending: true })
        .returns<Array<{ id: string }>>())(),
    8000,
  );

  if (error) {
    throw new Error(error.message || "Failed to load confirmed appointments.");
  }

  let queued = 0;

  for (const appointment of data ?? []) {
    const result = await queueAppointmentGoogleCalendarSyncJob({
      appointmentId: appointment.id,
      healerUserId,
      action: "upsert",
      dispatchImmediately: false,
    });
    queued += result.queued ? 1 : 0;
  }

  return {
    queued,
    dispatched: await dispatchPendingGoogleCalendarSyncJobs({
      healerUserId,
      batchSize: MAX_DISPATCH_BATCH_SIZE,
    }),
  };
}
