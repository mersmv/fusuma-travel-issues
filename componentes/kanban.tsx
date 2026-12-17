import Link from "next/link";
import { fechaLegible } from "../lib/fecha.ts";
import { estados, tonoEstado } from "../lib/catalogo.ts";
import type { Ticket } from "../lib/server/mesa.ts";

const nombreCorto = (id: string | null) => {
  if (id === "reservas") return "Reservas";
  if (id === "facturacion") return "Facturación";
  if (id === "destino") return "En destino";
  if (id === "acceso") return "Soporte técnico";
  return "";
};

export const Kanban = ({ tickets }: { tickets: Ticket[] }) => {
  const clasificados = tickets.filter((ticket) => ticket.categoriaId);

  return (
    <div className="grid gap-3 xl:grid-cols-4">
      {estados.map((estado) => {
        const columna = clasificados.filter((ticket) => ticket.estado === estado.id);
        return (
          <section key={estado.id} className="rounded-[13px] bg-[#f6f7fb] p-3" aria-label={estado.nombre}>
            <h2 className="flex items-center justify-between px-1 text-sm font-semibold">
              {estado.nombre}
              <span className={`rounded-md px-2 py-0.5 text-xs ${tonoEstado[estado.id]}`}>{columna.length}</span>
            </h2>
            <ul className="mt-3 grid gap-2">
              {columna.length === 0 ? (
                <li className="px-1 py-6 text-sm text-mute">Nada en esta columna.</li>
              ) : (
                columna.map((ticket) => (
                  <li key={ticket.id}>
                    <Link href={`/tickets/${ticket.id}`} className="block rounded-[12px] border border-line bg-white p-3 hover:border-[#cfcaf8]">
                      <span className="block text-sm font-semibold leading-snug">{ticket.subject}</span>
                      <span className="mt-2 block text-xs text-mute">{ticket.fromName}</span>
                      <time dateTime={ticket.receivedAt} className="block text-xs text-mute">
                        {fechaLegible(ticket.receivedAt)}
                      </time>
                      <span className="mt-2 block text-xs text-[#4e40c9]">{nombreCorto(ticket.categoriaId)}</span>
                    </Link>
                  </li>
                ))
              )}
            </ul>
          </section>
        );
      })}
    </div>
  );
};
