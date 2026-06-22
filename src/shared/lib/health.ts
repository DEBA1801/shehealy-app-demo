export type HealthSummary = {
  ready: boolean;
  checks: {
    configuration: boolean;
    database: boolean;
    calendar_queue: boolean;
    email_queue: boolean;
  };
  queues: {
    calendar_pending: number;
    email_pending: number;
  };
};

const MAX_PENDING_EMAIL_NOTIFICATIONS = 100;
const MAX_PENDING_CALENDAR_JOBS = 50;

export function summarizeHealthChecks(params: {
  configurationReady: boolean;
  databaseReady: boolean;
  pendingCalendarJobs: number;
  pendingEmailNotifications: number;
}): HealthSummary {
  const checks = {
    configuration: params.configurationReady,
    database: params.databaseReady,
    calendar_queue: params.pendingCalendarJobs <= MAX_PENDING_CALENDAR_JOBS,
    email_queue:
      params.pendingEmailNotifications <= MAX_PENDING_EMAIL_NOTIFICATIONS,
  };

  return {
    ready: Object.values(checks).every(Boolean),
    checks,
    queues: {
      calendar_pending: params.pendingCalendarJobs,
      email_pending: params.pendingEmailNotifications,
    },
  };
}
