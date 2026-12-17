"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import correos from "../../emails.json" with { type: "json" };
import { type Estado } from "../catalogo.ts";
import { clasificar } from "./clasificar.mts";
import {
  cambiarEstado,
  corregirCategoria,
  crearManual,
  guardarClasificacion,
  importarCorreos,
  pendientes,
  ticketPorId,
} from "./mesa.ts";
import { borrarUsuario, iniciarSesion, leerUsuario } from "./sesion.ts";

const refrescar = (ticketId?: string) => {
  revalidatePath("/tablero");
  revalidatePath("/admin");
  if (ticketId) revalidatePath(`/tickets/${ticketId}`);
};

const exigir = async () => {
  const usuario = await leerUsuario();
  if (!usuario) redirect("/");
  return usuario;
};

const mensajeDeFallo = (error: unknown) => {
  if (!(error instanceof Error)) return "La llamada al modelo ha fallado.";
  const estado = "statusCode" in error ? Number(error.statusCode) : 0;
  if (error.name === "TimeoutError" || error.name === "AbortError") return "La llamada tardó demasiado.";
  if (estado === 401 || estado === 403) return "AI Gateway ha rechazado el acceso.";
  if (estado === 429) return "Hay demasiadas llamadas. Se puede reintentar en unos segundos.";
  if (/object|schema|valid|type/i.test(error.name)) return "La respuesta no cumplía el esquema de Zod.";
  return "La llamada al modelo ha fallado.";
};

const clasificarUno = async (ticketId: string) => {
  const ticket = await ticketPorId(ticketId);
  if (!ticket) return;
  if (!process.env.AI_GATEWAY_API_KEY?.trim()) {
    await guardarClasificacion(ticketId, null, "Falta la clave de AI Gateway en el servidor.");
    return;
  }

  try {
    const { resultado } = await clasificar({ subject: ticket.subject, body: ticket.body });
    if (!resultado) {
      await guardarClasificacion(ticketId, null, "El modelo no devolvió una ficha válida.");
      return;
    }
    await guardarClasificacion(ticketId, resultado, null);
  } catch (error) {
    await guardarClasificacion(ticketId, null, mensajeDeFallo(error));
  }
};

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
  const usuario = await exigir();
  if (usuario.rol !== "administrador") redirect("/tablero");
  const { anadidos } = await importarCorreos(correos);
  refrescar();
  redirect(anadidos === 0 ? "/admin?aviso=ya-importados" : "/admin?aviso=importados");
};

export const clasificarTicket = async (formData: FormData) => {
  const usuario = await exigir();
  if (usuario.rol !== "administrador") redirect("/tablero");
  const ticketId = String(formData.get("ticketId") ?? "");
  await clasificarUno(ticketId);
  refrescar(ticketId);
  redirect(`/tickets/${ticketId}`);
};

export const clasificarCinco = async () => {
  const usuario = await exigir();
  if (usuario.rol !== "administrador") redirect("/tablero");
  const lote = await pendientes(5);
  for (const ticket of lote) {
    await clasificarUno(ticket.id);
  }
  refrescar();
  redirect(lote.length === 0 ? "/admin?aviso=nada-pendiente" : "/admin?aviso=lote");
};

export const mover = async (formData: FormData) => {
  const usuario = await exigir();
  const ticketId = String(formData.get("ticketId") ?? "");
  const estado = String(formData.get("estado") ?? "") as Estado;
  const ticket = await ticketPorId(ticketId);
  if (!ticket) redirect("/tablero");
  const esSuyo = ticket.responsableId === usuario.id;
  if (usuario.rol !== "administrador" && !esSuyo) redirect("/tablero");
  if (estado === "nuevo" || estado === "en_curso" || estado === "esperando" || estado === "resuelto") {
    await cambiarEstado(ticketId, estado);
  }
  refrescar(ticketId);
  redirect(`/tickets/${ticketId}`);
};

export const corregir = async (formData: FormData) => {
  const usuario = await exigir();
  if (usuario.rol !== "administrador") redirect("/tablero");
  const ticketId = String(formData.get("ticketId") ?? "");
  const categoriaId = String(formData.get("categoriaId") ?? "");
  await corregirCategoria(ticketId, categoriaId);
  refrescar(ticketId);
  redirect(`/tickets/${ticketId}`);
};

export const alta = async (formData: FormData) => {
  const usuario = await exigir();
  if (usuario.rol !== "administrador") redirect("/tablero");
  const fromName = String(formData.get("fromName") ?? "").trim();
  const fromEmail = String(formData.get("fromEmail") ?? "").trim();
  const subject = String(formData.get("subject") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  if (!fromName || !fromEmail || !subject || !body) redirect("/admin?aviso=alta-incompleta");
  const ticket = await crearManual({ fromName, fromEmail, subject, body });
  await clasificarUno(ticket.id);
  refrescar(ticket.id);
  redirect(`/tickets/${ticket.id}`);
};

