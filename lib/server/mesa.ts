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
  confianza: number | null;
  motivo: string | null;
  responsableId: string | null;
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
  categoriaSugeridaId:categoria_sugerida_id,confianza,motivo,errorClasificacion:error_clasificacion,
  equipo:categories!tickets_categoria_id_fkey(responsable_id)`;

type FilaTicket = Omit<Ticket, "responsableId" | "responsableUuid"> & {
  equipo: { responsable_id: string } | null;
};

function convertir({ equipo, ...fila }: FilaTicket): Ticket {
  return {
    ...fila,
    responsableId: categoriaPorId(fila.categoriaId ?? "")?.responsableId ?? null,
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
) {
  const categoria = resultado && categoriaPorNombre(resultado.categoria);
  if (!categoria || !resultado) {
    return actualizar(id, { error_clasificacion: error ?? "Categoría desconocida" });
  }
  return actualizar(id, {
    categoria_id: categoria.id, categoria_sugerida_id: categoria.id,
    confianza: resultado.confianza, motivo: resultado.motivo, error_clasificacion: null,
  });
}

export async function pendientes(limite: number) {
  const db = await sesion();
  const { data } = await db.from("tickets").select("id").is("categoria_id", null)
    .order("received_at").limit(limite).throwOnError();
  return data;
}

export async function cambiarEstado(id: string, estado: Estado, anterior: Estado) {
  const db = await sesion();
  const { data } = await db.from("tickets").update({ estado })
    .eq("id", id).eq("estado", anterior).select("id").maybeSingle().throwOnError();
  return Boolean(data);
}

export async function corregirCategoria(id: string, categoriaId: string) {
  if (categoriaPorId(categoriaId)) {
    await actualizar(id, { categoria_id: categoriaId, error_clasificacion: null });
  }
}
