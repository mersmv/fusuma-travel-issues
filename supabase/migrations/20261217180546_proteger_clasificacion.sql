-- Solo metadatos de solicitudes, sin contenido de correos.
create table private.solicitudes_ia (
  ticket uuid primary key references public.tickets(id) on delete cascade,
  actor uuid not null,
  inicio timestamptz not null
);
alter table private.solicitudes_ia enable row level security;
revoke all on private.solicitudes_ia from public, anon, authenticated;

create function private.reservar_ia(p_ticket uuid, p_version timestamptz)
returns text language plpgsql security definer set search_path = '' as $$
declare
  usuario uuid := auth.uid();
  instante timestamptz;
begin
  if not private.es_administracion() then raise insufficient_privilege; end if;
  -- Serializa la comprobación de cuota entre pestañas e instancias.
  perform pg_advisory_xact_lock(hashtextextended(usuario::text, 0));
  instante := clock_timestamp();
  if not exists (select from public.tickets where id=p_ticket and updated_at=p_version)
    then return 'cambio'; end if;
  delete from private.solicitudes_ia where inicio <= instante - interval '75 seconds';
  if exists (select from private.solicitudes_ia where ticket=p_ticket)
    then return 'duplicado'; end if;
  if (select count(*) from private.solicitudes_ia where actor=usuario
      and inicio > instante - interval '1 minute') >= 20 then return 'limite'; end if;
  insert into private.solicitudes_ia values (p_ticket, usuario, instante)
    on conflict do nothing;
  if not found then return 'duplicado'; end if;
  return 'ok';
end;
$$;
revoke all on function private.reservar_ia(uuid,timestamptz) from public, anon;
grant execute on function private.reservar_ia(uuid,timestamptz) to authenticated;

create function public.reservar_ia(p_ticket uuid, p_version timestamptz)
returns text language sql security invoker set search_path = ''
begin atomic
  select private.reservar_ia(p_ticket,p_version);
end;
revoke all on function public.reservar_ia(uuid,timestamptz) from public, anon;
grant execute on function public.reservar_ia(uuid,timestamptz) to authenticated;

create function private.proteger_propuesta() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (old.categoria_sugerida_id is not null or old.revisada) and
    (new.categoria_sugerida_id,new.confianza,new.motivo) is distinct from
    (old.categoria_sugerida_id,old.confianza,old.motivo)
    or (old.revisada and not new.revisada)
  then raise exception 'La primera propuesta y la revisión se conservan'; end if;
  return new;
end;
$$;
revoke all on function private.proteger_propuesta() from public,anon,authenticated;
create trigger proteger_propuesta before update on public.tickets
for each row execute function private.proteger_propuesta();
