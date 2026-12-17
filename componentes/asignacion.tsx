"use client";

import { useActionState, useState } from "react";
import type { Responsable } from "../lib/catalogo.ts";
import type { EquipoConNombre } from "../lib/server/equipos.ts";
import { asignarResponsable } from "../lib/server/acciones.ts";

type Props = { equipo: EquipoConNombre; responsables: Responsable[]; total: number };

export function Asignacion({ equipo, responsables, total }: Props) {
  const [seleccion, elegir] = useState<string | null>(null);
  const [error, guardar, pendiente] = useActionState(asignarResponsable, "");
  const destino = seleccion ?? equipo.responsable_id;
  const cambio = destino !== equipo.responsable_id;
  const nombre = responsables.find(p => p.id === destino)?.nombre;
  const cantidad = total === 1 ? "1 ticket" : `${total} tickets`;

  return (
    <form action={guardar} className="grid items-center gap-3 md:grid-cols-[1fr_13rem_8rem]">
      <input type="hidden" name="categoria" value={equipo.id} />
      <input type="hidden" name="anterior" value={equipo.responsable_id} />
      <div>
        <label htmlFor={equipo.id} className="font-semibold">{equipo.nombre}</label>
        <p className="mt-1 text-sm text-mute">{cantidad} · {equipo.responsable}</p>
      </div>
      <select id={equipo.id} name="responsable" value={destino} disabled={pendiente}
        onChange={evento => elegir(evento.target.value === equipo.responsable_id ? null : evento.target.value)}
        className="h-11 w-full rounded-lg border border-line px-3 text-sm">
        {responsables.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
      </select>
      <button type="submit" disabled={!cambio || pendiente}
        aria-label={`Guardar responsable de ${equipo.nombre}`}
        className="h-11 rounded-lg bg-brand px-3 text-sm font-semibold text-white disabled:bg-[#e7eaf3] disabled:text-mute disabled:cursor-default">
        {pendiente ? "Guardando…" : "Guardar"}
      </button>
      {cambio && (
        <div className="flex flex-wrap items-center gap-3 text-sm md:col-span-3">
          <span role="status">{nombre} recibirá {cantidad} de {equipo.responsable}.</span>
          <button type="button" className="font-semibold text-brand" disabled={pendiente}
            onClick={() => elegir(null)}>Cancelar</button>
        </div>
      )}
      {error && cambio && <p role="alert" className="text-sm text-red-800 md:col-span-3">{error}</p>}
      {!cambio && seleccion && !pendiente && !error && (
        <p role="status" className="text-sm text-emerald-800 md:col-span-3">Responsable actualizado.</p>
      )}
    </form>
  );
}
