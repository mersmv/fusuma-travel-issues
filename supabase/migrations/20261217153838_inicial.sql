-- Nomadia 0001. Ejecutar una vez en un proyecto Supabase vacío.
-- La transacción evita dejar tablas a medias si falla algún paso.
begin;

-- 1. Cada perfil comparte su identificador con una cuenta de Supabase Auth.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text not null check (btrim(nombre) <> ''),
  rol text not null check (rol in ('administrador', 'responsable'))
);

-- 2. El responsable se consulta aquí para todos los tickets de la categoría.
create table public.categories (
  id text primary key check (id in ('reservas', 'facturacion', 'destino', 'acceso')),
  nombre text not null unique check (btrim(nombre) <> ''),
  responsable_id uuid not null references public.profiles(id)
);

-- 3. Primero se guarda el mensaje, incluso si el modelo aún no ha respondido.
create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  external_id text unique,
  origen text not null check (origen in ('correo', 'manual')),
  received_at timestamptz not null default now(),
  from_name text not null check (btrim(from_name) <> ''),
  from_email text not null check (btrim(from_email) <> ''),
  subject text not null check (btrim(subject) <> ''),
  body text not null check (btrim(body) <> ''),
  estado text not null default 'nuevo'
    check (estado in ('nuevo', 'en_curso', 'esperando', 'resuelto')),

  -- Una corrección manual cambia categoria_id y conserva la propuesta.
  categoria_id text references public.categories(id),
  categoria_sugerida_id text references public.categories(id),
  confianza numeric check (confianza between 0 and 1),
  motivo text check (char_length(btrim(motivo)) between 1 and 300),
  error_clasificacion text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Cada correo necesita su identificador original. Las altas manuales usan NULL.
  constraint origen_coherente check (
    (origen = 'correo' and external_id is not null and btrim(external_id) <> '')
    or (origen = 'manual' and external_id is null)
  ),
  -- La propuesta se guarda completa o se deja pendiente.
  constraint propuesta_completa check (
    num_nonnulls(categoria_sugerida_id, confianza, motivo) = 0
    or (num_nonnulls(categoria_sugerida_id, confianza, motivo) = 3
        and categoria_id is not null)
  )
);

-- 4. Cada cambio puede tener su propia fila en el historial.
create table public.ticket_events (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets(id) on delete cascade,
  actor_id uuid not null references public.profiles(id),
  tipo text not null check (btrim(tipo) <> ''),
  detalle text not null check (btrim(detalle) <> ''),
  created_at timestamptz not null default now()
);

-- 5. Facilitar la búsqueda de tickets por equipo y del historial por ticket.
create index categories_responsable_idx on public.categories (responsable_id);
create index tickets_categoria_estado_idx on public.tickets (categoria_id, estado);
create index ticket_events_ticket_fecha_idx on public.ticket_events (ticket_id, created_at desc);

-- 6. DEFAULT now() solo se aplica al insertar. El disparador actualiza la fecha al editar.
create function public.nomadia_actualizar_fecha()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

revoke execute on function public.nomadia_actualizar_fecha() from public, anon, authenticated;
create trigger tickets_actualizar_fecha
before update on public.tickets
for each row execute function public.nomadia_actualizar_fecha();

-- 7. Las reglas de acceso de cada rol se definirán en la siguiente migración.
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.tickets enable row level security;
alter table public.ticket_events enable row level security;
revoke all on public.profiles, public.categories, public.tickets, public.ticket_events
  from public, anon, authenticated;

commit;
