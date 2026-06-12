-- Migration: Recreate education column in healer_profiles table as jsonb

alter table public.healer_profiles drop column if exists education;
alter table public.healer_profiles add column education jsonb not null default '[]'::jsonb;
