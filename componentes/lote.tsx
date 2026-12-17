"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { clasificarPendiente } from "../lib/server/acciones.ts";

type Correo = { id: string; nombre: string };
type Resultado = Correo & { asignado: boolean; detalle: string };

export function Lote({ tickets }: { tickets: Correo[] }) {
  const router = useRouter();
  const bloqueo = useRef(false);
  const [actualizando, iniciar] = useTransition();
  const [actual, setActual] = useState("");
  const [resultados, setResultados] = useState<Resultado[]>([]);
  const procesando = !!actual || actualizando;
  const asignados = resultados.filter(r => r.asignado).length;

  async function ejecutar() {
    if (bloqueo.current || procesando || !tickets.length) return;
    bloqueo.current = true;
    setResultados([]);
    try {
      for (const [indice, ticket] of tickets.entries()) {
        setActual(`Clasificando ${indice + 1} de ${tickets.length}`);
        let fila: Resultado;
        try {
          const respuesta = await clasificarPendiente(ticket.id);
          if (respuesta.pausar) {
            setResultados(prev => [...prev, { ...ticket, asignado: false,
              detalle: (respuesta.error ?? "") + " Lote detenido. Los demás siguen pendientes." }]);
            break;
          }
          const persona = respuesta.responsable;
          fila = { ...ticket, asignado: !!persona,
            detalle: persona ?? respuesta.error ?? "Sin asignar" };
        } catch {
          fila = { ...ticket, asignado: false, detalle: "No se pudo confirmar. Revisa el ticket." };
        }
        setResultados(prev => [...prev, fila]);
      }
    } finally {
      iniciar(() => router.refresh());
      setActual("");
      bloqueo.current = false;
    }
  }

  return (
    <div className="max-w-full">
      <button type="button" onClick={ejecutar} disabled={procesando || !tickets.length}
        className="inline-flex h-10 items-center gap-2 rounded-[9px] bg-brand px-4 text-sm font-semibold text-white disabled:opacity-70">
        {procesando && <span aria-hidden="true" className="size-4 rounded-full border-2 border-white/50 border-t-white motion-safe:animate-spin" />}
        {procesando ? actual || "Actualizando lista…" : tickets.length ? `Clasificar ${tickets.length} ${tickets.length === 1 ? "pendiente" : "pendientes"}` : "Sin pendientes"}
      </button>
      <div role="status" className="text-sm text-mute">
        {actual ? (
          <span className="mt-2 block">{resultados.length} de {tickets.length} procesados</span>
        ) : resultados.length > 0 && (
          <span className="mt-2 block">{asignados} de {resultados.length} asignados</span>
        )}
      </div>
      {resultados.length > 0 && (
        <ul className="mt-2 max-w-72 space-y-1 text-xs">
          {resultados.map(r => (
            <li key={r.id}>
              <Link className="font-semibold text-brand hover:underline" href={`/tickets/${r.id}`}>{r.nombre}</Link>
              <span className={r.asignado ? "ml-2 text-ink" : "ml-2 text-amber-900"}>{r.detalle}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
