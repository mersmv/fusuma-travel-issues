-- La sesión que consulta determina las filas visibles mediante RLS.
create function public.consultar_mesa(
  vista text default 'contadores', persona text default '', categoria text default '',
  estado_filtro text default '', buscar text default '', ascendente boolean default false,
  pagina integer default 0, umbral numeric default 0.75
) returns jsonb language sql stable security invoker set search_path = '' as $$
with grupos as (
  select t.estado, t.categoria_id, c.responsable_id, count(*) cantidad,
    count(*) filter (where not t.revisada and t.confianza <= umbral) dudosos
  from public.tickets t left join public.categories c on c.id=t.categoria_id
  group by t.estado,t.categoria_id,c.responsable_id
), filtrados as materialized (
  select t.id,t.received_at,t.categoria_id
  from public.tickets t
  where vista <> 'contadores'
    and (vista <> 'sin-clasificar' or t.categoria_id is null)
    and (vista <> 'dudosos' or (not t.revisada and t.confianza <= umbral))
    and (categoria='' or t.categoria_id=categoria)
    and (estado_filtro='' or (t.estado=estado_filtro and t.categoria_id is not null))
    and (persona='' or (persona='ninguno' and t.categoria_id is null)
      or t.categoria_id in (select c.id from public.categories c join public.profiles p
        on p.id=c.responsable_id where p.codigo=persona))
    and (buscar='' or strpos(lower(concat_ws(' ',t.subject,t.from_name,t.from_email,t.body,
      coalesce(t.resumen,''),coalesce(t.external_id,''))),lower(buscar))>0)
), totales as (
  select count(*) total,count(*) filter (where categoria_id is null) pendientes,
    least(greatest(pagina,1),greatest(1,(count(*)+7)/8)) actual from filtrados
), seleccion as (
  select f.id from filtrados f where pagina>0 or f.categoria_id is not null
  order by case when ascendente then f.received_at end asc, f.received_at desc, f.id
  limit case when pagina>0 then 8 end offset (select (actual-1)*8 from totales)
)
select jsonb_build_object(
  'grupos',coalesce((select jsonb_agg(g) from grupos g),'[]'),
  'total',total,'pendientes',pendientes,'pagina',actual,
  'tickets',coalesce((select jsonb_agg(jsonb_build_object(
    'id',t.id,'version',t.updated_at,'externalId',t.external_id,'receivedAt',t.received_at,
    'fromName',t.from_name,'subject',t.subject,'resumen',t.resumen,'estado',t.estado,
    'categoriaId',t.categoria_id,'confianza',t.confianza,'revisada',t.revisada,
    'errorClasificacion',t.error_clasificacion,
    'responsable',case when p.id is not null then jsonb_build_object('codigo',p.codigo,'nombre',p.nombre) end
  ) order by case when ascendente then t.received_at end asc,t.received_at desc,t.id)
  from seleccion s join public.tickets t on t.id=s.id
  left join public.categories c on c.id=t.categoria_id
  left join public.profiles p on p.id=c.responsable_id),'[]')
) from totales;
$$;
revoke all on function public.consultar_mesa(text,text,text,text,text,boolean,integer,numeric) from public,anon;
grant execute on function public.consultar_mesa(text,text,text,text,text,boolean,integer,numeric) to authenticated;
