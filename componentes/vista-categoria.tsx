"use client";

import { useActionState, useState } from "react";
import type { EquipoConNombre } from "../lib/server/equipos.ts";
import { corregir } from "../lib/server/acciones.ts";

type Props = { version: string; equipos: EquipoConNombre[]; id: string; actual: string | null; revisada: boolean };

export function VistaCategoria({ version, equipos, id, actual, revisada }: Props) {
  const [categoriaId, seleccionar] = useState(actual ?? "");
  const [error, guardar, pendiente] = useActionState(corregir, "");
  const categoria = equipos.find(item => item.id === categoriaId);
  const responsable = categoria?.responsable;
  const misma = actual === categoriaId;
  const completada = revisada && misma;
  const accion = !actual ? "Asignar categoría" : misma ? "Confirmar categoría" : "Corregir categoría";

  return (
    <form action={guardar} className="mt-8">
      <input type="hidden" name="ticketId" value={id} />
      <input type="hidden" name="version" value={version} />
      <input type="hidden" name="anterior" value={actual ?? ""} />
      <label className="block text-sm font-semibold" htmlFor="categoriaId">
        Categoría
        <select id="categoriaId" name="categoriaId" required value={categoriaId}
          onChange={evento => seleccionar(evento.target.value)}
          disabled={pendiente}
          className="mt-2 h-11 w-full rounded-lg border border-line bg-white px-3 text-sm font-normal text-ink">
          {!actual && <option value="" disabled>Elige una categoría</option>}
          {equipos.map(item => <option key={item.id} value={item.id}>{item.nombre}</option>)}
        </select>
      </label>
      {responsable && !completada && (
        <p className="mt-3 text-sm text-mute">
          {misma ? "Seguirá asignado a " : "Se asignará a "}{responsable}.
        </p>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-red-800">{error}</p>}
      <button disabled={!categoria || completada || pendiente}
        className="mt-4 h-10 rounded-lg bg-brand px-4 text-sm font-semibold text-white disabled:opacity-60"
        type="submit">
        {pendiente ? "Guardando…" : completada ? "Categoría revisada" : accion}
      </button>
    </form>
  );
}
