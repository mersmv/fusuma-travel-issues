-- Solo se reciben avisos del canal propio. No se conceden permisos de envío.
create policy recibir_avisos_mesa on realtime.messages
for select to authenticated
using (
  extension = 'broadcast'
  and (select realtime.topic()) = 'mesa:' || (select auth.uid())::text
  and exists (select 1 from public.profiles where id = (select auth.uid()))
);

-- El propietario anterior puede haber perdido acceso a la fila. El trigger
-- resuelve los destinatarios y nunca transmite el contenido del ticket.
create function private.avisar_mesa() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  anterior uuid;
  actual uuid;
  destinatario uuid;
begin
  if auth.uid() is null and current_setting('role', true) in ('anon','authenticated') then
    return null;
  end if;
  if tg_table_name = 'categories' then
    anterior := old.responsable_id;
    actual := new.responsable_id;
  else
    if tg_op <> 'INSERT' then
      select responsable_id into anterior from public.categories where id = old.categoria_id;
    end if;
    if tg_op <> 'DELETE' then
      select responsable_id into actual from public.categories where id = new.categoria_id;
    end if;
  end if;

  for destinatario in
    select id from public.profiles
    where rol = 'administrador' or id in (anterior, actual)
  loop
    perform realtime.send('{}'::jsonb, 'actualizar', 'mesa:' || destinatario::text, true);
  end loop;
  return null;
end;
$$;

revoke all on function private.avisar_mesa() from public, anon, authenticated;

create trigger avisar_tickets after insert or update or delete on public.tickets
for each row execute function private.avisar_mesa();

create trigger avisar_reparto after update of responsable_id on public.categories
for each row when (old.responsable_id is distinct from new.responsable_id)
execute function private.avisar_mesa();
