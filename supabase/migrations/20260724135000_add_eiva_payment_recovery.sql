alter table public.eiva_subscriptions
  add column if not exists payment_failed_at timestamptz,
  add column if not exists grace_period_ends_at timestamptz,
  add column if not exists halted_at timestamptz,
  add column if not exists recovery_cancel_at timestamptz,
  add column if not exists access_suspended_at timestamptz,
  add column if not exists last_reconciled_at timestamptz;

create index if not exists eiva_subscriptions_recovery_due_idx
  on public.eiva_subscriptions (status, recovery_cancel_at)
  where status in ('pending', 'halted');

create or replace function public.get_eiva_entitlement(
  p_user_id uuid default null,
  p_guest_token uuid default null
)
returns table (
  can_send_message boolean,
  free_questions_used integer,
  free_questions_remaining integer,
  subscription_status text,
  current_period_end timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_used integer := 0;
  v_historical integer := 0;
  v_subscription_status text;
  v_current_period_end timestamptz;
  v_subscribed boolean := false;
begin
  if (p_user_id is null) = (p_guest_token is null) then
    raise exception 'Exactly one EIVA identity is required.';
  end if;

  if p_user_id is not null then
    select count(*)::integer
      into v_historical
      from public.ai_chat_messages
      where sender_user_id = p_user_id
        and sender_role::text = 'patient';

    insert into public.eiva_usage_counters (user_id, free_questions_used)
    values (p_user_id, least(v_historical, 15))
    on conflict (user_id) where user_id is not null
    do update set free_questions_used = greatest(
      public.eiva_usage_counters.free_questions_used,
      least(v_historical, 15)
    );

    select subscription.status, subscription.current_end
      into v_subscription_status, v_current_period_end
      from public.eiva_subscriptions as subscription
      where subscription.user_id = p_user_id
        and (
          subscription.status in ('authenticated', 'active') or
          (
            subscription.status = 'pending' and
            subscription.grace_period_ends_at is not null and
            subscription.grace_period_ends_at > timezone('utc', now())
          ) or
          (
            subscription.status = 'cancelled' and
            subscription.current_end is not null and
            subscription.current_end > timezone('utc', now())
          )
        )
      order by subscription.created_at desc
      limit 1;

    v_subscribed := found;
  else
    insert into public.eiva_usage_counters (guest_token)
    values (p_guest_token)
    on conflict (guest_token) where guest_token is not null do nothing;
  end if;

  select counter.free_questions_used
    into v_used
    from public.eiva_usage_counters as counter
    where (p_user_id is not null and counter.user_id = p_user_id)
       or (p_guest_token is not null and counter.guest_token = p_guest_token)
    limit 1;

  v_used := coalesce(v_used, 0);

  return query select
    (v_subscribed or v_used < 15),
    v_used,
    greatest(15 - v_used, 0),
    v_subscription_status,
    v_current_period_end;
end;
$$;

revoke all on function public.get_eiva_entitlement(uuid, uuid) from public;
revoke all on function public.get_eiva_entitlement(uuid, uuid) from anon;
revoke all on function public.get_eiva_entitlement(uuid, uuid) from authenticated;
grant execute on function public.get_eiva_entitlement(uuid, uuid) to service_role;
