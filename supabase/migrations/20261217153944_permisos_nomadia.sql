alter table public.profiles add column codigo text unique not null
  check ((rol='administrador' and codigo='nora') or
         (rol='responsable' and codigo in ('lucia','marc','irene','dani')));

grant select on public.profiles, public.categories, public.tickets, public.ticket_events to authenticated;
grant insert, update(estado,categoria_id,categoria_sugerida_id,confianza,motivo,error_clasificacion)
  on public.tickets to authenticated;

create policy perfil_propio on public.profiles for select to authenticated
  using (id=(select auth.uid()));
create policy catalogo on public.categories for select to authenticated
  using (exists(select 1 from public.profiles));
create policy ver_tickets on public.tickets for select to authenticated using (
  exists(select 1 from public.profiles where rol='administrador')
  or categoria_id in (select id from public.categories where responsable_id=(select auth.uid()))
);
create policy alta on public.tickets for insert to authenticated
  with check (exists(select 1 from public.profiles where rol='administrador'));
create policy editar on public.tickets for update to authenticated using (
  exists(select 1 from public.profiles where rol='administrador')
  or categoria_id in (select id from public.categories where responsable_id=(select auth.uid()))
) with check (
  exists(select 1 from public.profiles where rol='administrador')
  or categoria_id in (select id from public.categories where responsable_id=(select auth.uid()))
);
create policy historial on public.ticket_events for select to authenticated
  using (ticket_id in (select id from public.tickets));

create schema if not exists private;
create function private.validar_cambio() returns trigger
language plpgsql set search_path='' as $$
begin
  if (to_jsonb(new)-'estado'-'updated_at') is distinct from (to_jsonb(old)-'estado'-'updated_at')
     and not exists(select 1 from public.profiles where id=auth.uid() and rol='administrador')
  then raise insufficient_privilege; end if;
  return new;
end;
$$;
create trigger validar_cambio before update on public.tickets
for each row execute function private.validar_cambio();

-- Solo el trigger puede escribir eventos. El autor procede de la sesión.
create function private.registrar_evento() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  accion text;
  mensaje text;
begin
  if actor is null then raise insufficient_privilege; end if;
  if tg_op='INSERT' then
    accion := 'alta'; mensaje := 'Alta de ticket (' || new.origen || ').';
  elsif new.estado is distinct from old.estado then
    accion := 'estado'; mensaje := 'Pasa a ' || replace(new.estado,'_',' ') || '.';
  elsif new.error_clasificacion is not null then
    accion := 'error'; mensaje := 'Error de clasificación.';
  else
    accion := 'categoria'; mensaje := 'Categoría asignada: ' || coalesce(new.categoria_id,'pendiente') || '.';
  end if;
  insert into public.ticket_events(ticket_id,actor_id,tipo,detalle)
    values(new.id,actor,accion,mensaje);
  return new;
end;
$$;
revoke all on function private.registrar_evento(), private.validar_cambio() from public, anon, authenticated;
create trigger historial after insert or update on public.tickets
for each row execute function private.registrar_evento();

create index ticket_events_actor_idx on public.ticket_events(actor_id);
create index tickets_sugerida_idx on public.tickets(categoria_sugerida_id);
