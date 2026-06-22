# SheHealy Production Launch Runbook

## Before deployment

1. Create or confirm a current Supabase backup and Point-in-Time Recovery.
2. Apply migrations to a Supabase branch or staging project.
3. Confirm anonymous clients cannot select from or insert into `public.donations`.
4. Configure Vercel Preview with Razorpay test credentials.
5. Configure Vercel Production with distinct live credentials and rotated internal secrets.
6. Confirm Supabase Auth redirect URLs, Google OAuth redirect URL, DNS, and HTTPS.

## Preview gate

Run:

```bash
npm run typecheck
npm test
npm run build
npm audit --omit=dev
```

Verify a test donation once, reject mismatched/replayed verification, confirm a bank
transfer through the admin page, exercise each account role, join a test Twilio room,
and verify Resend/Razorpay webhook delivery.

## Production promotion

1. Apply the database migration before promoting the application deployment.
2. Promote the already-tested immutable Vercel Preview deployment.
3. Confirm `/api/health` returns `200`.
4. Confirm Vercel Cron invokes both dispatch routes with `Authorization: Bearer $CRON_SECRET`.
5. Confirm Razorpay and Resend production webhooks return `2xx`.
6. Monitor `operational_alerts`, Vercel logs, Supabase logs, and provider dashboards.

## Rollback

1. Roll Vercel back to the previous deployment.
2. Do not restore anonymous donation grants or policies.
3. The previous server remains compatible because it already uses the service-role client.
4. If payment verification is suspect, disable the donation entry point at the edge and
   reconcile Razorpay payments before re-enabling it.
5. Do not reverse encryption keys without first restoring the matching encrypted data.

## Incident contacts

Keep current owner contacts for Vercel, Supabase, Razorpay, Resend, Twilio, Google
Cloud, DNS, finance reconciliation, and clinical escalation in the private operations
system rather than source control.
