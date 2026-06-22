# Production Secrets

Configure secrets separately for Vercel Development, Preview, and Production.
Never upload or copy `.env.local` wholesale.

## Promotion rules

- Preview uses Razorpay test credentials.
- Production uses a distinct `rzp_live_*` key and production webhook secret.
- `CRON_SECRET`, `EMAIL_DISPATCH_SECRET`, `GOOGLE_CALENDAR_SYNC_SECRET`,
  `RATE_LIMIT_HASH_SECRET`, and webhook secrets must be independently generated.
- Encryption keys must be backed up securely before rotation. Rotating them without
  re-encrypting stored values makes existing bank and Google Calendar data unreadable.

## Rotation

1. Create the replacement secret in the provider and Vercel.
2. Redeploy a Preview and verify the dependent integration.
3. Promote the secret to Production.
4. Verify health checks and provider delivery logs.
5. Revoke the previous secret after the overlap window.

Do not place secret values in source control, tickets, screenshots, or deployment logs.
