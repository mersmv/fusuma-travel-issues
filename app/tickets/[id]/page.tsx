import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Marco } from "../../../componentes/marco.tsx";
import { VistaCategoria } from "../../../componentes/vista-categoria.tsx";
import {
  categorias,
  categoriaPorId,
  convieneRevisar,
  estados,
  iniciales,
  nombreEstado,
  tonoAvatar,
  tonoEstado,
  usuarioPorId,
} from "../../../lib/catalogo.ts";
import { confianzaLegible, fechaLegible } from "../../../lib/fecha.ts";
import { clasificarTicket, corregir, mover, salir } from "../../../lib/server/acciones.ts";
import { sucesosDe, ticketPorId } from "../../../lib/server/mesa.ts";
import { leerUsuario } from "../../../lib/server/sesion.ts";

export default async function Detalle({ params }: { params: Promise<{ id: string }> }) {
  const usuario = await leerUsuario();
  if (!usuario) redirect("/");

  const { id } = await params;
  const ticket = await ticketPorId(id);
  if (!ticket) notFound();

  const esAdmin = usuario.rol === "administrador";
  const esSuyo = ticket.responsableId === usuario.id;
  if (!esAdmin && !esSuyo) redirect("/tablero");

  const categoria = categoriaPorId(ticket.categoriaId ?? "");
  const sugerida = categoriaPorId(ticket.categoriaSugeridaId ?? "");
  const responsable = usuarioPorId(ticket.responsableId ?? "");
  const dudoso = convieneRevisar(ticket.confianza);
  const sucesos = await sucesosDe(ticket.id);
  const vuelta = esAdmin ? "/admin" : "/tablero";
  const activo = esAdmin ? (ticket.categoriaId === null ? "sin-clasificar" : "todos") : ticket.estado;

  return (
    <Marco usuario={usuario} activo={activo}>
      <header className="flex h-[68px] items-center justify-between border-b border-line px-4 text-[13px] text-[#676e87] lg:px-[3.2%]">
        <p className="pl-12 lg:pl-0">
          Nomadia Travel <span className="px-2">/</span>
          <Link href={vuelta} className="font-medium text-[#373951]">
            {esAdmin ? "Administración" : usuario.equipo}
          </Link>
        </p>
        <form action={salir}>
          <button className="min-h-11" type="submit">
            Cerrar sesión
          </button>
        </form>
      </header>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_535px]">
        <article className="px-4 py-7 lg:px-[4%]">
          <Link href={vuelta} className="text-sm text-mute">
            Volver a la lista
          </Link>
          <p className="mt-6 text-xs font-semibold tracking-[1px] text-mute uppercase">
            {ticket.externalId ?? "Alta manual"}
          </p>
          <h1 className="mt-2 text-[30px] leading-tight font-bold tracking-[-1px]">{ticket.subject}</h1>
          <p className="mt-3 text-sm text-[#4f536b]">
            {ticket.fromName} · {ticket.fromEmail}
          </p>
          <p className="mt-1 text-sm text-mute">{fechaLegible(ticket.receivedAt)}</p>
          <div className="mt-8 whitespace-pre-wrap leading-relaxed">{ticket.body}</div>
        </article>

        <aside className="border-t border-line px-6 py-7 lg:border-t-0 lg:border-l">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Clasificación</h2>
            {ticket.categoriaId ? (
              <span className={`rounded-md px-2 py-1 text-xs font-semibold ${tonoEstado[ticket.estado]}`}>
                {nombreEstado(ticket.estado)}
              </span>
            ) : (
              <span className="rounded-md bg-[#fff1dc] px-2 py-1 text-xs font-semibold text-[#b15b1b]">Sin clasificar</span>
            )}
          </div>

          {ticket.categoriaId === null ? (
            <p className="mt-4 text-sm text-[#b15b1b]">El correo está guardado y todavía no tiene categoría.</p>
          ) : (
            <div className="mt-4">
              <p className="text-sm font-semibold">{categoria?.nombre}</p>
              {responsable ? (
                <p className="mt-2 flex items-center gap-2 text-sm">
                  <span className={`grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold ${tonoAvatar[responsable.id]}`}>
                    {iniciales(responsable.nombre)}
                  </span>
                  {responsable.nombre}
                </p>
              ) : null}
            </div>
          )}

          {ticket.motivo || ticket.confianza !== null || sugerida ? (
            <div className="mt-5 rounded-[13px] bg-pale p-4">
              <p className="text-xs font-bold tracking-[0.8px] text-[#4e40c9] uppercase">Propuesta de la IA</p>
              {sugerida ? <p className="mt-2 text-sm font-semibold">{sugerida.nombre}</p> : null}
              {ticket.confianza !== null ? (
                <p className="mt-1 text-sm text-[#4f536b]">Confianza {confianzaLegible(ticket.confianza)}</p>
              ) : null}
              {dudoso ? (
                <p className="mt-2 text-sm text-[#b15b1b]">Conviene revisarlo. La ficha sigue siendo válida.</p>
              ) : null}
              {ticket.motivo ? <p className="mt-3 text-sm leading-relaxed">{ticket.motivo}</p> : null}
              {sugerida && sugerida.id !== ticket.categoriaId ? (
                <p className="mt-3 text-sm text-[#4f536b]">La categoría actual es una corrección. Esta propuesta se conserva.</p>
              ) : null}
            </div>
          ) : null}

          {ticket.errorClasificacion ? (
            <p className="mt-4 rounded-xl bg-[#fff5e7] px-4 py-3 text-sm text-[#864919]">{ticket.errorClasificacion}</p>
          ) : null}

          {esAdmin ? (
            <form action={clasificarTicket} className="mt-5">
              <input type="hidden" name="ticketId" value={ticket.id} />
              <button className="h-10 rounded-[9px] border border-brand px-4 text-sm font-semibold text-brand" type="submit">
                {ticket.categoriaId === null ? "Clasificar ahora" : "Volver a clasificar"}
              </button>
            </form>
          ) : null}

          <form action={mover} className="mt-8">
            <input type="hidden" name="ticketId" value={ticket.id} />
            <label className="block text-xs font-semibold text-[#656a81]" htmlFor="estado">
              Estado
              <select
                id="estado"
                name="estado"
                defaultValue={ticket.estado}
                className="mt-2 h-[41px] w-full rounded-lg border border-[#dddfea] bg-white px-3 text-sm font-normal"
              >
                {estados.map((estado) => (
                  <option key={estado.id} value={estado.id}>
                    {estado.nombre}
                  </option>
                ))}
              </select>
            </label>
            <button className="mt-4 h-10 rounded-[9px] bg-brand px-4 text-sm font-semibold text-white" type="submit">
              Guardar estado
            </button>
          </form>

          {esAdmin ? (
            <form action={corregir} className="mt-8">
              <input type="hidden" name="ticketId" value={ticket.id} />
              <VistaCategoria actual={ticket.categoriaId ?? categorias[0].id} />
              <button className="mt-4 h-10 rounded-[9px] border border-[#dfe1ea] px-4 text-sm font-semibold" type="submit">
                Guardar categoría
              </button>
            </form>
          ) : null}

          {sucesos.length > 0 ? (
            <section className="mt-8">
              <h2 className="text-sm font-bold">Historial</h2>
              <ul className="mt-3 divide-y divide-line">
                {sucesos.map((suceso) => (
                  <li key={suceso.id} className="py-3 text-sm">
                    <p>{suceso.detalle}</p>
                    <p className="mt-1 text-mute">
                      {usuarioPorId(suceso.actorId)?.nombre ?? "Mesa"} · {fechaLegible(suceso.at)}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </aside>
      </div>
    </Marco>
  );
}

