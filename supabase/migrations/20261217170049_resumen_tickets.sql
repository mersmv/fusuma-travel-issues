alter table public.tickets add column resumen text
  check (char_length(btrim(resumen)) between 1 and 140 and resumen !~ '[[:cntrl:]]');

-- La política y el trigger validar_cambio siguen reservando esta edición a administración.
grant update (resumen) on public.tickets to authenticated;

-- Completar solo el resumen no representa una nueva clasificación.
create or replace trigger historial
after insert or update of estado, categoria_id, categoria_sugerida_id,
  confianza, motivo, error_clasificacion, revisada on public.tickets
for each row execute function private.registrar_evento();
