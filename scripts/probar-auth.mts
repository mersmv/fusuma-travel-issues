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
    const {data: tickets} = await db.from("tickets").select("categoria_id").throwOnError();
    if (!admin) {
      const propios = equipos.filter(e => e.responsable_id === login.user.id);
      assert.ok(tickets.every(t => propios.some(e => e.id === t.categoria_id)));
    }
    console.log(codigo, "OK");
  } finally { await db.auth.signOut({scope:"local"}); }
}
