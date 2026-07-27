import { ADMIN_LOGIN_PATH } from "../../../shared/lib/authRouting.ts";

export function shouldBypassAdminShell(pathname: string | null | undefined): boolean {
  if (!pathname) {
    return true;
  }

  return (
    pathname.startsWith(ADMIN_LOGIN_PATH) ||
    pathname.startsWith("/admin/invite") ||
    pathname.startsWith("/admin/auth") ||
    pathname.startsWith("/admin/onboarding") ||
    pathname.startsWith("/healer") ||
    pathname.startsWith("/healie")
  );
}

export function shouldHideAdminShell(pathname: string | null | undefined): boolean {
  return shouldBypassAdminShell(pathname);
}

export function shouldRenderAdminShellChrome(params: {
  pathname: string | null | undefined;
  hasVerifiedAdminSession: boolean;
}): boolean {
  if (shouldHideAdminShell(params.pathname)) {
    return false;
  }

  return params.hasVerifiedAdminSession;
}

export function shouldVerifyAdminShellAccess(params: {
  pathname: string | null | undefined;
  hasVerifiedAdminSession: boolean;
}): boolean {
  if (shouldBypassAdminShell(params.pathname)) {
    return false;
  }

  return !params.hasVerifiedAdminSession;
}
