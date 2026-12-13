-- =====================================================================
--  supabase-schema.sql  |  Absensi Anggota
--  Jalankan sekali di Supabase Dashboard > SQL Editor (role postgres)
--  pada proyek BARU. Ini bukan migrasi untuk data yang sudah ada.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. TABEL
-- ---------------------------------------------------------------------

-- Petugas & admin (akun login). Anggota biasa TIDAK punya akun login.
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text not null check (char_length(full_name) between 2 and 100),
  role       text not null check (role in ('admin', 'petugas')),
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);

create sequence public.member_no_seq start 1;

create table public.members (
  id            uuid primary key default gen_random_uuid(),
  member_no     text unique,
  full_name     text not null check (char_length(full_name) between 2 and 100),
  phone         text not null check (phone ~ '^[0-9]{8,15}$'),
  birth_place   text check (birth_place is null or char_length(birth_place) between 2 and 100),
  birth_date    date check (birth_date is null or (birth_date >= date '1920-01-01' and birth_date <= current_date)),
  photo_path    text not null unique,
  status        text not null default 'pending'
                check (status in ('pending', 'active', 'rejected', 'suspended')),
  status_reason text,
  reviewed_by   uuid references public.profiles (id) on delete set null,
  reviewed_at   timestamptz,
  created_at    timestamptz not null default now(),
  constraint members_phone_key unique (phone),
  constraint members_active_has_no
    check (status not in ('active', 'suspended') or member_no is not null)
);

create table public.events (
  id            uuid primary key default gen_random_uuid(),
  title         text not null check (char_length(title) between 3 and 150),
  location_name text not null check (char_length(location_name) between 2 and 150),
  latitude      double precision not null check (latitude between -90 and 90),
  longitude     double precision not null check (longitude between -180 and 180),
  radius_m      integer not null default 100 check (radius_m between 20 and 5000),
  geo_required  boolean not null default true,
  starts_at     timestamptz not null,
  ends_at       timestamptz not null,
  created_by    uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  constraint events_window_valid check (ends_at > starts_at)
);
create index events_starts_at_idx on public.events (starts_at desc);

create table public.attendances (
  id               uuid primary key default gen_random_uuid(),
  event_id         uuid not null references public.events (id) on delete restrict,
  member_id        uuid not null references public.members (id) on delete restrict,
  recorded_by      uuid references public.profiles (id) on delete set null,
  recorded_at      timestamptz not null default now(),   -- selalu waktu server
  method           text not null default 'manual'
                   check (method in ('manual', 'scan', 'correction')),
  staff_lat        double precision,
  staff_lng        double precision,
  staff_accuracy_m real,
  distance_m       real,
  constraint attendances_event_member_key unique (event_id, member_id)
);
create index attendances_member_idx on public.attendances (member_id);

-- Log audit: hanya bisa ditambah (append-only), diisi oleh trigger.
create table public.audit_logs (
  id         bigint generated always as identity primary key,
  at         timestamptz not null default now(),
  actor      uuid,
  action     text not null,
  table_name text not null,
  record_id  text,
  old_data   jsonb,
  new_data   jsonb,
  reason     text
);
create index audit_logs_at_idx on public.audit_logs (at desc);

-- ---------------------------------------------------------------------
-- 2. FUNGSI BANTU
-- ---------------------------------------------------------------------

create function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and is_active
  )
$$;

create function public.is_staff() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and is_active
  )
$$;

-- Jarak dua titik koordinat dalam meter (rumus Haversine).
create function public.haversine_m(
  lat1 double precision, lng1 double precision,
  lat2 double precision, lng2 double precision
) returns double precision
language sql immutable parallel safe set search_path = ''
as $$
  select 2 * 6371000 * asin(least(1, sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  )))
$$;

-- Boleh melihat foto anggota? Admin: semua. Petugas: anggota aktif / yang punya riwayat hadir.
create function public.can_view_member_photo(p_path text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_admin()
      or (public.is_staff() and exists (
            select 1 from public.members m
            where m.photo_path = p_path
              and (m.status = 'active'
                   or exists (select 1 from public.attendances a where a.member_id = m.id))
         ))
$$;

-- ---------------------------------------------------------------------
-- 3. AUDIT TRIGGER (+ perlindungan audit_logs)
-- ---------------------------------------------------------------------

create function public.audit_row() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_old jsonb;
  v_new jsonb;
begin
  if tg_op in ('UPDATE', 'DELETE') then v_old := to_jsonb(old); end if;
  if tg_op in ('INSERT', 'UPDATE') then v_new := to_jsonb(new); end if;

  insert into public.audit_logs (actor, action, table_name, record_id, old_data, new_data, reason)
  values (
    auth.uid(), tg_op, tg_table_name,
    coalesce(v_new ->> 'id', v_old ->> 'id'),
    v_old, v_new,
    nullif(current_setting('app.reason', true), '')
  );
  return null;
end
$$;

create trigger audit_profiles    after insert or update or delete on public.profiles
  for each row execute function public.audit_row();
create trigger audit_members     after insert or update or delete on public.members
  for each row execute function public.audit_row();
create trigger audit_events      after insert or update or delete on public.events
  for each row execute function public.audit_row();
create trigger audit_attendances after insert or update or delete on public.attendances
  for each row execute function public.audit_row();

create function public.audit_logs_block_change() returns trigger
language plpgsql
as $$
begin
  raise exception 'audit_logs bersifat append-only';
end
$$;

create trigger audit_logs_no_row_change before update or delete on public.audit_logs
  for each row execute function public.audit_logs_block_change();
create trigger audit_logs_no_truncate before truncate on public.audit_logs
  for each statement execute function public.audit_logs_block_change();

-- ---------------------------------------------------------------------
-- 4. RPC (satu-satunya jalur menulis data penting)
-- ---------------------------------------------------------------------

-- Petugas mencatat kehadiran. Waktu, pencatat, jendela waktu, status anggota,
-- dan radius lokasi semuanya diperiksa di server.
create function public.record_attendance(
  p_event_id  uuid,
  p_member_id uuid,
  p_lat       double precision default null,
  p_lng       double precision default null,
  p_accuracy  double precision default null,
  p_method    text default 'manual'
) returns public.attendances
language plpgsql security definer set search_path = ''
as $$
declare
  v_event public.events;
  v_dist  double precision;
  v_row   public.attendances;
begin
  if not public.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_method not in ('manual', 'scan') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into v_event from public.events where id = p_event_id;
  if not found then raise exception 'event_not_found'; end if;

  if now() < v_event.starts_at or now() > v_event.ends_at then
    raise exception 'outside_window';
  end if;

  if not exists (select 1 from public.members where id = p_member_id and status = 'active') then
    raise exception 'member_not_active';
  end if;

  if v_event.geo_required then
    if p_lat is null or p_lng is null or p_accuracy is null
       or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
      raise exception 'location_required';
    end if;
    if p_accuracy > 100 then raise exception 'low_accuracy'; end if;

    v_dist := public.haversine_m(p_lat, p_lng, v_event.latitude, v_event.longitude);
    if v_dist > v_event.radius_m then raise exception 'outside_radius'; end if;
  end if;

  insert into public.attendances
    (event_id, member_id, recorded_by, method, staff_lat, staff_lng, staff_accuracy_m, distance_m)
  values
    (p_event_id, p_member_id, auth.uid(), p_method, p_lat, p_lng, p_accuracy, v_dist)
  returning * into v_row;

  return v_row;
exception
  when unique_violation then
    raise exception 'already_recorded';
end
$$;

-- Admin menyetujui / menolak / menangguhkan / mengaktifkan anggota.
create function public.set_member_status(
  p_member_id uuid,
  p_status    text,
  p_reason    text default null
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_current text;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_status not in ('active', 'rejected', 'suspended') then
    raise exception 'invalid_transition';
  end if;

  select status into v_current from public.members where id = p_member_id for update;
  if not found then raise exception 'member_not_found'; end if;

  if not (
       (v_current = 'pending'   and p_status in ('active', 'rejected'))
    or (v_current = 'active'    and p_status = 'suspended')
    or (v_current in ('suspended', 'rejected') and p_status = 'active')
  ) then
    raise exception 'invalid_transition';
  end if;

  if p_status in ('rejected', 'suspended')
     and char_length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'reason_required';
  end if;

  perform set_config('app.reason', coalesce(btrim(p_reason), ''), true);

  update public.members set
    status        = p_status,
    status_reason = case when p_status = 'active' then null else btrim(p_reason) end,
    member_no     = case when p_status = 'active'
                      then coalesce(member_no, 'M-' || lpad(nextval('public.member_no_seq')::text, 5, '0'))
                      else member_no end,
    reviewed_by   = auth.uid(),
    reviewed_at   = now()
  where id = p_member_id;
end
$$;

-- Admin mengoreksi kehadiran (mis. setelah kegiatan selesai). Alasan wajib & tercatat.
create function public.correct_attendance(
  p_event_id  uuid,
  p_member_id uuid,
  p_present   boolean,
  p_reason    text
) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'reason_required';
  end if;
  if not exists (select 1 from public.events where id = p_event_id) then
    raise exception 'event_not_found';
  end if;

  perform set_config('app.reason', btrim(p_reason), true);

  if p_present then
    if not exists (select 1 from public.members where id = p_member_id and status = 'active') then
      raise exception 'member_not_active';
    end if;
    insert into public.attendances (event_id, member_id, recorded_by, method)
    values (p_event_id, p_member_id, auth.uid(), 'correction')
    on conflict (event_id, member_id) do nothing;
  else
    delete from public.attendances
    where event_id = p_event_id and member_id = p_member_id;
  end if;
end
$$;

-- Daftar hadir satu kegiatan (anggota aktif + status hadirnya) untuk admin & petugas.
-- Petugas tidak membaca tabel members langsung, jadi nomor HP tidak terbuka bagi mereka.
create function public.event_roster(p_event_id uuid)
returns table (
  member_id        uuid,
  member_no        text,
  full_name        text,
  photo_path       text,
  present          boolean,
  recorded_at      timestamptz,
  recorded_by_name text,
  distance_m       real,
  method           text
)
language sql stable security definer set search_path = ''
as $$
  select m.id, m.member_no, m.full_name, m.photo_path,
         a.id is not null, a.recorded_at, p.full_name, a.distance_m, a.method
  from public.members m
  left join public.attendances a on a.member_id = m.id and a.event_id = p_event_id
  left join public.profiles p on p.id = a.recorded_by
  where public.is_staff()
    and (m.status = 'active' or a.id is not null)
  order by m.full_name
$$;

-- ---------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------

alter table public.profiles    enable row level security;
alter table public.members     enable row level security;
alter table public.events      enable row level security;
alter table public.attendances enable row level security;
alter table public.audit_logs  enable row level security;

create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

create policy members_select on public.members for select to authenticated
  using ((select public.is_admin()));

create policy events_select on public.events for select to authenticated
  using ((select public.is_staff()));
create policy events_insert on public.events for insert to authenticated
  with check ((select public.is_admin()));
create policy events_update on public.events for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy events_delete on public.events for delete to authenticated
  using ((select public.is_admin()));

create policy attendances_select on public.attendances for select to authenticated
  using ((select public.is_staff()));

create policy audit_logs_select on public.audit_logs for select to authenticated
  using ((select public.is_admin()));

-- ---------------------------------------------------------------------
-- 6. HAK AKSES (prinsip least privilege)
--    Pendaftaran anggota TIDAK lewat klien: dikerjakan /api/register
--    memakai service_role, jadi role anon tidak punya akses apa pun.
-- ---------------------------------------------------------------------

alter default privileges in schema public revoke all on tables    from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;

revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;

grant select on public.profiles, public.members, public.events,
                public.attendances, public.audit_logs to authenticated;
grant insert, update, delete on public.events to authenticated;

grant execute on function
  public.is_admin(),
  public.is_staff(),
  public.can_view_member_photo(text),
  public.record_attendance(uuid, uuid, double precision, double precision, double precision, text),
  public.set_member_status(uuid, text, text),
  public.correct_attendance(uuid, uuid, boolean, text),
  public.event_roster(uuid)
to authenticated;

-- Reset total data aplikasi oleh owner (hanya boleh dipanggil via service_role).
create function public.owner_reset_data(p_owner_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  alter table public.audit_logs disable trigger audit_logs_no_row_change;
  alter table public.attendances disable trigger audit_attendances;
  alter table public.events disable trigger audit_events;
  alter table public.members disable trigger audit_members;
  alter table public.profiles disable trigger audit_profiles;

  truncate table public.attendances, public.events, public.members, public.audit_logs;
  delete from public.profiles where id <> p_owner_id;
  alter sequence public.member_no_seq restart with 1;

  alter table public.profiles enable trigger audit_profiles;
  alter table public.members enable trigger audit_members;
  alter table public.events enable trigger audit_events;
  alter table public.attendances enable trigger audit_attendances;
  alter table public.audit_logs enable trigger audit_logs_no_row_change;
end
$$;

revoke all on function public.owner_reset_data(uuid) from public, anon, authenticated;
grant execute on function public.owner_reset_data(uuid) to service_role;

-- ---------------------------------------------------------------------
-- 7. STORAGE: bucket foto privat (upload hanya via service_role)
-- ---------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('member-photos', 'member-photos', false, 524288, array['image/jpeg'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy member_photos_select on storage.objects for select to authenticated
  using (bucket_id = 'member-photos' and public.can_view_member_photo(name));

-- ---------------------------------------------------------------------
-- 8. ADMIN PERTAMA (jalankan manual setelah schema di atas)
--    a) Dashboard > Authentication > Users > Add user (email + password).
--    b) Matikan "Allow new users to sign up" di Authentication > Sign In / Providers.
--    c) Salin UUID user tersebut, lalu jalankan:
--
--    insert into public.profiles (id, full_name, role)
--    values ('UUID-USER-DI-SINI', 'Nama Admin', 'admin');
--
--    Petugas ditambah dengan cara yang sama, role = 'petugas'.
-- ---------------------------------------------------------------------
