-- SMART MECH AI — Phase 1 database
create extension if not exists pgcrypto;

create table if not exists public.camps (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  location text,
  created_at timestamptz not null default now()
);

create table if not exists public.equipment (
  id uuid primary key default gen_random_uuid(),
  asset_code text not null unique,
  name text not null,
  category text not null,
  make text,
  model text,
  camp_id uuid references public.camps(id) on delete set null,
  meter_type text not null default 'Hours' check (meter_type in ('Hours','KM')),
  current_meter numeric(12,1) not null default 0,
  status text not null default 'Available' check (status in ('Available','Running','Breakdown','Under Maintenance','Standby')),
  notes text,
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.service_schedules (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.equipment(id) on delete cascade,
  system_name text not null,
  service_task text not null,
  meter_type text not null check (meter_type in ('Hours','KM')),
  interval_value numeric(12,1) not null check (interval_value > 0),
  last_service_meter numeric(12,1) not null default 0,
  next_due_meter numeric(12,1) not null,
  due_date date,
  priority text not null default 'Normal' check (priority in ('Low','Normal','High','Critical')),
  created_at timestamptz not null default now()
);

create table if not exists public.maintenance_records (
  id uuid primary key default gen_random_uuid(),
  equipment_id uuid not null references public.equipment(id) on delete cascade,
  service_date date not null default current_date,
  meter_reading numeric(12,1) not null default 0,
  meter_type text not null check (meter_type in ('Hours','KM')),
  system_name text not null,
  work_description text not null,
  parts_replaced text,
  oil_grade_quantity text,
  agency_technician text,
  cost numeric(12,2) not null default 0,
  downtime_hours numeric(10,1) not null default 0,
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists equipment_camp_idx on public.equipment(camp_id);
create index if not exists schedules_equipment_idx on public.service_schedules(equipment_id);
create index if not exists maintenance_equipment_date_idx on public.maintenance_records(equipment_id, service_date desc);

alter table public.camps enable row level security;
alter table public.equipment enable row level security;
alter table public.service_schedules enable row level security;
alter table public.maintenance_records enable row level security;

-- Authenticated users can work with records. For a single-user setup, create only one auth user.
do $$ declare t text; begin
  foreach t in array array['camps','equipment','service_schedules','maintenance_records'] loop
    execute format('drop policy if exists "auth users manage %I" on public.%I', t, t);
    execute format('create policy "auth users manage %I" on public.%I for all to authenticated using (true) with check (true)', t, t);
  end loop;
end $$;

-- Optional starter camp. Change or delete it after first login.
insert into public.camps(name, location) values ('Main Camp', 'Add project location')
on conflict (name) do nothing;
