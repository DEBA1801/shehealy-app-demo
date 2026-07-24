-- A subscription scheduled to end is still active at Razorpay until its paid
-- period expires. Allow one replacement mandate alongside it so a Healie can
-- restore renewal without losing or paying twice for the current period.
drop index if exists public.eiva_subscriptions_one_open_per_user;

create unique index eiva_subscriptions_one_open_per_user
  on public.eiva_subscriptions (user_id)
  where
    status in ('created', 'authenticated', 'active', 'pending', 'halted', 'paused')
    and cancel_at_cycle_end = false;
