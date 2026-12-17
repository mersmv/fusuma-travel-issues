import { cuentas } from "./cuentas.mts";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import assert from "node:assert/strict";

const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key } = process.env;
assert.ok(url && key, "Falta la configuración de Supabase");

for (const { codigo, email, password } of cuentas) {
  const db: SupabaseClient = createClient(url, key,
    {auth:{persistSession:false,autoRefreshToken:false}});
  const {error} = await db.auth.signInWithPassword({email,password});
  if (error) throw Error(error.message);
  try {
    const {data} = await db.from("profiles").select("codigo").single().throwOnError();
    assert.equal(data.codigo,codigo);
    const {data:categorias} = await db.from("categories").select("id").throwOnError();
    assert.equal(categorias.length,4);
    await db.from("tickets").select("id").limit(1).throwOnError();
    console.log(codigo, "OK");
  } finally { await db.auth.signOut({scope:"local"}); }
}

