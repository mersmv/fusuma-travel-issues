-- La consulta del propio rol evita que la política de profiles se invoque a sí misma.
-- No acepta identificadores externos ni devuelve datos de otros usuarios.
create function private.es_administracion() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and rol = 'administrador'
  );
$$;

revoke all on function private.es_administracion() from public, anon, authenticated;
grant execute on function private.es_administracion() to authenticated;

-- Administración necesita ver también responsables sin categorías asignadas.
create policy listar_responsables on public.profiles
  for select to authenticated
  using (rol = 'responsable' and (select private.es_administracion()));

-- Solo se permite cambiar la referencia al responsable, nunca el nombre o el id.
grant update (responsable_id) on public.categories to authenticated;
create policy gestionar_responsable on public.categories
  for update to authenticated
  using ((select private.es_administracion()))
  with check (
    (select private.es_administracion()) and
    exists (
      select 1 from public.profiles p
      where p.id = responsable_id and p.rol = 'responsable'
    )
  );

