import { fechaLegible } from "../lib/fecha.ts";
import type { Ficha } from "../lib/server/mesa.ts";
import { TableroInteractivo } from "./tablero-interactivo.tsx";

export function Kanban({ tickets }: { tickets: Ficha[] }) {
  const tarjetas = tickets.filter(ticket => ticket.categoriaId).map(ticket => ({
    id: ticket.id,
    version: ticket.version,
    estado: ticket.estado,
    asunto: ticket.subject,
    resumen: ticket.resumen,
    remitente: ticket.fromName,
    fecha: fechaLegible(ticket.receivedAt),
    categoria: ticket.categoriaId,
  }));
  return <TableroInteractivo tarjetas={tarjetas} />;
}
