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

function getStorageKey(patientUserId: string): string {
  return `${ADMIN_PATIENT_DETAIL_CACHE_KEY}${patientUserId}`;
}

export function readCachedAdminPatientDetail<T>(
  patientUserId: string
): T | null {
  const cachedEntry = memoryDetailCache.get(patientUserId);

  if (cachedEntry) {
    if (isFresh(cachedEntry)) {
      return cachedEntry.data as T;
    }

    memoryDetailCache.delete(patientUserId);
  }

  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const rawEntry = window.sessionStorage.getItem(getStorageKey(patientUserId));

    if (!rawEntry) {
      return null;
    }

    const entry = JSON.parse(rawEntry) as CachedEntry<T>;

    if (!entry?.data || !isFresh(entry)) {
      window.sessionStorage.removeItem(getStorageKey(patientUserId));
      return null;
    }

    memoryDetailCache.set(patientUserId, entry as CachedEntry<unknown>);
    return entry.data;
  } catch {
    return null;
  }
}

export function cacheAdminPatientDetail<T>(
  patientUserId: string,
  data: T
): void {
  const entry: CachedEntry<T> = {
    data,
    expiresAt: Date.now() + ADMIN_PATIENT_DETAIL_CACHE_TTL_MS,
  };

  memoryDetailCache.set(patientUserId, entry as CachedEntry<unknown>);

  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.sessionStorage.setItem(getStorageKey(patientUserId), JSON.stringify(entry));
  } catch {
    // Perceived-speed cache only.
  }
}

export function clearCachedAdminPatientDetail(patientUserId?: string): void {
  if (patientUserId) {
    memoryDetailCache.delete(patientUserId);

    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.removeItem(getStorageKey(patientUserId));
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
  patientUserId: string,
  loader: () => Promise<T>
): Promise<T> {
  const cached = readCachedAdminPatientDetail<T>(patientUserId);

  if (cached) {
    return cached;
  }

  const existingRequest = inFlightDetailRequests.get(patientUserId);

  if (existingRequest) {
    return existingRequest as Promise<T>;
  }

  const request = loader()
    .then((data) => {
      cacheAdminPatientDetail(patientUserId, data);
      return data;
    })
    .finally(() => {
      inFlightDetailRequests.delete(patientUserId);
    });

  inFlightDetailRequests.set(patientUserId, request as Promise<unknown>);
  return request;
}
