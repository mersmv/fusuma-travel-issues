import { cookies } from "next/headers";
import { nombreEquipo, type Usuario } from "../catalogo.ts";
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

async function perfil(db: Awaited<ReturnType<typeof sesion>>, id: string): Promise<Usuario | undefined> {
  const { data, error } = await db.from("profiles")
    .select("codigo,rol,nombre,equipos:categories!categories_responsable_id_fkey(nombre)")
    .eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data || !["administrador", "responsable"].includes(data.rol)) return undefined;
  return { id: data.codigo, uuid: id, rol: data.rol, nombre: data.nombre,
    equipo: nombreEquipo(data.rol, data.equipos) };
}
