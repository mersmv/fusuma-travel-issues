"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import correos from "../../emails.json" with { type: "json" };
import { estados } from "../catalogo.ts";
import { altaManual, conReintento, modoIA } from "./control-ia.mts";
import { clasificar } from "./clasificar.mts";
import {
  cambiarEstado,
  corregirCategoria,
  crearManual,
  guardarClasificacion,
  importarCorreos,
  ticketPorId,
} from "./mesa.ts";
import { borrarUsuario, iniciarSesion, leerUsuario, sesion } from "./sesion.ts";
import { leerEquipos } from "./equipos.ts";

const refrescar = (ticketId?: string) => {
  revalidatePath("/tablero");
  revalidatePath("/admin");
  revalidatePath("/admin/evaluacion");
  revalidatePath("/admin/categorias");
  if (ticketId) revalidatePath(`/tickets/${ticketId}`);
};

const exigir = async () => {
  const usuario = await leerUsuario();
  if (!usuario) redirect("/");
  return usuario;
};

async function exigirAdministracion() {
  const usuario = await exigir();
  if (usuario.rol !== "administrador") redirect("/tablero");
}

export async function asignarResponsable(_error: string, datos: FormData) {
  await exigirAdministracion();
  const { equipos, responsables } = await leerEquipos();
  const equipo = equipos.find(e => e.id === datos.get("categoria"));
  const nuevo = responsables.find(p => p.id === datos.get("responsable"));
  if (!equipo || !nuevo) return "Selecciona un responsable válido.";
  const conflicto = "La asignación ha cambiado. Recarga la página antes de guardar.";
  if (equipo.responsable_id !== datos.get("anterior")) return conflicto;
  if (nuevo.id === equipo.responsable_id) return "";

  const db = await sesion();
  const { data, error } = await db.from("categories")
    .update({ responsable_id: nuevo.id })
    .eq("id", equipo.id).eq("responsable_id", equipo.responsable_id)
    .select("id").maybeSingle();
  if (error) return "No se pudo guardar el cambio. Inténtalo de nuevo.";
  if (!data) return conflicto;
  revalidatePath("/", "layout");
  return "";
}

const mensajeDeFallo = (error: unknown) => {
  if (!(error instanceof Error)) return "La llamada al modelo ha fallado.";
  const estado = "statusCode" in error ? Number(error.statusCode) : 0;
  if (error.name === "TimeoutError" || error.name === "AbortError") return "La llamada tardó demasiado.";
  if (estado === 401 || estado === 403) return "AI Gateway ha rechazado el acceso.";
  if (estado === 429) return "Hay demasiadas llamadas. Se puede reintentar en unos segundos.";
  if (/object|schema|valid|type/i.test(error.name)) return "La respuesta no cumplía el esquema de Zod.";
  return "La llamada al modelo ha fallado.";
};

const cambio = "El ticket ha cambiado. Recarga para ver su clasificación actual.";
async function clasificarUno(ticketId: string, version?: string, confirmado = false) {
  const ticket = await ticketPorId(ticketId);
  if (!ticket) return "Ticket no disponible.";
  const modo = modoIA(ticket, version, confirmado);
  if (modo === "cambio") return cambio;
  const fallo = async (mensaje: string) => {
    if (modo === "asignar" && !await guardarClasificacion(ticket, null, mensaje)) return cambio;
    return mensaje;
  };
  if (!process.env.AI_GATEWAY_API_KEY?.trim()) return fallo("Falta la clave de AI Gateway.");
  const db = await sesion();
  const { data, error } = await db.rpc("reservar_ia", { p_ticket: ticket.id, p_version: ticket.version });
  if (error) return "No se pudo comprobar la cuota. Inténtalo más tarde.";
  if (data === "limite") return "Límite de IA alcanzado. Espera un minuto.";
  if (data === "duplicado") return "Solicitud reciente. Espera 75 segundos antes de repetirla.";
  if (data !== "ok") return cambio;

  const respuesta = await conReintento(() => clasificar(ticket)).catch(error => ({ error: mensajeDeFallo(error) }));
  if ("error" in respuesta) return fallo(respuesta.error);
  const propuesta = respuesta.resultado;
  if (modo === "consulta") {
    if ((await ticketPorId(ticket.id))?.version !== ticket.version) return cambio;
    return `Segunda opinión de Gemini · ${propuesta.categoria} (${Math.round(propuesta.confianza * 100)} %). ${propuesta.motivo} La asignación se mantiene.`;
  }
  return await guardarClasificacion(ticket, propuesta, null) ? "" : cambio;
}

export const entrar = async (formData: FormData) => {
  const email = String(formData.get("email") ?? "").trim();
  const clave = String(formData.get("clave") ?? "");
  const usuario = await iniciarSesion(email, clave);
  if (!usuario) redirect("/?aviso=clave");
  redirect(usuario.rol === "administrador" ? "/admin" : "/tablero");
};

export const salir = async () => {
  await borrarUsuario();
  redirect("/");
};

export const importar = async () => {
  await exigirAdministracion();
  const { anadidos } = await importarCorreos(correos);
  refrescar();
  redirect(anadidos === 0 ? "/admin?aviso=ya-importados" : "/admin?aviso=importados");
};

export async function clasificarTicket(_prev: string, formData: FormData) {
  await exigirAdministracion();
  const id = String(formData.get("ticketId") ?? "");
  const version = String(formData.get("version") ?? "");
  const mensaje = await clasificarUno(id, version, formData.get("confirmar") === "on");
  if (!mensaje) refrescar(id);
  return mensaje;
}

export async function clasificarPendiente(id: string) {
  await exigirAdministracion();
  if (typeof id !== "string") throw new Error("Identificador incorrecto");
  const aviso = await clasificarUno(id);
  const ticket = await ticketPorId(id);
  if (!ticket) return { responsable: null, error: "Ticket no disponible." };
  return {
    responsable: ticket.responsable?.nombre ?? null,
    error: aviso || ticket.errorClasificacion,
    pausar: /^(Límite de IA|Hay demasiadas llamadas|No se pudo comprobar|Falta la clave|AI Gateway)/.test(aviso),
  };
}

export async function moverEnTablero(ticketId: string, destino: string, version: string) {
  const usuario = await exigir();
  const estado = estados.find(item => item.id === destino)?.id;
  if (!estado || typeof ticketId !== "string") return false;
  const ticket = await ticketPorId(ticketId);
  if (!ticket) return false;
  const esSuyo = ticket.responsableUuid === usuario.uuid;
  if (usuario.rol !== "administrador" && !esSuyo) return false;
  const guardado = version === ticket.version &&
    (estado === ticket.estado || await cambiarEstado(ticketId, estado, version));
  refrescar(ticketId);
  return guardado;
}

export const mover = async (formData: FormData) => {
  const ticketId = String(formData.get("ticketId") ?? "");
  const guardado = await moverEnTablero(ticketId, String(formData.get("estado") ?? ""), String(formData.get("version") ?? ""));
  if (!guardado) redirect(`/tickets/${encodeURIComponent(ticketId)}?conflicto=1`);
  redirect(`/tickets/${ticketId}`);
};

export const corregir = async (_mensaje: string, formData: FormData) => {
  await exigirAdministracion();
  const ticketId = String(formData.get("ticketId") ?? "");
  const categoriaId = String(formData.get("categoriaId") ?? "");
  const anterior = String(formData.get("anterior") ?? "");
  try {
    const guardado = await corregirCategoria(ticketId, categoriaId, anterior, String(formData.get("version") ?? ""));
    if (!guardado) return "El ticket ha cambiado o ya está confirmado. Recarga el ticket.";
  } catch {
    return "No se pudo guardar la categoría. Vuelve a intentarlo.";
  }
  refrescar(ticketId);
  return "";
};

export const alta = async (formData: FormData) => {
  await exigirAdministracion();
  const entrada = altaManual.safeParse(Object.fromEntries(formData));
  if (!entrada.success) redirect("/admin?aviso=alta-incompleta");
  const ticket = await crearManual(entrada.data);
  const aviso = await clasificarUno(ticket.id);
  refrescar(ticket.id);
  redirect(`/tickets/${ticket.id}${aviso ? "?pendiente=1" : ""}`);
};
