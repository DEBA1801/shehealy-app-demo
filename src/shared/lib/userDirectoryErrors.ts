export function isMissingAuthUserError(error: {
  message?: string | null;
  details?: string | null;
} | null): boolean {
  const combinedMessage =
    `${error?.message ?? ''} ${error?.details ?? ''}`.toLowerCase();

  return combinedMessage.includes('user not found');
}
