import { ADMIN_LOGIN_PATH } from "../../../shared/lib/authRouting.ts";

export function shouldBypassAdminShell(pathname: string | null | undefined): boolean {
  if (!pathname) {
    return true;
  }

  return (
    pathname.startsWith(ADMIN_LOGIN_PATH) ||
    pathname.startsWith("/admin/auth") ||
    pathname.startsWith("/admin/onboarding") ||
    pathname.startsWith("/doctor") ||
    pathname.startsWith("/patient")
  );
}

export function shouldHideAdminShell(pathname: string | null | undefined): boolean {
  return shouldBypassAdminShell(pathname);
}
