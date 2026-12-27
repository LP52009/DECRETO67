-- Esquema SQL alineado con las tablas creadas en Supabase para decreto67

create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre_completo text,
  email text
);

create table if not exists public.colegios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  nombre text not null,
  comuna text
);

create table if not exists public.semestres (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  colegio_id uuid not null references public.colegios(id) on delete cascade,
  nombre text not null,
  anio integer not null,
  activo boolean not null default true
);

create table if not exists public.asignaturas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  semestre_id uuid not null references public.semestres(id) on delete cascade,
  nombre text not null,
  es_ponderada boolean not null default false
);

create table if not exists public.notas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  asignatura_id uuid not null references public.asignaturas(id) on delete cascade,
  titulo text not null,
  valor numeric(2,1) not null check (valor >= 1.0 and valor <= 7.0),
  ponderacion integer not null default 100 check (ponderacion >= 1 and ponderacion <= 100),
  fecha date
);

alter table public.profiles enable row level security;
alter table public.colegios enable row level security;
alter table public.semestres enable row level security;
alter table public.asignaturas enable row level security;
alter table public.notas enable row level security;

create policy "Usuarios gestionan su perfil"
  on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "Usuarios gestionan sus propios colegios"
  on public.colegios for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Usuarios gestionan sus propios semestres"
  on public.semestres for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Usuarios gestionan sus propias asignaturas"
  on public.asignaturas for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Usuarios gestionan sus propias notas"
  on public.notas for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
