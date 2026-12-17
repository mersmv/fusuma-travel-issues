"use client";

import { useActionState } from "react";
import { clasificarTicket } from "../lib/server/acciones.ts";

export function ConsultaIA({ id, version, asignado }: { id: string; version: string; asignado: boolean }) {
  const [mensaje, enviar, pendiente] = useActionState(clasificarTicket, "");
  return (
    <form action={enviar} className="mt-5 space-y-3">
      <input type="hidden" name="ticketId" value={id} />
      <input type="hidden" name="version" value={version} />
      {asignado && (
        <label className="flex cursor-pointer items-start gap-2 text-sm text-mute">
          <input type="checkbox" required name="confirmar" className="mt-1 accent-brand" />
          Consultar de nuevo sin cambiar la categoría ni la evaluación.
        </label>
      )}
      <button disabled={pendiente} className="h-10 rounded-[9px] border border-brand px-4 text-sm font-semibold text-brand disabled:opacity-60">
        {pendiente ? "Consultando…" : asignado ? "Pedir segunda opinión" : "Clasificar ahora"}
      </button>
      {mensaje && <p role="status" className="rounded-xl bg-pale p-3 text-sm">{mensaje}</p>}
    </form>
  );
}
