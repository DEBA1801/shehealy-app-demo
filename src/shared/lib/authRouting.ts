import { getAuthAccountType } from "./authAccountType.ts";
import { withTimeout } from "../../../lib/withTimeout.ts";

export type AuthUserType = "healie" | "healer" | "doctor" | "patient";

export const ADMIN_ROOT_PATH = "/admin";
export const ADMIN_LOGIN_PATH = "/admin/login";

type PatientMeResponse = {
  authenticated: boolean;
  profile_complete?: boolean;
};

type HealerMeResponse = {
  authenticated: boolean;
  profile_complete?: boolean;
};

type ProfileResponse = PatientMeResponse | HealerMeResponse;

const ROUTING_CACHE_TTL_MS = 30_000;

type CacheEntry<T> = {
  expiresAt: number;
  value: T;
};

const destinationConfig = {
  healie: {
    meEndpoint: "/api/healie/me?view=route",
    authType: "healie" as const,
    defaultPath: "/healie",
    allowedPrefixes: ["/healie", "/chat", "/eiva-session"],
  },
  healer: {
    meEndpoint: "/api/healer/me?view=route",
    authType: "healer" as const,
    defaultPath: "/healer",
    allowedPrefixes: ["/healer"],
  },
} satisfies Record<
  "healie" | "healer",
  {
    meEndpoint: string;
    authType: AuthUserType;
    defaultPath: string;
    allowedPrefixes: string[];
  }
>;

function normalizeAuthUserType(type?: AuthUserType): "healie" | "healer" {
  return type === "doctor" || type === "healer" ? "healer" : "healie";
}

function isSafeNextPath(value: string | undefined): value is string {
  return Boolean(value && value.startsWith("/") && !value.startsWith("//"));
}

function matchesRoutePrefix(nextPath: string, prefix: string): boolean {
  return (
    nextPath === prefix ||
    nextPath.startsWith(`${prefix}/`) ||
    nextPath.startsWith(`${prefix}?`) ||
    nextPath.startsWith(`${prefix}#`)
  );
}

function getDestinationForProfile(
  type: AuthUserType,
  nextPath: string | undefined,
  profileComplete: boolean,
): string {
  const config = destinationConfig[normalizeAuthUserType(type)];

  if (!profileComplete) {
    return buildOnboardingHref(type, nextPath);
  }

  if (
    isSafeNextPath(nextPath) &&
    config.allowedPrefixes.some((prefix) =>
      matchesRoutePrefix(nextPath, prefix),
    )
  ) {
    return nextPath;
  }

  return config.defaultPath;
}

function getAdminDestination(nextPath: string | undefined): string {
  if (
    isSafeNextPath(nextPath) &&
    matchesRoutePrefix(nextPath, ADMIN_ROOT_PATH)
  ) {
    return nextPath;
  }

  return ADMIN_ROOT_PATH;
}

const adminSessionCache = new Map<string, CacheEntry<boolean>>();
const profileCompletionCache = new Map<string, CacheEntry<boolean | null>>();
const adminSessionPromiseCache = new Map<string, Promise<boolean>>();
const profileCompletionPromiseCache = new Map<
  string,
  Promise<boolean | null>
>();
let rememberedAdminSession = false;

function getCacheValue<T>(
  cache: Map<string, CacheEntry<T>>,
  key: string,
): T | undefined {
  const entry = cache.get(key);

  if (!entry) {
    return undefined;
  }

  if (entry.expiresAt <= Date.now()) {
    cache.delete(key);
    return undefined;
  }

  return entry.value;
}

function setCacheValue<T>(
  cache: Map<string, CacheEntry<T>>,
  key: string,
  value: T,
): T {
  cache.set(key, {
    value,
    expiresAt: Date.now() + ROUTING_CACHE_TTL_MS,
  });

  return value;
}

function isAdminRole(role: unknown): boolean {
  return role === "admin";
}

async function isAdminSession(accessToken: string): Promise<boolean> {
  const cached = getCacheValue(adminSessionCache, accessToken);

  if (cached !== undefined) {
    if (cached) {
      rememberedAdminSession = true;
    }

    return cached;
  }

  const inFlight = adminSessionPromiseCache.get(accessToken);

  if (inFlight) {
    return inFlight;
  }

  const request = withTimeout(
    fetch("/api/admin/me", {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }),
    8000,
  )
    .then(async (response) => {
      if (!response.ok) {
        rememberedAdminSession = false;
        return setCacheValue(adminSessionCache, accessToken, false);
      }

      const data = (await response.json()) as { authenticated?: boolean };
      const isAuthenticated = data.authenticated === true;
      rememberedAdminSession = isAuthenticated;
      return setCacheValue(adminSessionCache, accessToken, isAuthenticated);
    })
    .catch(() => {
      rememberedAdminSession = false;
      return setCacheValue(adminSessionCache, accessToken, false);
    })
    .finally(() => {
      adminSessionPromiseCache.delete(accessToken);
    });

  adminSessionPromiseCache.set(accessToken, request);
  return request;
}

export async function verifyAdminSession(
  accessToken: string,
): Promise<boolean> {
  return isAdminSession(accessToken);
}

export function hasRememberedAdminSession(): boolean {
  return rememberedAdminSession;
}

export function clearRememberedAdminSession(): void {
  rememberedAdminSession = false;
  adminSessionCache.clear();
  adminSessionPromiseCache.clear();
}

export function buildAuthHref(params?: {
  nextPath?: string;
  type?: AuthUserType;
}): string {
  const searchParams = new URLSearchParams();

  if (params?.type) {
    searchParams.set(
      "type",
      params.type === "doctor" ? "healer" : normalizeAuthUserType(params.type),
    );
  }

  if (isSafeNextPath(params?.nextPath)) {
    searchParams.set("next", params.nextPath);
  }

  const query = searchParams.toString();
  return query ? `/auth?${query}` : "/auth";
}

export function buildAdminAuthHref(nextPath?: string): string {
  const searchParams = new URLSearchParams();
  const destination = getAdminDestination(nextPath);

  if (isSafeNextPath(destination)) {
    searchParams.set("next", destination);
  }

  const query = searchParams.toString();
  return query ? `${ADMIN_LOGIN_PATH}?${query}` : ADMIN_LOGIN_PATH;
}

export function resolveAdminDestination(nextPath?: string): string {
  return getAdminDestination(nextPath);
}

export function buildOnboardingHref(
  type: AuthUserType,
  nextPath?: string,
): string {
  const searchParams = new URLSearchParams();
  const normalizedType = normalizeAuthUserType(type);

  if (isSafeNextPath(nextPath)) {
    searchParams.set("next", nextPath);
  }

  const query = searchParams.toString();
  const basePath =
    normalizedType === "healer" ? "/healer/onboarding" : "/healie/onboarding";
  return query ? `${basePath}?${query}` : basePath;
}

export function normalizeAuthTypeHint(value: string | undefined): AuthUserType {
  return value === "doctor" || value === "healer" ? "healer" : "healie";
}

export function isDoctorRole(role: unknown): boolean {
  return role === "doctor" || role === "healer";
}

async function readProfileStatusError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: unknown };

    if (typeof data.error === "string" && data.error.trim()) {
      return data.error;
    }
  } catch {
    // Fall back to the generic message below.
  }

  return `Unable to load your ${response.url.includes("/healer/") ? "healer" : "Healie"} profile status.`;
}

async function fetchProfileCompletion(
  type: "healie" | "healer",
  accessToken: string,
): Promise<boolean | null> {
  const cacheKey = `${type}:${accessToken}`;
  const cached = getCacheValue(profileCompletionCache, cacheKey);

  if (cached !== undefined) {
    return cached;
  }

  const inFlight = profileCompletionPromiseCache.get(cacheKey);

  if (inFlight) {
    return inFlight;
  }

  const request = withTimeout(
    fetch(destinationConfig[type].meEndpoint, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }),
    8000,
  )
    .then(async (response) => {
      if (!response.ok) {
        if (response.status !== 401 && response.status !== 403) {
          throw new Error(await readProfileStatusError(response));
        }

        return setCacheValue(profileCompletionCache, cacheKey, null);
      }

      const data = (await response.json()) as ProfileResponse;
      return setCacheValue(
        profileCompletionCache,
        cacheKey,
        Boolean(data.profile_complete),
      );
    })
    .finally(() => {
      profileCompletionPromiseCache.delete(cacheKey);
    });

  profileCompletionPromiseCache.set(cacheKey, request);
  return request;
}

export async function resolveAuthenticatedDestination(params: {
  accessToken: string;
  userRole: unknown;
  userEmail?: string | null;
  nextPath?: string;
  typeHint?: AuthUserType;
  trustTypeHint?: boolean;
}): Promise<string> {
  const accountType = getAuthAccountType({
    email: params.userEmail,
    user_metadata:
      typeof params.userRole === "string" ? { role: params.userRole } : {},
  });
  const shouldCheckAdmin =
    accountType === "admin" ||
    isAdminRole(params.userRole) ||
    (isSafeNextPath(params.nextPath) &&
      matchesRoutePrefix(params.nextPath, ADMIN_ROOT_PATH)) ||
    (!params.trustTypeHint && accountType === null);

  if (shouldCheckAdmin && (await isAdminSession(params.accessToken))) {
    return getAdminDestination(params.nextPath);
  }

  if (accountType === null) {
    const [healieProfileComplete, doctorProfileComplete] = await Promise.all([
      fetchProfileCompletion("healie", params.accessToken),
      fetchProfileCompletion("healer", params.accessToken),
    ]);

    if (healieProfileComplete === true && doctorProfileComplete !== true) {
      return getDestinationForProfile("healie", params.nextPath, true);
    }

    if (doctorProfileComplete === true && healieProfileComplete !== true) {
      return getDestinationForProfile("healer", params.nextPath, true);
    }
  }

  const resolvedType: AuthUserType =
    accountType === "doctor" || accountType === "healer"
      ? "healer"
      : accountType === "healie" || accountType === "patient"
        ? "healie"
        : params.typeHint === "doctor" || params.typeHint === "healer"
          ? "healer"
          : "healie";
  const profileComplete = await fetchProfileCompletion(
    resolvedType,
    params.accessToken,
  );

  if (profileComplete === null) {
    return buildAuthHref({ nextPath: params.nextPath, type: resolvedType });
  }

  return getDestinationForProfile(
    resolvedType,
    params.nextPath,
    profileComplete,
  );
}
