# SheHealy Auth Email Audit

This document tracks account and authentication emails that are **not** part of the app-managed transactional email queue.

## Ownership Boundary

- App-managed transactional emails:
  handled by the custom notification system in `src/shared/lib/notifications`
- Auth/provider emails:
  handled by Supabase auth flows and provider configuration

## Current Auth Email Coverage

| Flow | Current owner | Repo trigger | Notes |
| --- | --- | --- | --- |
| OTP sign-in email | Supabase | `/api/auth/otp/request` and `/api/auth/otp/verify` | The app requests OTP delivery, but the email body/template is provider-managed. |
| Signup verification email | Supabase | signup OTP / verify routes | Branding does not currently come from the custom notification system. |
| Reset-password email | Supabase | auth page password reset request flow | The reset email is provider-managed; the app only defines the redirect target. |
| Invite / recovery variants | Supabase / provider | not custom queued | No custom SheHealy template exists in the repo today. |

## Recommended Strategy

- Keep OTP, signup verification, and reset-password emails in Supabase.
- Brand those emails in the auth provider configuration instead of moving them into the custom app queue.
- Only migrate auth emails into the app-managed system if there is a strong compliance, product, or delivery-control requirement.

## Follow-Up Tasks Outside This Repo

1. Review Supabase email templates for:
   OTP sign-in, signup verification, reset-password, and any invite/recovery variants.
2. Apply SheHealy branding in the provider-managed templates.
3. Confirm production redirect URLs and copy for reset-password flows.
4. Document who owns future changes:
   product/content team for copy, engineering for redirect and auth-flow behavior, provider console for template updates.
