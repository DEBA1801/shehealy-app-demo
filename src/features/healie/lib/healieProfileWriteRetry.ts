type SupabaseWriteError = {
  message?: string | null;
  details?: string | null;
  code?: string | null;
};

type SupabaseWriteResult<T> = {
  data: T | null;
  error: SupabaseWriteError | null;
};

const DEFAULT_AUTH_USER_RACE_RETRY_DELAYS_MS = [150, 500, 1000];

function sleep(delayMs: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, delayMs);
  });
}

export function isHealieProfileAuthUserForeignKeyError(
  error: SupabaseWriteError | null | undefined,
): boolean {
  const combinedMessage = `${error?.message ?? ''} ${error?.details ?? ''}`.toLowerCase();

  return (
    combinedMessage.includes('healie_profiles_user_id_fkey') ||
    (combinedMessage.includes('healie_profiles') &&
      combinedMessage.includes('foreign key constraint') &&
      combinedMessage.includes('user_id'))
  );
}

export async function retryHealieProfileWriteAfterAuthUserRace<T>(params: {
  write: () => Promise<SupabaseWriteResult<T>>;
  delaysMs?: number[];
  sleep?: (delayMs: number) => Promise<void>;
}): Promise<SupabaseWriteResult<T>> {
  const delaysMs = params.delaysMs ?? DEFAULT_AUTH_USER_RACE_RETRY_DELAYS_MS;
  const sleepFor = params.sleep ?? sleep;
  let result = await params.write();

  for (let i = 0; i < delaysMs.length; i++) {
    if (!isHealieProfileAuthUserForeignKeyError(result.error)) {
      return result;
    }

    const delayMs = delaysMs[i];
    console.warn(
      `[healieProfileWriteRetry] FK constraint error on attempt ${i + 1}, retrying after ${delayMs}ms:`,
      result.error?.message
    );
    await sleepFor(delayMs);
    result = await params.write();
  }

  if (isHealieProfileAuthUserForeignKeyError(result.error)) {
    console.error(
      '[healieProfileWriteRetry] FK constraint error persisted after all retries:',
      result.error?.message
    );
  }

  return result;
}
