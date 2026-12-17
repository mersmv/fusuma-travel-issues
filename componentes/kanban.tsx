import { fechaLegible } from "../lib/fecha.ts";
import type { Ticket } from "../lib/server/mesa.ts";
import { TableroInteractivo } from "./tablero-interactivo.tsx";

export function Kanban({ tickets }: { tickets: Ticket[] }) {
  const tarjetas = tickets.filter(ticket => ticket.categoriaId).map(ticket => ({
    id: ticket.id,
    estado: ticket.estado,
    asunto: ticket.subject,
    remitente: ticket.fromName,
    fecha: fechaLegible(ticket.receivedAt),
    categoria: ticket.categoriaId,
  }));
  return <TableroInteractivo tarjetas={tarjetas} />;
}
