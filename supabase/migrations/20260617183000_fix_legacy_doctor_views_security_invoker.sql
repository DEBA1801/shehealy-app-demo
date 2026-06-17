-- Make legacy doctor_* compatibility views respect the caller's permissions.
-- This preserves existing view names while removing Supabase security-definer warnings.

alter view if exists public.doctor_profiles
  set (security_invoker = true);

alter view if exists public.doctor_availability_slots
  set (security_invoker = true);

alter view if exists public.doctor_recurring_availability_rules
  set (security_invoker = true);

alter view if exists public.doctor_specialization_assignments
  set (security_invoker = true);
