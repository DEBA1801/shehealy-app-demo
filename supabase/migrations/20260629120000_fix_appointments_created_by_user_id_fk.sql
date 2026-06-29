-- Drop the incorrect constraint referencing legacy profiles table (now healer_profiles)
alter table public.appointments
  drop constraint if exists appointments_created_by_user_id_fkey;

-- Re-add the constraint pointing to the auth.users table
alter table public.appointments
  add constraint appointments_created_by_user_id_fkey
  foreign key (created_by_user_id)
  references auth.users (id)
  on delete set null;
