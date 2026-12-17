import Link from "next/link";
import { redirect } from "next/navigation";
import { Kanban } from "../../componentes/kanban.tsx";
import { Marco } from "../../componentes/marco.tsx";
import { convieneRevisar, estados, nombreEstado, tonoEstado } from "../../lib/catalogo.ts";
import { fechaLegible } from "../../lib/fecha.ts";
import { salir } from "../../lib/server/acciones.ts";
import { leerMesa } from "../../lib/server/mesa.ts";
import { leerUsuario } from "../../lib/server/sesion.ts";

export default async function Tablero({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string }>;
}) {
  const usuario = await leerUsuario();
  if (!usuario) redirect("/");
  if (usuario.rol === "administrador") redirect("/admin");

  const parametros = await searchParams;
  const estadoActivo = estados.find((estado) => estado.id === parametros.estado);
  const propios = (await leerMesa()).tickets.filter((ticket) => ticket.responsableId === usuario.id && ticket.categoriaId);

  return (
    <Marco usuario={usuario} activo={estadoActivo?.id ?? "todos"}>
      <header className="flex h-[68px] items-center justify-between border-b border-line px-4 text-[13px] text-[#676e87] lg:px-[3.2%]">
        <p className="pl-12 lg:pl-0">
          Nomadia Travel <span className="px-2">/</span>
          <span className="font-medium text-[#373951]">{usuario.equipo}</span>
        </p>
        <form action={salir}>
          <button className="min-h-11" type="submit">
            Cerrar sesión
          </button>
        </form>
      </header>
      <div className="px-4 py-7 lg:px-[3.2%]">
        <h1 className="flex items-center gap-3 text-[30px] font-bold tracking-[-1.2px]">
          {estadoActivo ? estadoActivo.nombre : "Tus tickets"}
          <span className="rounded-lg bg-[#efeff7] px-2 py-1 text-[15px] font-semibold text-[#686b86]">
            {estadoActivo ? propios.filter((ticket) => ticket.estado === estadoActivo.id).length : propios.length}
          </span>
        </h1>
        <p className="mt-2 text-sm text-mute">Solo ves los tickets de {usuario.nombre}.</p>
        {propios.length === 0 ? (
          <p className="mt-8 text-mute">
            Todavía no hay tickets en tu nombre. Cuando administración clasifique un correo de tu categoría, aparecerá en Nuevo.
          </p>
        ) : estadoActivo ? (
          <ul className="mt-6 overflow-hidden rounded-[13px] border border-line">
            {propios.filter((ticket) => ticket.estado === estadoActivo.id).length === 0 ? (
              <li className="px-5 py-10 text-mute">Nada en {nombreEstado(estadoActivo.id)}.</li>
            ) : (
              propios
                .filter((ticket) => ticket.estado === estadoActivo.id)
                .map((ticket) => (
                  <li key={ticket.id} className="border-t border-line first:border-t-0">
                    <Link href={`/tickets/${ticket.id}`} className="block px-5 py-4 hover:bg-[#f4f3ff]">
                      <span className="flex items-center justify-between gap-3">
                        <span className="font-semibold">{ticket.subject}</span>
                        <span className={`rounded-md px-2 py-1 text-xs font-semibold ${tonoEstado[ticket.estado]}`}>
                          {nombreEstado(ticket.estado)}
                        </span>
                      </span>
                      <span className="mt-1 block text-sm text-mute">
                        {ticket.fromName} · {fechaLegible(ticket.receivedAt)}
                      </span>
                      {convieneRevisar(ticket.confianza) ? (
                        <span className="mt-2 block text-sm text-[#b15b1b]">Confianza baja. Administración puede revisarlo.</span>
                      ) : null}
                    </Link>
                  </li>
                ))
            )}
          </ul>
        ) : (
          <div className="mt-6">
            <Kanban tickets={propios} />
          </div>
        )}
      </div>
    </Marco>
  );
}

