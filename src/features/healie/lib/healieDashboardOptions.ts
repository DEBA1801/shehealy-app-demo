export type HealieDashboardLoadOptions = {
  normalizeStatuses?: boolean;
};

export function shouldNormalizeHealieDashboardStatuses(
  options: HealieDashboardLoadOptions = {}
): boolean {
  return options.normalizeStatuses !== false;
}
