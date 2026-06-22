type Environment = Record<string, string | undefined>;

export function isLegalContentApproved(environment: Environment): boolean {
  return environment.LEGAL_CONTENT_APPROVED?.trim().toLowerCase() === 'true';
}
