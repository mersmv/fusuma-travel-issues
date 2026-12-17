export const confianzaBaja = 0.75;

export const estados = [
  { id: "nuevo", nombre: "Nuevo" },
  { id: "en_curso", nombre: "En curso" },
  { id: "esperando", nombre: "Esperando al cliente" },
  { id: "resuelto", nombre: "Resuelto" },
] as const;

export type Estado = (typeof estados)[number]["id"];
export type Rol = "administrador" | "responsable";

export type Usuario = { id: string; uuid: string; nombre: string; rol: Rol; equipo: string };
export type Responsable = { id: string; codigo: string; nombre: string };
export type Equipo = { id: string; nombre: string; responsable_id: string };

export function nombreEquipo(rol: Rol, equipos: { nombre: string }[]) {
  if (rol === "administrador") return "Administración";
  return equipos.map(e => e.nombre).sort().join(" · ") || "Sin categorías asignadas";
}

// Vocabulario del clasificador. Las asignaciones se consultan en Supabase.
export const categorias = [
  { id: "reservas", nombre: "Reservas y modificaciones" },
  { id: "facturacion", nombre: "Facturación y pagos" },
  { id: "destino", nombre: "Incidencias en destino" },
  { id: "acceso", nombre: "Acceso y soporte técnico" },
] as const;

export type Categoria = (typeof categorias)[number];

export const categoriaPorId = (id: string) => categorias.find((categoria) => categoria.id === id);

export const categoriaPorNombre = (nombre: string) =>
  categorias.find((categoria) => categoria.nombre === nombre);

export const convieneRevisar = (confianza: number | null, revisada = false) =>
  !revisada && confianza !== null && confianza <= confianzaBaja;

export const nombreEstado = (id: Estado) => estados.find((estado) => estado.id === id)?.nombre ?? id;

export const iniciales = (nombre: string) =>
  nombre
    .split(" ")
    .slice(0, 2)
    .map((parte) => parte[0] ?? "")
    .join("")
    .toUpperCase();

export const tonoAvatar: Record<string, string> = {
  lucia: "bg-[#eeecff] text-[#5749dc]",
  marc: "bg-[#fff1dc] text-[#b15b1b]",
  irene: "bg-[#e5f6ee] text-[#1f8a4c]",
  dani: "bg-[#e7f0ff] text-[#2f6fed]",
  mercedes: "bg-[#eeecff] text-[#4e40c9]",
};

export const tonoEstado: Record<Estado, string> = {
  nuevo: "bg-[#e8eeff] text-[#3451d1]",
  en_curso: "bg-[#fff1dc] text-[#b15b1b]",
  esperando: "bg-[#f3e8ff] text-[#7c3aed]",
  resuelto: "bg-[#e5f6ee] text-[#1f8a4c]",
};
