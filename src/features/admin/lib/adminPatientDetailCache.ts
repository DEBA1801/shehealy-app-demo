type CachedEntry<T> = {
  data: T;
  expiresAt: number;
};

const ADMIN_PATIENT_DETAIL_CACHE_KEY = 'shehealy:admin-patient-detail:';
const ADMIN_PATIENT_DETAIL_CACHE_TTL_MS = 60_000;

const memoryDetailCache = new Map<string, CachedEntry<unknown>>();
const inFlightDetailRequests = new Map<string, Promise<unknown>>();

function isFresh(entry: CachedEntry<unknown>): boolean {
  return entry.expiresAt > Date.now();
}

function getStorageKey(healieUserId: string): string {
  return `${ADMIN_PATIENT_DETAIL_CACHE_KEY}${healieUserId}`;
}

export function readCachedAdminPatientDetail<T>(
  healieUserId: string
): T | null {
  const cachedEntry = memoryDetailCache.get(healieUserId);

  if (cachedEntry) {
    if (isFresh(cachedEntry)) {
      return cachedEntry.data as T;
    }

    memoryDetailCache.delete(healieUserId);
  }

  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const rawEntry = window.sessionStorage.getItem(getStorageKey(healieUserId));

    if (!rawEntry) {
      return null;
    }

    const entry = JSON.parse(rawEntry) as CachedEntry<T>;

    if (!entry?.data || !isFresh(entry)) {
      window.sessionStorage.removeItem(getStorageKey(healieUserId));
      return null;
    }

    memoryDetailCache.set(healieUserId, entry as CachedEntry<unknown>);
    return entry.data;
  } catch {
    return null;
  }
}

export function cacheAdminPatientDetail<T>(
  healieUserId: string,
  data: T
): void {
  const entry: CachedEntry<T> = {
    data,
    expiresAt: Date.now() + ADMIN_PATIENT_DETAIL_CACHE_TTL_MS,
  };

  memoryDetailCache.set(healieUserId, entry as CachedEntry<unknown>);

  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.sessionStorage.setItem(getStorageKey(healieUserId), JSON.stringify(entry));
  } catch {
    // Perceived-speed cache only.
  }
}

export function clearCachedAdminPatientDetail(healieUserId?: string): void {
  if (healieUserId) {
    memoryDetailCache.delete(healieUserId);

    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.removeItem(getStorageKey(healieUserId));
      } catch {
        // Ignore storage limits.
      }
    }

    return;
  }

  memoryDetailCache.clear();

  if (typeof window === 'undefined') {
    return;
  }

  try {
    const keysToRemove: string[] = [];

    for (let index = 0; index < window.sessionStorage.length; index += 1) {
      const key = window.sessionStorage.key(index);

      if (key?.startsWith(ADMIN_PATIENT_DETAIL_CACHE_KEY)) {
        keysToRemove.push(key);
      }
    }

    keysToRemove.forEach((key) => window.sessionStorage.removeItem(key));
  } catch {
    // Ignore storage limits.
  }
}

export async function getCachedOrLoadAdminPatientDetail<T>(
  healieUserId: string,
  loader: () => Promise<T>
): Promise<T> {
  const cached = readCachedAdminPatientDetail<T>(healieUserId);

  if (cached) {
    return cached;
  }

  const existingRequest = inFlightDetailRequests.get(healieUserId);

  if (existingRequest) {
    return existingRequest as Promise<T>;
  }

  const request = loader()
    .then((data) => {
      cacheAdminPatientDetail(healieUserId, data);
      return data;
    })
    .finally(() => {
      inFlightDetailRequests.delete(healieUserId);
    });

  inFlightDetailRequests.set(healieUserId, request as Promise<unknown>);
  return request;
}
