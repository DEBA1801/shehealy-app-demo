-- Fix: healie_profiles.user_id FK currently references public.profiles(id)
-- instead of auth.users(id). This causes inserts to fail when the default
-- Supabase handle_new_user trigger doesn't create a public.profiles row.
-- Re-point the FK directly to auth.users(id) which is the actual source of truth.

alter table public.healie_profiles
  drop constraint if exists healie_profiles_user_id_fkey;

alter table public.healie_profiles
  add constraint healie_profiles_user_id_fkey
  foreign key (user_id) references auth.users (id) on delete cascade;
