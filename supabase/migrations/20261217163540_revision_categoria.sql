alter table public.tickets add column revisada boolean not null default false
  check (not revisada or categoria_id is not null);

-- validar_cambio sigue limitando a los responsables a actualizar solo estado.
grant update(revisada) on public.tickets to authenticated;

create or replace function private.registrar_evento() returns trigger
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
  elsif new.revisada and (not old.revisada or new.categoria_id is distinct from old.categoria_id) then
    if old.categoria_id is null then
      accion := 'asignacion'; mensaje := 'Categoría asignada manualmente';
    elsif new.categoria_id = old.categoria_id then
      accion := 'confirmacion'; mensaje := 'Categoría confirmada';
    else
      accion := 'correccion'; mensaje := 'Categoría corregida';
    end if;
    mensaje := mensaje || ': ' || (select nombre from public.categories where id = new.categoria_id) || '.';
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

