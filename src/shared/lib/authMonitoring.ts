import type { MonitoredRouteKey } from './technicalMonitoringCore.ts';

export type PasswordSigninMonitoringRouteKey = Extract<
  MonitoredRouteKey,
  'auth_signin' | 'healie_signin' | 'healer_signin'
>;

export type OtpVerificationMonitoringRouteKey =
  | PasswordSigninMonitoringRouteKey
  | 'auth_signup';

export function getPasswordSigninMonitoringRouteKey(
  role: unknown
): PasswordSigninMonitoringRouteKey {
  if (role === 'healie') {
    return 'healie_signin';
  }

  if (role === 'healer') {
    return 'healer_signin';
  }

  return 'auth_signin';
}

export function getOtpVerificationMonitoringRouteKey(params: {
  mode: unknown;
  role: unknown;
}): OtpVerificationMonitoringRouteKey {
  if (params.mode !== 'signin') {
    return 'auth_signup';
  }

  return getPasswordSigninMonitoringRouteKey(params.role);
}
