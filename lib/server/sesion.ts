import { cookies } from "next/headers";
import { usuarioPorId } from "../catalogo.ts";
import { cliente } from "./supabase.ts";

export async function sesion(escribir = false) {
  const almacen = await cookies();
  return cliente({
    getAll: () => almacen.getAll(),
    setAll(changes) {
      // El proxy se encarga de renovar las cookies durante la lectura.
      if (!escribir) return;
      for (const { name, value, options } of changes) {
        almacen.set(name, value, options);
      }
    },
  });
}

export async function leerUsuario() {
  const supabase = await sesion();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return undefined;
  return perfil(supabase, user.id);
}

export async function iniciarSesion(email: string, password: string) {
  const supabase = await sesion(true);
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return undefined;
  const usuario = await perfil(supabase, data.user.id);
  if (!usuario) await supabase.auth.signOut({ scope: "local" });
  return usuario;
}

export async function borrarUsuario() {
  const supabase = await sesion(true);
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) throw new Error("No se pudo cerrar la sesión. Inténtalo de nuevo.");
}

async function perfil(db: Awaited<ReturnType<typeof sesion>>, id: string) {
  const { data, error } = await db.from("profiles").select("codigo,rol,nombre").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) return undefined;
  const usuario = usuarioPorId(data.codigo);
  if (!usuario || usuario.rol !== data.rol) return undefined;
  return { ...usuario, uuid: id };
}
