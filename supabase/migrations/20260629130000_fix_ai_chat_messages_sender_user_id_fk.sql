-- Fix: ai_chat_messages.sender_user_id should reference auth.users(id).
-- Some environments still have this FK pointed at a legacy profile table, which
-- rejects valid Supabase auth user IDs when EIVA saves healie messages.

alter table public.ai_chat_messages
  drop constraint if exists ai_chat_messages_sender_user_id_fkey;

update public.ai_chat_messages
set sender_user_id = null
where sender_user_id is not null
  and not exists (
    select 1
    from auth.users
    where auth.users.id = public.ai_chat_messages.sender_user_id
  );

alter table public.ai_chat_messages
  add constraint ai_chat_messages_sender_user_id_fkey
  foreign key (sender_user_id)
  references auth.users (id)
  on delete set null;
