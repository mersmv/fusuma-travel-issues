import { cuentas } from "./cuentas.mts";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import assert from "node:assert/strict";

const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key } = process.env;
assert.ok(url && key, "Falta la configuración de Supabase");

for (const { codigo, email, password } of cuentas) {
  const db: SupabaseClient = createClient(url, key,
    {auth:{persistSession:false,autoRefreshToken:false}});
  const {data: login, error} = await db.auth.signInWithPassword({email,password});
  if (error) throw Error(error.message);
  try {
    const {data} = await db.from("profiles").select("codigo").eq("id",login.user.id).single().throwOnError();
    assert.equal(data.codigo,codigo);

    const {data: perfiles} = await db.from("profiles").select("id,rol").throwOnError();
    const admin = perfiles.some(p => p.rol === "administrador");
    assert.equal(perfiles.length, admin ? 5 : 1);
    const {data: equipos} = await db.from("categories").select("id,responsable_id").throwOnError();
    assert.equal(equipos.length,4);
    const {data: tickets} = await db.from("tickets").select("id,categoria_id,updated_at").throwOnError();
    const { data: lista } = await db.rpc("consultar_mesa", { vista: "todos", pagina: 1 }).throwOnError();
    assert.equal(lista.total, tickets.length);
    assert.equal(lista.tickets.length, Math.min(8, tickets.length));
    for (const fila of lista.tickets) {
      assert.ok(!("body" in fila || "fromEmail" in fila || "motivo" in fila));
      assert.ok(tickets.some(t => t.id === fila.id && t.updated_at === fila.version));
    }
    const { data: tablero } = await db.rpc("consultar_mesa", { vista: "todos" }).throwOnError();
    assert.deepEqual(new Set(tablero.tickets.map((t: { id: string }) => t.id)),
      new Set(tickets.filter(t => t.categoria_id).map(t => t.id)));
    assert.equal(tablero.grupos.reduce((n: number, grupo: { cantidad: number }) => n + grupo.cantidad, 0), tickets.length);
    if (!admin) {
      const { error: denegado } = await db.rpc("reservar_ia", { p_ticket: null, p_version: null });
      assert.equal(denegado?.code, "42501");
      const { data: eventos } = await db.from("ticket_events").select("ticket_id").throwOnError();
      const visibles = new Set(tickets.map(t => t.id));
      assert.ok(eventos.every(e => visibles.has(e.ticket_id)));
      const propios = equipos.filter(e => e.responsable_id === login.user.id);
      assert.ok(tickets.every(t => propios.some(e => e.id === t.categoria_id)));
    } else {
      const { data: reserva } = await db.rpc("reservar_ia", { p_ticket: null, p_version: null }).throwOnError();
      assert.equal(reserva, "cambio");
    }
    console.log(codigo, "OK");
  } finally { await db.auth.signOut({scope:"local"}); }
}
