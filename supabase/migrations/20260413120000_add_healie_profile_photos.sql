alter table public.healie_profiles
  add column if not exists photo_path text;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'healie-profile-photos',
  'healie-profile-photos',
  false,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Healies can upload their own profile photos'
  ) then
    create policy "Healies can upload their own profile photos"
      on storage.objects
      for insert
      to authenticated
      with check (
        bucket_id = 'healie-profile-photos'
        and (storage.foldername(name))[1] = 'healie'
        and (storage.foldername(name))[2] = auth.uid()::text
      );
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Healies can update their own profile photos'
  ) then
    create policy "Healies can update their own profile photos"
      on storage.objects
      for update
      to authenticated
      using (
        bucket_id = 'healie-profile-photos'
        and (storage.foldername(name))[1] = 'healie'
        and (storage.foldername(name))[2] = auth.uid()::text
      )
      with check (
        bucket_id = 'healie-profile-photos'
        and (storage.foldername(name))[1] = 'healie'
        and (storage.foldername(name))[2] = auth.uid()::text
      );
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Healies can delete their own profile photos'
  ) then
    create policy "Healies can delete their own profile photos"
      on storage.objects
      for delete
      to authenticated
      using (
        bucket_id = 'healie-profile-photos'
        and (storage.foldername(name))[1] = 'healie'
        and (storage.foldername(name))[2] = auth.uid()::text
      );
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Healies can view their own profile photos'
  ) then
    create policy "Healies can view their own profile photos"
      on storage.objects
      for select
      to authenticated
      using (
        bucket_id = 'healie-profile-photos'
        and (storage.foldername(name))[1] = 'healie'
        and (storage.foldername(name))[2] = auth.uid()::text
      );
  end if;
end $$;
