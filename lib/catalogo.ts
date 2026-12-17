export const confianzaBaja = 0.75;

export const estados = [
  { id: "nuevo", nombre: "Nuevo" },
  { id: "en_curso", nombre: "En curso" },
  { id: "esperando", nombre: "Esperando al cliente" },
  { id: "resuelto", nombre: "Resuelto" },
] as const;

export type Estado = (typeof estados)[number]["id"];
export type Rol = "administrador" | "responsable";

export const usuarios = [
  { id: "nora", nombre: "Mercedes Sierra", rol: "administrador" as const, equipo: "Administración" },
  { id: "lucia", nombre: "Lucía Ferrer", rol: "responsable" as const, equipo: "Reservas y modificaciones" },
  { id: "marc", nombre: "Marc Oliver", rol: "responsable" as const, equipo: "Facturación y pagos" },
  { id: "irene", nombre: "Irene Salas", rol: "responsable" as const, equipo: "Incidencias en destino" },
  { id: "dani", nombre: "Dani Pons", rol: "responsable" as const, equipo: "Acceso y soporte técnico" },
] as const;

export type Usuario = (typeof usuarios)[number];

export const categorias = [
  { id: "reservas", nombre: "Reservas y modificaciones", responsableId: "lucia" },
  { id: "facturacion", nombre: "Facturación y pagos", responsableId: "marc" },
  { id: "destino", nombre: "Incidencias en destino", responsableId: "irene" },
  { id: "acceso", nombre: "Acceso y soporte técnico", responsableId: "dani" },
] as const;

export type Categoria = (typeof categorias)[number];

export const usuarioPorId = (id: string) => usuarios.find((usuario) => usuario.id === id);

export const categoriaPorId = (id: string) => categorias.find((categoria) => categoria.id === id);

export const categoriaPorNombre = (nombre: string) =>
  categorias.find((categoria) => categoria.nombre === nombre);

export const convieneRevisar = (confianza: number | null) =>
  confianza !== null && confianza < confianzaBaja;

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
  nora: "bg-[#eeecff] text-[#4e40c9]",
};

export const tonoEstado: Record<Estado, string> = {
  nuevo: "bg-[#e8eeff] text-[#3451d1]",
  en_curso: "bg-[#fff1dc] text-[#b15b1b]",
  esperando: "bg-[#f3e8ff] text-[#7c3aed]",
  resuelto: "bg-[#e5f6ee] text-[#1f8a4c]",
};
