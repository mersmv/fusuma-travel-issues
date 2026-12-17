"use client";

import Link from "./enlace.tsx";
import { useOptimistic, useState, useTransition } from "react";
import {
  DndContext, DragOverlay, PointerSensor, pointerWithin, useDraggable,
  useDroppable, useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import { categoriaPorId, estados, nombreEstado, type Estado } from "../lib/catalogo.ts";
import { moverEnTablero } from "../lib/server/acciones.ts";

type Tarjeta = {
  id: string;
  version: string;
  estado: Estado;
  asunto: string;
  resumen: string | null;
  remitente: string;
  fecha: string;
  categoria: string | null;
};

type Mover = (tarjeta: Tarjeta, destino: Estado) => void;

function Resumen({ tarjeta }: { tarjeta: Tarjeta }) {
  return (
    <>
      <span className="block text-sm font-semibold leading-snug">{tarjeta.asunto}</span>
      {tarjeta.resumen && (
        <span className="mt-1 line-clamp-2 text-[13px] leading-5 text-mute" title={tarjeta.resumen}>
          <span className="sr-only">Resumen de IA. </span>{tarjeta.resumen}
        </span>
      )}
      <span className="mt-2 block text-xs text-mute">{tarjeta.remitente}</span>
      <span className="block text-xs text-mute">{tarjeta.fecha}</span>
      <span className="mt-2 block text-xs text-brand">{categoriaPorId(tarjeta.categoria ?? "")?.nombre}</span>
    </>
  );
}

function Ficha({ tarjeta, mover, ocupado }: { tarjeta: Tarjeta; mover: Mover; ocupado: boolean }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: tarjeta.id, disabled: ocupado });
  return (
    <li ref={setNodeRef} className={`ficha relative rounded-xl border border-line bg-white hover:border-brand ${isDragging ? "opacity-35" : ""}`}>
      <Link href={`/tickets/${tarjeta.id}`} className="block rounded-xl p-3 pr-10 pb-1">
        <Resumen tarjeta={tarjeta} />
      </Link>
      <span {...listeners} aria-hidden="true" title="Arrastrar ticket"
        className="agarre absolute top-0 right-0 grid h-12 w-10 cursor-grab touch-none place-items-center text-mute hover:text-brand active:cursor-grabbing">
        <svg width="16" height="24" viewBox="0 0 16 24" fill="currentColor">
          {[5,12,19].map(y => <g key={y}><circle cx="5" cy={y} r="1.8"/><circle cx="11" cy={y} r="1.8"/></g>)}
        </svg>
      </span>
      <div className="estado-ticket">
        <select aria-label={`Mover ${tarjeta.asunto}`} value={tarjeta.estado} disabled={ocupado}
          onChange={event => {
            const destino = estados.find(e => e.id === event.target.value);
            if (destino) mover(tarjeta, destino.id);
          }}>
          {estados.map(e => <option key={e.id} value={e.id}>{e.nombre}</option>)}
        </select>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </div>
    </li>
  );
}

function Columna({ estado, tarjetas, mover, ocupado }: {
  estado: Estado; tarjetas: Tarjeta[]; mover: Mover; ocupado: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: estado });
  return (
    <section data-estado={estado} data-sobre={isOver} ref={setNodeRef} aria-label={nombreEstado(estado)}
      className={`columna min-h-40 min-w-0 rounded-xl p-3 transition-colors ${isOver ? "bg-pale ring-2 ring-brand" : "bg-[#f6f7fb]"}`}>
      <h2 className="flex items-center justify-between gap-1 px-1 text-sm font-semibold">
        {nombreEstado(estado)}
        <span className="tabular-nums">{tarjetas.length}</span>
      </h2>
      <ul className="mt-3 grid gap-2">
        {tarjetas.map(t => <Ficha key={t.id} tarjeta={t} mover={mover} ocupado={ocupado} />)}
        {!tarjetas.length && <li className="vacia">{isOver ? "Suelta el ticket aquí" : "Sin tickets"}</li>}
      </ul>
    </section>
  );
}

export function TableroInteractivo({ tarjetas }: { tarjetas: Tarjeta[] }) {
  const [activa, activar] = useState<Tarjeta>();
  const [mensaje, avisar] = useState("");
  const [ocupado, iniciar] = useTransition();
  const [lista, anticipar] = useOptimistic(tarjetas, (actuales, cambio: Tarjeta) =>
    actuales.map(t => t.id === cambio.id ? cambio : t));
  const sensores = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const mover: Mover = (tarjeta, destino) => {
    if (ocupado || destino === tarjeta.estado) return;
    iniciar(async () => {
      anticipar({ ...tarjeta, estado: destino });
      try {
        const ok = await moverEnTablero(tarjeta.id, destino, tarjeta.version);
        avisar(ok ? `Guardado en ${nombreEstado(destino)}.` : "El ticket ha cambiado. Revisa su estado antes de reintentar.");
      } catch {
        avisar("No se pudo confirmar el cambio. Comprueba la conexión y vuelve a intentarlo.");
      }
    });
  };

  function soltar({ over }: DragEndEvent) {
    const destino = estados.find(e => e.id === over?.id);
    if (activa && destino) mover(activa, destino.id);
    activar(undefined);
  }

  return (
    <DndContext id="kanban" sensors={sensores} collisionDetection={pointerWithin}
      onDragStart={({ active }) => activar(lista.find(t => t.id === active.id))}
      onDragCancel={() => activar(undefined)} onDragEnd={soltar}>
      <p className="my-3 text-sm text-mute empty:hidden" role="status">
        {ocupado ? "Guardando cambio…" : mensaje}
      </p>
      <div className="kanban grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {estados.map(e => <Columna key={e.id} estado={e.id} tarjetas={lista.filter(t => t.estado === e.id)}
          mover={mover} ocupado={ocupado} />)}
      </div>
      <DragOverlay dropAnimation={null}>
        {activa && <div className="rounded-xl border border-brand bg-white p-3 shadow-xl"><Resumen tarjeta={activa} /></div>}
      </DragOverlay>
    </DndContext>
  );
}
