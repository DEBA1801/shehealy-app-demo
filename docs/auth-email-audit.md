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
| Email OTP sign-in | Supabase | `/api/auth/otp/request` and `/api/auth/otp/verify` | The app requests OTP delivery, but the email body/template is provider-managed. |
| Signup verification email | Supabase | signup OTP / verify routes | Branding does not currently come from the custom notification system. |
| Invite / recovery variants | Supabase / provider | not custom queued | No custom SheHealy template exists in the repo today. |

## Recommended Strategy

- Keep email OTP and signup verification emails in Supabase.
- Brand those emails in the auth provider configuration instead of moving them into the custom app queue.
- Only migrate auth emails into the app-managed system if there is a strong compliance, product, or delivery-control requirement.
- Public password recovery is no longer part of the healie/healer flow because public auth is email OTP only.

## Follow-Up Tasks Outside This Repo

1. Review Supabase email templates for:
   email OTP sign-in, signup verification, and any invite/recovery variants.
2. Apply SheHealy branding in the provider-managed templates.
3. Confirm production redirect URLs and copy for email OTP flows.
4. Document who owns future changes:
   product/content team for copy, engineering for redirect and auth-flow behavior, provider console for template updates.
