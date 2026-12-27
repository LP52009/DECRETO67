import { useState } from 'react';
import { Check, Copy, Database, X } from 'lucide-react';

interface SetupGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SQL_SCHEMA = `-- Esquema SQL alineado con Supabase para decreto67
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
alter table public.notas enable row level security;`;

export function SetupGuideModal({ isOpen, onClose }: SetupGuideModalProps) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(SQL_SCHEMA);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="setup-guide-title"
    >
      <div className="w-full max-w-2xl rounded-lg border border-slate-200 bg-white shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Database className="h-4 w-4 text-slate-700" />
            <h2 id="setup-guide-title" className="text-base font-semibold text-slate-900">
              Estructura de Base de Datos (Supabase)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-900">
              Tablas conectadas: profiles, colegios, semestres, asignaturas, notas
            </p>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copiado' : 'Copiar SQL'}
            </button>
          </div>
          <pre className="max-h-72 overflow-y-auto rounded-md border border-slate-200 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100">
            {SQL_SCHEMA}
          </pre>
        </div>

        <div className="flex justify-end border-t border-slate-200 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
