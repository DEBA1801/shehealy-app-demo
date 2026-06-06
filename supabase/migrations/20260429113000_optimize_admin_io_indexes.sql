create index if not exists appointments_admin_created_cover_idx
  on public.appointments (created_at desc)
  include (id, doctor_user_id, healie_user_id, starts_at, status);

create index if not exists appointments_healie_updated_cover_idx
  on public.appointments (healie_user_id, updated_at desc)
  include (status);

create index if not exists appointment_payments_admin_created_cover_idx
  on public.appointment_payments (created_at desc)
  include (id, healie_user_id, amount_subunits, status, captured_at);

create index if not exists doctor_profiles_verified_accepting_created_idx
  on public.doctor_profiles (created_at desc)
  where verification_status = 'verified'
    and is_accepting_patients = true;

create index if not exists healie_profiles_admin_created_idx
  on public.healie_profiles (created_at desc);

create index if not exists email_notifications_healie_created_idx
  on public.email_notifications (recipient_user_id, created_at desc)
  where recipient_role = 'patient';

create index if not exists ai_chat_messages_assistant_session_created_idx
  on public.ai_chat_messages (chat_session_id, created_at desc)
  where sender_role = 'assistant';
