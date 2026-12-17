import Link from "../../../componentes/enlace.tsx";
import { notFound, redirect } from "next/navigation";
import { Marco } from "../../../componentes/marco.tsx";
import { VistaCategoria } from "../../../componentes/vista-categoria.tsx";
import {
  categoriaPorId,
  convieneRevisar,
  estados,
  iniciales,
  nombreEstado,
  tonoAvatar,
  tonoEstado,
} from "../../../lib/catalogo.ts";
import { confianzaLegible, fechaLegible } from "../../../lib/fecha.ts";
import { ConsultaIA } from "../../../componentes/consulta-ia.tsx";
import { mover } from "../../../lib/server/acciones.ts";
import { contadores, sucesosDe, ticketPorId } from "../../../lib/server/mesa.ts";
import { leerEquipos } from "../../../lib/server/equipos.ts";
import { leerUsuario } from "../../../lib/server/sesion.ts";

export default async function Detalle({ params, searchParams }: { searchParams: Promise<{ pendiente?: string; conflicto?: string }>; params: Promise<{ id: string }> }) {
  const usuario = await leerUsuario();
  if (!usuario) redirect("/");

  const { id } = await params;
  const esAdmin = usuario.rol === "administrador";
  const [ticket, grupos, equipos] = await Promise.all([
    ticketPorId(id), contadores(), esAdmin ? leerEquipos().then(datos => datos.equipos) : [],
  ]);
  if (!ticket) notFound();

  const esSuyo = ticket.responsableUuid === usuario.uuid;
  if (!esAdmin && !esSuyo) redirect("/tablero");

  const categoria = categoriaPorId(ticket.categoriaId ?? "");
  const sugerida = categoriaPorId(ticket.categoriaSugeridaId ?? "");
  const responsable = ticket.responsable;
  const sucesos = await sucesosDe(ticket.id);
  const dudoso = convieneRevisar(ticket.confianza, ticket.revisada);
  const vuelta = esAdmin ? (dudoso ? "/admin?vista=dudosos" : "/admin") : "/tablero";
  const activo = esAdmin && dudoso ? "dudosos" : esAdmin ? (ticket.categoriaId === null ? "sin-clasificar" : "todos") : ticket.estado;

  return (
    <Marco grupos={grupos} usuario={usuario} activo={activo}>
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
          {ticket.resumen && (
            <section className="mt-6 rounded-xl bg-white p-4">
              <h2 className="text-sm font-semibold text-brand">Resumen de IA</h2>
              <p className="mt-1 leading-relaxed">{ticket.resumen}</p>
            </section>
          )}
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
                  <span className={`grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold ${tonoAvatar[responsable.codigo]}`}>
                    {iniciales(responsable.nombre)}
                  </span>
                  {responsable.nombre}
                </p>
              ) : null}
            </div>
          )}

          {ticket.revisada && (
            <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">
              {sugerida && sugerida.id !== ticket.categoriaId ? "Categoría corregida." : "Categoría confirmada."}
              {" "}Asignado a {responsable?.nombre}.
              {esAdmin && <Link className="ml-2 underline" href="/admin?vista=dudosos">Volver a Por revisar</Link>}
            </p>
          )}

          {ticket.motivo || ticket.confianza !== null || sugerida ? (
            <div className="mt-5 rounded-[13px] bg-pale p-4">
              <p className="text-xs font-bold tracking-[0.8px] text-[#4e40c9] uppercase">Propuesta de la IA</p>
              {sugerida ? <p className="mt-2 text-sm font-semibold">{sugerida.nombre}</p> : null}
              {ticket.confianza !== null ? (
                <p className="mt-1 text-sm text-[#4f536b]">Confianza {confianzaLegible(ticket.confianza)}</p>
              ) : null}
              {dudoso ? (
                <p className="mt-2 text-sm text-[#b15b1b]">Pendiente de revisión.</p>
              ) : null}
              {ticket.motivo ? <p className="mt-3 text-sm leading-relaxed">{ticket.motivo}</p> : null}
              {sugerida && sugerida.id !== ticket.categoriaId ? (
                <p className="mt-3 text-sm text-[#4f536b]">La categoría actual es una corrección. Esta propuesta se conserva.</p>
              ) : null}
            </div>
          ) : null}

          {esAdmin && !ticket.categoriaId && !ticket.errorClasificacion && (await searchParams).pendiente && (
            <p role="status" className="mt-3 text-sm">Alta guardada. La IA no está disponible ahora. Reintenta en unos minutos.</p>
          )}
          {ticket.errorClasificacion ? (
            <p className="mt-4 rounded-xl bg-[#fff5e7] px-4 py-3 text-sm text-[#864919]">{ticket.errorClasificacion}</p>
          ) : null}

          {esAdmin && <ConsultaIA key={ticket.version} id={ticket.id} version={ticket.version}
            asignado={!!ticket.categoriaId} />}

          <form key={ticket.version} action={mover} className="mt-8">
            <input type="hidden" name="version" value={ticket.version} />
            {(await searchParams).conflicto && (
              <p role="alert" className="mb-3 text-sm text-amber-900">El ticket ha cambiado. Revisa el estado actual antes de volver a guardar.</p>
            )}
            <input type="hidden" name="ticketId" value={ticket.id} />
            <label className="block text-xs font-semibold text-[#656a81]" htmlFor="estado">
              Estado
              <select
                key={ticket.estado}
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
            <VistaCategoria key={ticket.id + ticket.version} version={ticket.version}
              equipos={equipos} id={ticket.id} actual={ticket.categoriaId} revisada={ticket.revisada} />
          ) : null}

          {sucesos.length > 0 ? (
            <section className="mt-8">
              <h2 className="text-sm font-bold">Historial</h2>
              <ul className="mt-3 divide-y divide-line">
                {sucesos.map((suceso) => (
                  <li key={suceso.id} className="py-3 text-sm">
                    <p>{suceso.detalle}</p>
                    <p className="mt-1 text-mute">
                      {suceso.actorId === usuario.uuid ? usuario.nombre : "Equipo de soporte"} · {fechaLegible(suceso.at)}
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
