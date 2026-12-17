import { cache } from "react";
import type { Clasificacion } from "./clasificar.mts";
import { confianzaBaja, categoriaPorNombre, categoriaPorId, type Estado } from "../catalogo.ts";
import { sesion } from "./sesion.ts";

export type Ticket = {
  id: string;
  version: string;
  externalId: string | null;
  origen: "correo" | "manual";
  receivedAt: string;
  fromName: string;
  fromEmail: string;
  subject: string;
  body: string;
  resumen: string | null;
  estado: Estado;
  categoriaId: string | null;
  categoriaSugeridaId: string | null;
  revisada: boolean;
  confianza: number | null;
  motivo: string | null;
  responsable: { codigo: string; nombre: string } | null;
  responsableUuid: string | null;
  errorClasificacion: string | null;
};

export type Suceso = {
  id: string;
  ticketId: string;
  at: string;
  actorId: string;
  detalle: string;
};


const campos = `id,version:updated_at,externalId:external_id,origen,receivedAt:received_at,
  fromName:from_name,fromEmail:from_email,subject,body,resumen,estado,categoriaId:categoria_id,
  categoriaSugeridaId:categoria_sugerida_id,revisada,confianza,motivo,errorClasificacion:error_clasificacion,
  equipo:categories!tickets_categoria_id_fkey(responsable_id,responsable:profiles!categories_responsable_id_fkey(codigo,nombre))`;

type FilaTicket = Omit<Ticket, "responsable" | "responsableUuid"> & {
  equipo: { responsable_id: string; responsable: Ticket["responsable"] } | null;
};

function convertir({ equipo, ...fila }: FilaTicket): Ticket {
  return {
    ...fila,
    responsable: equipo?.responsable ?? null,
    responsableUuid: equipo?.responsable_id ?? null,
  };
}

export type Ficha = Pick<Ticket, "id" | "version" | "externalId" | "receivedAt" | "fromName" |
  "subject" | "resumen" | "estado" | "categoriaId" | "confianza" | "revisada" |
  "errorClasificacion" | "responsable">;

export type Grupo = {
  estado: Estado; categoria_id: string | null; responsable_id: string | null;
  cantidad: number; dudosos: number;
};

type Mesa = { grupos: Grupo[]; tickets: Ficha[]; total: number; pendientes: number; pagina: number };

export async function consultarMesa(filtros: {
  vista: string; persona?: string; categoria?: string; estado_filtro?: string;
  buscar?: string; ascendente?: boolean; pagina?: number;
}) {
  const db = await sesion();
  const { data } = await db.rpc("consultar_mesa", { ...filtros, umbral: confianzaBaja })
    .throwOnError();
  if (!Array.isArray(data?.tickets) || !Array.isArray(data?.grupos)) {
    throw new Error("Respuesta de mesa incompleta.");
  }
  return data as Mesa;
}

export const contadores = cache(async () => (await consultarMesa({ vista: "contadores" })).grupos);

export function contar(grupos: Grupo[], incluir: (grupo: Grupo) => boolean = () => true) {
  return grupos.reduce((total, g) => total + (incluir(g) ? g.cantidad : 0), 0);
}

export async function leerEvaluacion() {
  const db = await sesion();
  const { data } = await db.from("tickets")
    .select("id,origen,subject,externalId:external_id,categoriaId:categoria_id,categoriaSugeridaId:categoria_sugerida_id,confianza,revisada")
    .not("categoria_sugerida_id", "is", null).order("received_at", { ascending: false }).throwOnError();
  return data;
}

export async function ticketPorId(id: string) {
  if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id)) return null;
  const db = await sesion();
  const { data } = await db.from("tickets").select(campos).eq("id", id)
    .maybeSingle().overrideTypes<FilaTicket | null, { merge: false }>().throwOnError();
  return data && convertir(data);
}

export async function sucesosDe(ticketId: string): Promise<Suceso[]> {
  const db = await sesion();
  const { data } = await db.from("ticket_events")
    .select("id,ticketId:ticket_id,actorId:actor_id,at:created_at,detalle")
    .eq("ticket_id", ticketId).order("created_at", { ascending: false }).throwOnError();
  return data;
}

export async function importarCorreos(correos: Array<{
  id: string; received_at: string; from_name: string; from_email: string; subject: string; body: string;
}>) {
  const db = await sesion();
  const filas = correos.map(({id, received_at, from_name, from_email, subject, body}) =>
    ({external_id: id, origen: "correo", received_at, from_name, from_email, subject, body}));
  const { data } = await db.from("tickets").upsert(filas,
    { onConflict: "external_id", ignoreDuplicates: true }).select("id").throwOnError();
  return { anadidos: data.length };
}

export async function crearManual(datos: {
  fromName: string; fromEmail: string; subject: string; body: string;
}) {
  const db = await sesion();
  const { data } = await db.from("tickets").insert({
    origen: "manual", from_name: datos.fromName, from_email: datos.fromEmail,
    subject: datos.subject, body: datos.body,
  }).select("id").single().throwOnError();
  return data;
}

export async function guardarClasificacion(
  ticket: Ticket, resultado: Clasificacion | null,
  error: string | null,
) {
  const categoria = resultado && categoriaPorNombre(resultado.categoria);
  const cambios = categoria && resultado ? {
    categoria_id: categoria.id, categoria_sugerida_id: categoria.id, resumen: resultado.resumen,
    revisada: false, confianza: resultado.confianza, motivo: resultado.motivo, error_clasificacion: null,
  } : { error_clasificacion: error ?? "Categoría desconocida" };

  const db = await sesion();
  const { data } = await db.from("tickets").update(cambios)
    .eq("id", ticket.id).eq("updated_at", ticket.version)
    .is("categoria_id", null).is("categoria_sugerida_id", null).eq("revisada", false)
    .select("id").maybeSingle().throwOnError();
  return !!data;
}

export async function cambiarEstado(id: string, estado: Estado, version: string) {
  const db = await sesion();
  const { data } = await db.from("tickets").update({ estado })
    .eq("id", id).eq("updated_at", version).select("id").maybeSingle().throwOnError();
  return Boolean(data);
}

export async function corregirCategoria(id: string, categoriaId: string, anterior: string, version: string) {
  if (!categoriaPorId(categoriaId)) return false;
  const db = await sesion();
  const consulta = db.from("tickets")
    .update({ categoria_id: categoriaId, revisada: true, error_clasificacion: null })
    .eq("id", id).eq("updated_at", version);
  if (anterior) consulta.eq("categoria_id", anterior);
  else consulta.is("categoria_id", null);
  if (anterior === categoriaId) consulta.eq("revisada", false);
  const { data } = await consulta.select("id").maybeSingle().throwOnError();
  return !!data;
}
