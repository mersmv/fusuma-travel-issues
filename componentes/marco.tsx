import { salir } from "../lib/server/acciones.ts";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  convieneRevisar,
  estados,
  usuarios,
  iniciales,
  tonoAvatar,
  type Usuario,
} from "../lib/catalogo.ts";
import { leerMesa, type Ticket } from "../lib/server/mesa.ts";

const cuentaEstado = (tickets: Ticket[], estado: string) =>
  tickets.filter((ticket) => ticket.categoriaId !== null && ticket.estado === estado).length;

const Avatar = ({ id, nombre }: { id: string; nombre: string }) => (
  <span
    className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-bold ${tonoAvatar[id] ?? "bg-pale text-brand"}`}
  >
    {iniciales(nombre)}
  </span>
);

export const Marco = async ({
  usuario,
  activo,
  responsable = "",
  categoria = "",
  children,
}: {
  usuario: Usuario;
  activo?: string;
  responsable?: string;
  categoria?: string;
  children: ReactNode;
}) => {
  const esAdmin = usuario.rol === "administrador";
  const { tickets } = await leerMesa();
  const consulta = (vista: string) => {
    const parametros = new URLSearchParams();
    if (vista && vista !== "todos") parametros.set("vista", vista);
    if (responsable) parametros.set("responsable", responsable);
    if (categoria) parametros.set("categoria", categoria);
    const texto = parametros.toString();
    return texto ? `/admin?${texto}` : "/admin";
  };
  const entradas = esAdmin
    ? [
        { id: "todos", nombre: "Todos los tickets", href: consulta("todos"), cuenta: tickets.length },
        {
          id: "sin-clasificar",
          nombre: "Sin clasificar",
          href: consulta("sin-clasificar"),
          cuenta: tickets.filter((ticket) => ticket.categoriaId === null).length,
        },
        {
          id: "dudosos",
          nombre: "Por revisar",
          href: consulta("dudosos"),
          cuenta: tickets.filter((ticket) => convieneRevisar(ticket.confianza)).length,
        },
      ]
    : [
        {
          id: "todos",
          nombre: "Tus tickets",
          href: "/tablero",
          cuenta: tickets.length,
        },
        ...estados.map((estado) => ({
          id: estado.id,
          nombre: estado.nombre,
          href: `/tablero?estado=${estado.id}`,
          cuenta: cuentaEstado(tickets, estado.id),
        })),
      ];
  const responsables = usuarios.filter(persona => persona.rol === "responsable");

  return (
    <div className="min-h-screen bg-white text-ink">
      <input id="menu-nomadia" type="checkbox" className="peer hidden" />
      <label
        htmlFor="menu-nomadia"
        className="fixed top-3 left-3 z-20 grid h-11 w-11 cursor-pointer place-items-center rounded-[9px] border border-line bg-white text-sm lg:hidden"
      >
        Menú
      </label>
      <aside className="fixed inset-y-0 left-0 z-10 hidden w-[238px] flex-col overflow-y-auto border-r border-[#e6e5f4] bg-rail peer-checked:flex lg:flex">
        <Link href={esAdmin ? "/admin" : "/tablero"} className="flex items-center gap-2 px-6 pt-7 pb-6 text-[25px] font-extrabold tracking-[-1.2px]">
          <img src="/marca/nomadia.svg" alt="" className="h-8 w-8" />
          <span>Nomadia<span className="text-brand">.</span></span>
        </Link>
        <div className="px-4">
          <p className="px-3 pb-2 text-[10.5px] font-bold tracking-[1.3px] text-[#7a7f9b] uppercase">
            {esAdmin ? "Mesa de soporte" : usuario.equipo}
          </p>
          <nav className="grid" aria-label="Vistas">
            {entradas.map((entrada) => {
              const seleccionada = entrada.id === (activo ?? "todos");
              return (
                <Link
                  key={entrada.id}
                  href={entrada.href}
                  aria-current={seleccionada ? "page" : undefined}
                  className={
                    seleccionada
                      ? "flex h-[42px] items-center rounded-[9px] bg-[#e5e3fc] px-3 text-[13.5px] font-semibold text-[#4e40c9]"
                      : "flex h-[42px] items-center rounded-[9px] px-3 text-[13.5px] text-[#4f536b] hover:bg-[#ebebf9]"
                  }
                >
                  <span className="min-w-0 flex-1 truncate">{entrada.nombre}</span>
                  <span className={seleccionada ? "rounded-md bg-white px-1.5 text-xs" : "text-xs text-[#777b97]"}>
                    {entrada.cuenta}
                  </span>
                </Link>
              );
            })}
          </nav>
          {esAdmin ? (
            <>
              <p className="mt-5 px-3 pb-2 text-[10.5px] font-bold tracking-[1.3px] text-[#7a7f9b] uppercase">
                Responsables
              </p>
              <nav className="grid" aria-label="Responsables">
                {responsables.map((persona) => {
                  const seleccionada = responsable === persona.id;
                  const cuenta = tickets.filter((ticket) => ticket.responsableId === persona.id).length;
                  return (
                    <Link
                      key={persona.id}
                      href={consultaPersona(persona.id, activo, categoria)}
                      aria-current={seleccionada ? "page" : undefined}
                      className={
                        seleccionada
                          ? "flex h-[42px] items-center gap-2 rounded-[9px] bg-[#e5e3fc] px-3 text-[13.5px] font-semibold text-[#4e40c9]"
                          : "flex h-[42px] items-center gap-2 rounded-[9px] px-3 text-[13.5px] text-[#4f536b] hover:bg-[#ebebf9]"
                      }
                    >
                      <Avatar id={persona.id} nombre={persona.nombre} />
                      <span className="min-w-0 flex-1 truncate">{persona.nombre}</span>
                      <span className="text-xs text-[#777b97]">{cuenta}</span>
                    </Link>
                  );
                })}
              </nav>
            </>
          ) : null}
        </div>
        <div className="mt-auto min-h-24 overflow-hidden">
          <img src="/marca/paisaje.svg" alt="" className="h-28 w-full object-cover object-bottom" />
        </div>
        <div className="flex items-center gap-3 border-t border-[#e3e3f1] bg-rail px-5 py-4">
          <Avatar id={usuario.id} nombre={usuario.nombre} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{usuario.nombre}</span>
            <span className="block truncate text-xs text-mute">{usuario.equipo}</span>
          </span>
        </div>
      </aside>
      <div className="min-w-0 lg:pl-[238px]">
        <header className="flex h-[68px] items-center justify-between border-b border-line px-4 text-[13px] text-[#676e87] lg:px-[3.2%]">
          <p className="pl-12 lg:pl-0">
            Nomadia Travel <span className="px-2">/</span>
            <Link href={esAdmin ? "/admin" : "/tablero"} className="font-medium text-[#373951]">
              {usuario.equipo}
            </Link>
          </p>
          <form action={salir}>
            <button className="min-h-11" type="submit">Cerrar sesión</button>
          </form>
        </header>
        <main>{children}</main>
      </div>
    </div>
  );
};

const consultaPersona = (persona: string, activo: string | undefined, categoria: string) => {
  const parametros = new URLSearchParams();
  if (activo && activo !== "todos") parametros.set("vista", activo);
  parametros.set("responsable", persona);
  if (categoria) parametros.set("categoria", categoria);
  return `/admin?${parametros.toString()}`;
};
