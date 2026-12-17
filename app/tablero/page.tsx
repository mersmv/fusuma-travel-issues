import Link from "../../componentes/enlace.tsx";
import { redirect } from "next/navigation";
import { SelectorVista } from "../../componentes/selector-vista.tsx";
import { Kanban } from "../../componentes/kanban.tsx";
import { Marco } from "../../componentes/marco.tsx";
import { convieneRevisar, estados, nombreEstado, tonoEstado } from "../../lib/catalogo.ts";
import { fechaLegible } from "../../lib/fecha.ts";
import { consultarMesa, contar } from "../../lib/server/mesa.ts";
import { leerUsuario } from "../../lib/server/sesion.ts";

export default async function Tablero({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string; modo?: string; pagina?: string }>;
}) {
  const usuario = await leerUsuario();
  if (!usuario) redirect("/");
  if (usuario.rol === "administrador") redirect("/admin");

  const parametros = await searchParams;
  const estadoActivo = estados.find((estado) => estado.id === parametros.estado);
  const lista = parametros.modo === "lista" || !!estadoActivo;
  const solicitada = Math.min(2147483647, Math.max(1, Math.trunc(Number(parametros.pagina)) || 1));
  const { tickets: visibles, total, pagina, grupos } = await consultarMesa({
    vista: "todos", estado_filtro: estadoActivo?.id ?? "", pagina: lista ? solicitada : 0,
  });
  const ruta = (n: number) => `/tablero?modo=lista&pagina=${n}${estadoActivo ? "&estado=" + estadoActivo.id : ""}`;

  return (
    <Marco grupos={grupos} usuario={usuario} activo={estadoActivo?.id ?? "todos"}>
      <div className="px-4 py-7 lg:px-[3.2%]">
        <h1 className="flex items-center gap-3 text-[30px] font-bold tracking-[-1.2px]">
          {estadoActivo ? estadoActivo.nombre : "Tus tickets"}
          <span className="rounded-lg bg-[#efeff7] px-2 py-1 text-[15px] font-semibold text-[#686b86]">
            {total}
          </span>
        </h1>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <p className="text-sm text-mute">{usuario.equipo}</p>
          <SelectorVista lista={lista} tableroHref="/tablero" listaHref="/tablero?modo=lista" />
        </div>
        {contar(grupos) === 0 ? (
          <p className="mt-8 text-mute">
            Aún no tienes tickets asignados.
          </p>
        ) : lista ? (
          <ul className="mt-6 bg-white overflow-hidden rounded-[13px] border border-line">
            {visibles.length === 0 ? (
              <li className="px-5 py-10 text-mute">No hay tickets en esta vista.</li>
            ) : (
              visibles.map((ticket) => (
                  <li key={ticket.id} className="border-t border-line first:border-t-0">
                    <Link href={`/tickets/${ticket.id}`} className="block px-5 py-4 hover:bg-[#f4f3ff]">
                      <span className="flex items-center justify-between gap-3">
                        <span className="font-semibold">{ticket.subject}</span>
                        <span className={`rounded-md px-2 py-1 text-xs font-semibold ${tonoEstado[ticket.estado]}`}>
                          {nombreEstado(ticket.estado)}
                        </span>
                      </span>
                      {ticket.resumen && <span className="mt-1 block truncate text-sm" title={ticket.resumen}>{ticket.resumen}</span>}
                      <span className="mt-1 block text-sm text-mute">
                        {ticket.fromName} · {fechaLegible(ticket.receivedAt)}
                      </span>
                      {convieneRevisar(ticket.confianza, ticket.revisada) ? (
                        <span className="mt-2 block text-sm text-[#b15b1b]">Confianza baja. Administración puede revisarlo.</span>
                      ) : null}
                    </Link>
                  </li>
                ))
            )}
          </ul>
        ) : (
          <div className="mt-6">
            <Kanban tickets={visibles} />
          </div>
        )}
        {lista && total > 8 && (
          <nav aria-label="Páginas de tickets" className="mt-4 flex items-center justify-end gap-5 text-sm">
            {pagina > 1 && <Link className="text-brand" href={ruta(pagina - 1)}>Anterior</Link>}
            <span>Página {pagina} de {Math.ceil(total / 8)}</span>
            {pagina * 8 < total && <Link className="text-brand" href={ruta(pagina + 1)}>Siguiente</Link>}
          </nav>
        )}
      </div>
    </Marco>
  );
}
