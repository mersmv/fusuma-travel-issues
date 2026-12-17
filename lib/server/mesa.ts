import { cache } from "react";
import { categoriaPorNombre, categoriaPorId, type Estado } from "../catalogo.ts";
import { sesion } from "./sesion.ts";

export type Ticket = {
  id: string;
  externalId: string | null;
  origen: "correo" | "manual";
  receivedAt: string;
  fromName: string;
  fromEmail: string;
  subject: string;
  body: string;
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


const campos = `id,externalId:external_id,origen,receivedAt:received_at,
  fromName:from_name,fromEmail:from_email,subject,body,estado,categoriaId:categoria_id,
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

export const leerMesa = cache(async () => {
  const db = await sesion();
  const { data } = await db.from("tickets").select(campos)
    .order("received_at", { ascending: false }).overrideTypes<FilaTicket[], { merge: false }>().throwOnError();
  return { tickets: data.map(convertir) };
});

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

async function actualizar(id: string, cambios: Record<string, unknown>) {
  const db = await sesion();
  await db.from("tickets").update(cambios).eq("id", id).select("id").single().throwOnError();
}

export async function guardarClasificacion(
  id: string, resultado: { categoria: string; confianza: number; motivo: string } | null,
  error: string | null,
  soloPendiente = false,
) {
  const categoria = resultado && categoriaPorNombre(resultado.categoria);
  const cambios = categoria && resultado ? {
    categoria_id: categoria.id, categoria_sugerida_id: categoria.id,
    revisada: false, confianza: resultado.confianza, motivo: resultado.motivo, error_clasificacion: null,
  } : { error_clasificacion: error ?? "Categoría desconocida" };

  if (!soloPendiente) return actualizar(id, cambios);
  // No sobrescribir una asignación hecha mientras respondía el modelo.
  const db = await sesion();
  await db.from("tickets").update(cambios).eq("id", id).is("categoria_id", null).throwOnError();
}

export async function cambiarEstado(id: string, estado: Estado, anterior: Estado) {
  const db = await sesion();
  const { data } = await db.from("tickets").update({ estado })
    .eq("id", id).eq("estado", anterior).select("id").maybeSingle().throwOnError();
  return Boolean(data);
}

export async function corregirCategoria(id: string, categoriaId: string, anterior: string) {
  if (!categoriaPorId(categoriaId)) return false;
  const db = await sesion();
  const consulta = db.from("tickets")
    .update({ categoria_id: categoriaId, revisada: true, error_clasificacion: null })
    .eq("id", id);
  if (anterior) consulta.eq("categoria_id", anterior);
  else consulta.is("categoria_id", null);
  if (anterior === categoriaId) consulta.eq("revisada", false);
  const { data } = await consulta.select("id").maybeSingle().throwOnError();
  return !!data;
}
