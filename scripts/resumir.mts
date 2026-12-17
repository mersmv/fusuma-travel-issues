import { createClient } from "@supabase/supabase-js";
import { setTimeout as pausa } from "node:timers/promises";
import { cuentas } from "./cuentas.mts";
import { resumir } from "../lib/server/clasificar.mts";

const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: clave } = process.env;
const admin = cuentas.find(c => c.codigo === "mercedes");
if (!url || !clave || !admin || !process.env.AI_GATEWAY_API_KEY) throw Error("Falta configuración local");
const db = createClient(url, clave, { auth: { persistSession: false, autoRefreshToken: false } });
const { data: login, error } = await db.auth.signInWithPassword({ email: admin.email, password: admin.password });
if (error) throw error;

try {
  await db.from("profiles").select("id").eq("id", login.user.id).eq("rol", "administrador").single().throwOnError();
  const { data: tickets } = await db.from("tickets").select("id,external_id,subject,body")
    .is("resumen", null).not("categoria_sugerida_id", "is", null).order("external_id").throwOnError();
  console.log("Sin resumen:", tickets.length);

  async function completar(lote: typeof tickets, intento = 0): Promise<void> {
    let textos: string[];
    try {
      textos = await resumir(lote);
    } catch (e) {
      const estado = (e as { statusCode?: number }).statusCode;
      if (intento >= 3 || (estado && [401, 402, 403].includes(estado))) {
        throw Error(`No se pudo resumir el lote (${estado ?? "respuesta inválida"})`);
      }
      if (estado === 429 || (e instanceof Error && e.name === "TimeoutError")) {
        await pausa(15000 * (intento + 1));
      } else if (lote.length > 1) {
        const mitad = Math.ceil(lote.length / 2);
        await completar(lote.slice(0, mitad));
        return completar(lote.slice(mitad));
      }
      return completar(lote, intento + 1);
    }
    for (const [i, t] of lote.entries()) {
      const { data } = await db.from("tickets").update({ resumen: textos[i] })
        .eq("id", t.id).is("resumen", null).select("id").maybeSingle().throwOnError();
      if (data) console.log(t.external_id ?? "Manual", "OK");
    }
  }
  for (let i = 0; i < tickets.length; i += 6) {
    await completar(tickets.slice(i, i + 6));
  }
} finally {
  await db.auth.signOut({ scope: "local" });
}
