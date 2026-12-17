import Link from "next/link";
import { redirect } from "next/navigation";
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
  type Estado,
} from "../../lib/catalogo.ts";
import { alta, clasificarCinco, importar, salir } from "../../lib/server/acciones.ts";
import { leerMesa, type Ticket } from "../../lib/server/mesa.ts";
import { leerUsuario } from "../../lib/server/sesion.ts";

const porPagina = 8;

const avisos: Record<string, string> = {
  importados: "Los correos nuevos ya están guardados. Aún no tienen clasificación.",
  "ya-importados": "Esos correos ya estaban importados. No se han duplicado.",
  lote: "Se han clasificado hasta cinco tickets pendientes.",
  "nada-pendiente": "No queda ningún ticket sin clasificar.",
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
  if (vista === "dudosos") return convieneRevisar(ticket.confianza);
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
  const responsable = parametros.responsable ?? "";
  const categoria = parametros.categoria ?? "";
  const estado = estados.some((item) => item.id === parametros.estado) ? (parametros.estado as Estado) : "";
  const consulta = (parametros.q ?? "").trim().toLowerCase();
  const orden = parametros.orden === "asc" ? "asc" : "desc";
  const modo = parametros.modo === "tablero" ? "tablero" : "lista";
  const mesa = (await leerMesa());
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
  const paginas = Math.max(1, Math.ceil(ordenados.length / porPagina));
  const pagina = Math.min(Math.max(1, Number(parametros.pagina ?? "1") || 1), paginas);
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
      orden: orden === "desc" ? undefined : orden,
      modo: modo === "lista" ? undefined : modo,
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
      <header className="flex h-[68px] items-center justify-between border-b border-line px-4 text-[13px] text-[#676e87] lg:px-[3.2%]">
        <p className="pl-12 lg:pl-0">
          Nomadia Travel <span className="px-2">/</span>
          <span className="font-medium text-[#373951]">Administración</span>
        </p>
        <form action={salir}>
          <button className="min-h-11" type="submit">
            Cerrar sesión
          </button>
        </form>
      </header>
      <div className="px-4 py-7 lg:px-[3.2%]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="flex items-center gap-3 text-[30px] font-bold tracking-[-1.2px]">
            {titulos[vista]}
            <span className="rounded-lg bg-[#efeff7] px-2 py-1 text-[15px] font-semibold text-[#686b86]">
              {ordenados.length}
            </span>
          </h1>
          <div className="flex gap-2">
            <form action={importar}>
              <button className="h-[41px] rounded-[9px] border border-[#dfe1ea] bg-white px-4 text-sm" type="submit">
                Importar
              </button>
            </form>
            <Link
              href={href({ alta: "1" })}
              className="inline-flex h-[41px] items-center rounded-[9px] bg-brand px-4 text-sm font-semibold text-white"
            >
              + Nuevo ticket
            </Link>
          </div>
        </div>

        {aviso ? (
          <p className="mt-5 rounded-xl bg-[#fff5e7] px-4 py-3 text-sm text-[#864919]">{aviso}</p>
        ) : null}

        <div className="mt-6 grid overflow-hidden rounded-[15px] border border-line sm:grid-cols-2 xl:grid-cols-4">
          {estados.map((item) => {
            const cuenta = clasificados.filter((ticket) => ticket.estado === item.id).length;
            const activo = estado === item.id;
            return (
              <Link
                key={item.id}
                href={href({ estado: activo ? undefined : item.id })}
                aria-current={activo ? "page" : undefined}
                className={activo ? "bg-[#f6f5ff] px-5 py-5 shadow-[inset_0_-3px_#5749dc]" : "px-5 py-5"}
              >
                <span className="block text-[12.5px] text-[#646983]">{item.nombre}</span>
                <span className="mt-1 block text-[25px] font-semibold tracking-[-0.8px]">{cuenta}</span>
              </Link>
            );
          })}
        </div>

        <form className="mt-5 flex flex-wrap items-center gap-2" method="get">
          {vista !== "todos" ? <input type="hidden" name="vista" value={vista} /> : null}
          {responsable ? <input type="hidden" name="responsable" value={responsable} /> : null}
          {estado ? <input type="hidden" name="estado" value={estado} /> : null}
          {modo !== "lista" ? <input type="hidden" name="modo" value={modo} /> : null}
          <label className="flex h-[38px] min-w-[220px] flex-1 items-center rounded-[9px] border border-[#dfe1ea] px-3 text-sm text-[#82879c]">
            <span className="sr-only">Buscar</span>
            <input
              name="q"
              defaultValue={parametros.q ?? ""}
              placeholder="Buscar por asunto, remitente o identificador"
              className="w-full bg-transparent text-[#282942] outline-none"
            />
          </label>
          <select name="categoria" defaultValue={categoria} className="h-[38px] rounded-[9px] border border-[#dfe1ea] bg-white px-3 text-sm">
            <option value="">Categoría</option>
            {categorias.map((item) => (
              <option key={item.id} value={item.id}>
                {nombreCorto(item.id)}
              </option>
            ))}
          </select>
          <button className="h-[38px] rounded-[9px] border border-[#dfe1ea] px-3 text-sm" type="submit">
            Filtrar
          </button>
          <Link href="/admin" className="px-2 text-sm text-mute">
            Limpiar
          </Link>
          <span className="ml-auto flex rounded-[9px] bg-[#f3f4f9] p-1">
            <Link
              href={href({ modo: undefined })}
              aria-current={modo === "lista" ? "page" : undefined}
              className={modo === "lista" ? "rounded-md bg-white px-3 py-1 text-sm text-brand shadow-sm" : "px-3 py-1 text-sm text-[#797e97]"}
            >
              Lista
            </Link>
            <Link
              href={href({ modo: "tablero" })}
              aria-current={modo === "tablero" ? "page" : undefined}
              className={modo === "tablero" ? "rounded-md bg-white px-3 py-1 text-sm text-brand shadow-sm" : "px-3 py-1 text-sm text-[#797e97]"}
            >
              Tablero
            </Link>
          </span>
        </form>

        {modo === "tablero" ? (
          <p className="mt-3 text-sm text-mute">
            El tablero enseña solo los tickets ya clasificados. Los que no tienen categoría siguen en Sin clasificar.
          </p>
        ) : null}

        {ordenados.length === 0 ? (
          <div className="mt-8 rounded-[13px] border border-line py-12 text-center">
            <p>No hay tickets con estos filtros.</p>
            <Link href="/admin" className="mt-4 inline-flex h-10 items-center rounded-[9px] bg-brand px-4 text-sm text-white">
              Limpiar filtros
            </Link>
          </div>
        ) : modo === "tablero" ? (
          <div className="mt-5">
            <Kanban tickets={ordenados} />
          </div>
        ) : (
          <div className="mt-4 overflow-hidden rounded-[13px] border border-line">
            <div className="hidden h-11 grid-cols-[minmax(0,2.2fr)_1fr_1fr_1fr_auto] items-center gap-3 bg-[#f8f9fc] px-5 text-xs font-medium text-[#71778e] md:grid">
              <span>Asunto y remitente</span>
              <span>Categoría</span>
              <span>Responsable</span>
              <span>Estado</span>
              <Link href={href({ orden: orden === "asc" ? undefined : "asc" })}>Fecha</Link>
            </div>
            <ul>
              {visibles.map((ticket) => {
                const dueno = usuarioPorId(ticket.responsableId ?? "");
                return (
                  <li key={ticket.id} className="border-t border-line">
                    <Link
                      href={`/tickets/${ticket.id}`}
                      className="grid gap-2 px-4 py-4 hover:bg-[#f4f3ff] md:h-[71px] md:grid-cols-[minmax(0,2.2fr)_1fr_1fr_1fr_auto] md:items-center md:px-5"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">{ticket.subject}</span>
                        <span className="mt-1 block truncate text-xs text-[#757b93]">
                          {ticket.externalId ?? "Alta manual"} · {ticket.fromName}
                        </span>
                      </span>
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
                      <span className="text-right text-xs text-[#72788e]">
                        {dia(ticket.receivedAt)}
                        <br />
                        {hora(ticket.receivedAt)}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="flex items-center justify-between border-t border-line px-4 py-3 text-xs text-mute">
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

        {vista === "sin-clasificar" && ordenados.length > 0 ? (
          <form action={clasificarCinco} className="mt-4">
            <button className="h-10 rounded-[9px] bg-brand px-4 text-sm font-semibold text-white" type="submit">
              Clasificar cinco pendientes
            </button>
          </form>
        ) : null}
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
              <input name="fromName" required className="mt-2 h-[41px] w-full rounded-lg border border-[#dddfea] px-3 text-sm font-normal" />
            </label>
            <label className="mt-4 block text-xs font-semibold text-[#656a81]">
              Email
              <input name="fromEmail" type="email" required className="mt-2 h-[41px] w-full rounded-lg border border-[#dddfea] px-3 text-sm font-normal" />
            </label>
            <label className="mt-4 block text-xs font-semibold text-[#656a81]">
              Asunto
              <input name="subject" required className="mt-2 h-[41px] w-full rounded-lg border border-[#dddfea] px-3 text-sm font-normal" />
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

