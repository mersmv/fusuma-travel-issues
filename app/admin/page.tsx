import Link from "next/link";
import { redirect } from "next/navigation";
import { SelectorVista } from "../../componentes/selector-vista.tsx";
import { Kanban } from "../../componentes/kanban.tsx";
import { Marco } from "../../componentes/marco.tsx";
import {
  categorias,
  convieneRevisar,
  estados,
  iniciales,
  nombreEstado,
  tonoAvatar,
  tonoEstado,
  usuarioPorId,
} from "../../lib/catalogo.ts";
import { Lote } from "../../componentes/lote.tsx";
import { alta, importar } from "../../lib/server/acciones.ts";
import { leerMesa, type Ticket } from "../../lib/server/mesa.ts";
import { leerUsuario } from "../../lib/server/sesion.ts";

const porPagina = 8;

const avisos: Record<string, string> = {
  importados: "Los correos nuevos ya están guardados. Aún no tienen clasificación.",
  "ya-importados": "Esos correos ya estaban importados. No se han duplicado.",
  "alta-incompleta": "Para dar de alta un ticket hacen falta remitente, asunto y cuerpo.",
};

const nombreCorto = (id: string | null) => {
  if (id === "reservas") return "Reservas";
  if (id === "facturacion") return "Facturación";
  if (id === "destino") return "En destino";
  if (id === "acceso") return "Soporte técnico";
  return "Sin clasificar";
};

const dia = (iso: string) =>
  new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short" }).format(new Date(iso));
const hora = (iso: string) =>
  new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

const coincideVista = (ticket: Ticket, vista: string) => {
  if (vista === "sin-clasificar") return ticket.categoriaId === null;
  if (vista === "dudosos") return convieneRevisar(ticket.confianza, ticket.revisada);
  return true;
};

const titulos: Record<string, string> = {
  todos: "Todos los tickets",
  "sin-clasificar": "Sin clasificar",
  dudosos: "Por revisar",
};

export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const usuario = await leerUsuario();
  if (!usuario) redirect("/");
  if (usuario.rol !== "administrador") redirect("/tablero");

  const parametros = await searchParams;
  const vista = ["sin-clasificar", "dudosos"].includes(parametros.vista ?? "") ? parametros.vista! : "todos";
  const sinClasificar = vista === "sin-clasificar";
  const responsable = sinClasificar ? "" : parametros.responsable ?? "";
  const categoria = sinClasificar ? "" : parametros.categoria ?? "";
  const estado = sinClasificar ? "" : estados.find(item => item.id === parametros.estado)?.id ?? "";
  const consulta = (parametros.q ?? "").trim().toLowerCase();
  const orden = parametros.orden === "asc" || (!parametros.orden && sinClasificar) ? "asc" : "desc";
  const soloLista = vista === "sin-clasificar" || responsable === "ninguno";
  const modo = soloLista || parametros.modo === "lista" ? "lista" : "tablero";
  const mesa = await leerMesa();
  const base = mesa.tickets.filter((ticket) => {
    if (!coincideVista(ticket, vista)) return false;
    if (responsable === "ninguno" && ticket.responsableId) return false;
    if (responsable && responsable !== "ninguno" && ticket.responsableId !== responsable) return false;
    if (categoria && ticket.categoriaId !== categoria) return false;
    if (estado && (ticket.estado !== estado || ticket.categoriaId === null)) return false;
    if (!consulta) return true;
    const texto = `${ticket.subject} ${ticket.fromName} ${ticket.fromEmail} ${ticket.body} ${ticket.externalId ?? ""}`.toLowerCase();
    return texto.includes(consulta);
  });
  const ordenados = [...base].sort((a, b) =>
    orden === "asc" ? a.receivedAt.localeCompare(b.receivedAt) : b.receivedAt.localeCompare(a.receivedAt),
  );
  const pendientes = ordenados.filter(ticket => !ticket.categoriaId).length;
  const paginas = Math.max(1, Math.ceil(ordenados.length / porPagina));
  const pagina = Math.min(Math.max(1, Math.trunc(Number(parametros.pagina ?? "1")) || 1), paginas);
  const visibles = modo === "lista" ? ordenados.slice((pagina - 1) * porPagina, pagina * porPagina) : ordenados;
  const aviso = parametros.aviso ? avisos[parametros.aviso] : undefined;
  const clasificados = mesa.tickets.filter((ticket) => ticket.categoriaId);

  const href = (cambios: Record<string, string | undefined>) => {
    const actual: Record<string, string | undefined> = {
      vista: vista === "todos" ? undefined : vista,
      responsable: responsable || undefined,
      categoria: categoria || undefined,
      estado: estado || undefined,
      q: consulta || undefined,
      orden,
      modo: modo === "tablero" ? undefined : modo,
      ...cambios,
    };
    const siguiente = new URLSearchParams();
    for (const [clave, valor] of Object.entries(actual)) {
      if (valor) siguiente.set(clave, valor);
    }
    const texto = siguiente.toString();
    return texto ? `/admin?${texto}` : "/admin";
  };

  return (
    <Marco usuario={usuario} activo={vista} responsable={responsable} categoria={categoria}>
      <div className="px-4 py-7 lg:px-[3.2%]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <h1 className="flex items-center gap-3 text-[30px] font-bold tracking-[-1.2px]">
            {titulos[vista]}
            <span className="rounded-lg bg-[#efeff7] px-2 py-1 text-[15px] font-semibold text-[#686b86]">
              {ordenados.length}
            </span>
          </h1>
          <div className="flex flex-wrap items-start gap-2">
            {sinClasificar && <Lote tickets={visibles.slice(0, 5).map(t => ({id: t.id, nombre: t.externalId ?? t.subject}))} />}
            <form action={importar}>
              <button className="h-10 rounded-[9px] border border-[#dfe1ea] bg-white px-4 text-sm" type="submit">
                Importar
              </button>
            </form>
            <Link
              href={href({ alta: "1" })}
              className={`inline-flex h-10 items-center rounded-[9px] px-4 text-sm font-semibold ${sinClasificar ? "border border-line bg-white" : "bg-brand text-white"}`}
            >
              + Nuevo ticket
            </Link>
          </div>
        </div>

        {aviso ? (
          <p className="mt-5 rounded-xl bg-[#fff5e7] px-4 py-3 text-sm text-[#864919]">{aviso}</p>
        ) : null}

        {!sinClasificar && <div className="resumen-estados mt-5 grid grid-cols-2 gap-2 xl:grid-cols-4">
          {estados.map((item) => {
            const cuenta = clasificados.filter((ticket) => ticket.estado === item.id).length;
            const activo = estado === item.id;
            return (
              <Link
                key={item.id}
                href={href({ estado: activo ? undefined : item.id })}
                aria-current={activo ? "page" : undefined}
                data-estado={item.id} className="indicador"
              >
                <span className="text-sm font-semibold">{item.nombre}</span>
                <span className="text-sm font-semibold tabular-nums">{cuenta}</span>
              </Link>
            );
          })}
        </div>}

        <form className="filtros mt-5 flex flex-wrap items-center gap-2" method="get">
          {vista !== "todos" ? <input type="hidden" name="vista" value={vista} /> : null}
          {responsable ? <input type="hidden" name="responsable" value={responsable} /> : null}
          {estado ? <input type="hidden" name="estado" value={estado} /> : null}
          {modo === "lista" ? <input type="hidden" name="modo" value={modo} /> : null}
          <label className="flex h-10 min-w-[220px] flex-1 items-center rounded-[9px] border border-[#dfe1ea] px-3 text-sm text-[#82879c]">
            <span className="sr-only">Buscar</span>
            <input
              name="q"
              defaultValue={parametros.q ?? ""}
              placeholder="Buscar por asunto, remitente o identificador"
              className="w-full bg-transparent text-[#282942] outline-none"
            />
          </label>
          <input type="hidden" name="orden" value={orden} />
          {!sinClasificar && <select name="categoria" defaultValue={categoria} className="h-10 rounded-[9px] border border-[#dfe1ea] bg-white px-3 text-sm">
            <option value="">Categoría</option>
            {categorias.map((item) => (
              <option key={item.id} value={item.id}>
                {nombreCorto(item.id)}
              </option>
            ))}
          </select>}
          <button className="h-10 rounded-[9px] border border-[#dfe1ea] px-3 text-sm" type="submit">
            {sinClasificar ? "Buscar" : "Filtrar"}
          </button>
          <Link href={sinClasificar ? "/admin?vista=sin-clasificar" : "/admin"} className="px-2 text-sm text-mute">
            Limpiar
          </Link>
          {!soloLista && <SelectorVista lista={modo === "lista"} tableroHref={href({ modo: undefined })} listaHref={href({ modo: "lista" })} />}
        </form>

        {modo === "tablero" && pendientes > 0 && (
          <Link className="pendientes" href={href({ vista: "sin-clasificar", modo: undefined })}>
            <strong>{pendientes} sin clasificar</strong>
            <span>Ver pendientes</span>
          </Link>
        )}

        {ordenados.length === 0 ? (
          <div className="mt-8 rounded-[13px] border border-line py-12 text-center">
            <p>{vista === "dudosos" && !consulta && !categoria && !responsable && !estado ? "No quedan tickets por revisar." : sinClasificar && !consulta ? "Todos los tickets están clasificados." : "No hay tickets con estos filtros."}</p>
            {(!sinClasificar || consulta) && <Link href={sinClasificar ? "/admin?vista=sin-clasificar" : "/admin"} className="mt-4 inline-flex h-10 items-center rounded-[9px] bg-brand px-4 text-sm text-white">
              Limpiar filtros
            </Link>}
          </div>
        ) : modo === "tablero" ? (
          <div className="mt-4">
            <Kanban tickets={ordenados} />
          </div>
        ) : (
          <div className="mt-4 overflow-hidden rounded-[13px] border border-line bg-white">
            <div className={sinClasificar ? "hidden h-11 items-center justify-between bg-[#f8f9fc] px-5 text-xs font-medium text-mute md:flex" : "hidden h-11 grid-cols-[minmax(0,2.2fr)_1fr_1fr_1fr_auto] items-center gap-3 bg-[#f8f9fc] px-5 text-xs font-medium text-[#71778e] md:grid"}>
              <span>Asunto y remitente</span>
              {!sinClasificar && <>
              <span>Categoría</span>
              <span>Responsable</span>
              <span>Estado</span>
              </>}
              <Link href={href({ orden: orden === "asc" ? "desc" : "asc" })}>Fecha {orden === "asc" ? "↑" : "↓"}</Link>
            </div>
            <ul>
              {visibles.map((ticket) => {
                const dueno = usuarioPorId(ticket.responsableId ?? "");
                return (
                  <li key={ticket.id} className="border-t border-line">
                    <Link
                      href={`/tickets/${ticket.id}`}
                      className={sinClasificar ? "flex items-center justify-between gap-3 px-5 py-4 hover:bg-pale" : "grid gap-2 px-4 py-4 hover:bg-[#f4f3ff] md:h-[71px] md:grid-cols-[minmax(0,2.2fr)_1fr_1fr_1fr_auto] md:items-center md:px-5"}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{ticket.subject}</span>
                        <span className="mt-1 block truncate text-xs text-[#757b93]">
                          {ticket.externalId ?? "Alta manual"} · {ticket.fromName}
                        </span>
                      </span>
                      {sinClasificar ? (ticket.errorClasificacion && <span className="text-xs text-amber-900">{ticket.errorClasificacion}</span>) : <>
                      <span className={`text-[12.5px] ${ticket.categoriaId ? "text-ink" : "text-[#b15b1b]"}`}>
                        {nombreCorto(ticket.categoriaId)}
                      </span>
                      <span className="flex items-center gap-2 text-[12.5px]">
                        {dueno ? (
                          <span className={`grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold ${tonoAvatar[dueno.id]}`}>
                            {iniciales(dueno.nombre)}
                          </span>
                        ) : null}
                        {dueno?.nombre ?? "Sin asignar"}
                      </span>
                      <span className={`w-fit rounded-md px-2 py-1 text-xs font-semibold ${ticket.categoriaId ? tonoEstado[ticket.estado] : "bg-[#fff1dc] text-[#b15b1b]"}`}>
                        {ticket.categoriaId ? nombreEstado(ticket.estado) : "Sin clasificar"}
                      </span>
                      </>}
                      <span className="shrink-0 text-right text-xs text-mute">
                        {dia(ticket.receivedAt)}
                        <br />
                        {hora(ticket.receivedAt)}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-xs text-mute">
              <span>
                {(pagina - 1) * porPagina + 1}–{Math.min(pagina * porPagina, ordenados.length)} de {ordenados.length}
              </span>
              <span className="flex gap-1">
                {Array.from({ length: paginas }, (_, indice) => indice + 1).map((numero) => (
                  <Link
                    key={numero}
                    href={href({ pagina: numero === 1 ? undefined : String(numero) })}
                    aria-current={numero === pagina ? "page" : undefined}
                    className={numero === pagina ? "grid h-8 w-8 place-items-center rounded-md bg-pale text-brand" : "grid h-8 w-8 place-items-center rounded-md"}
                  >
                    {numero}
                  </Link>
                ))}
              </span>
            </div>
          </div>
        )}


      </div>

      {parametros.alta ? (
        <div className="fixed inset-0 z-30 flex justify-end bg-[#15163655]">
          <form action={alta} className="h-full w-full max-w-[510px] overflow-auto bg-white p-7">
            <div className="flex items-start justify-between">
              <h2 className="text-[21px] font-bold tracking-[-0.6px]">Nuevo ticket</h2>
              <Link href={href({ alta: undefined })} className="grid h-11 w-11 place-items-center text-xl" aria-label="Cerrar">
                ×
              </Link>
            </div>
            <p className="mt-2 text-sm text-mute">Se guarda el correo y después lo clasifica el mismo modelo.</p>
            <label className="mt-5 block text-xs font-semibold text-[#656a81]">
              Nombre
              <input name="fromName" required className="mt-2 h-10 w-full rounded-lg border border-[#dddfea] px-3 text-sm font-normal" />
            </label>
            <label className="mt-4 block text-xs font-semibold text-[#656a81]">
              Email
              <input name="fromEmail" type="email" required className="mt-2 h-10 w-full rounded-lg border border-[#dddfea] px-3 text-sm font-normal" />
            </label>
            <label className="mt-4 block text-xs font-semibold text-[#656a81]">
              Asunto
              <input name="subject" required className="mt-2 h-10 w-full rounded-lg border border-[#dddfea] px-3 text-sm font-normal" />
            </label>
            <label className="mt-4 block text-xs font-semibold text-[#656a81]">
              Cuerpo
              <textarea name="body" required rows={6} className="mt-2 w-full rounded-lg border border-[#dddfea] p-3 text-sm font-normal" />
            </label>
            <button className="mt-6 h-[42px] rounded-[9px] bg-brand px-4 text-sm font-semibold text-white" type="submit">
              Crear y clasificar
            </button>
          </form>
        </div>
      ) : null}
    </Marco>
  );
}
