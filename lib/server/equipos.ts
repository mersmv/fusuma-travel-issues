import { cache } from "react";
import type { Equipo, Responsable } from "../catalogo.ts";
import { sesion } from "./sesion.ts";

export type EquipoConNombre = Equipo & { responsable: string };

// React comparte estas lecturas solo durante la petición actual.
export const leerEquipos = cache(async () => {
  const db = await sesion();
  const [{ data: categorias }, { data: responsables }] = await Promise.all([
    db.from("categories").select("id,nombre,responsable_id").order("nombre")
      .overrideTypes<Equipo[], { merge: false }>().throwOnError(),
    db.from("profiles").select("id,codigo,nombre").eq("rol", "responsable").order("nombre")
      .overrideTypes<Responsable[], { merge: false }>().throwOnError(),
  ]);
  const equipos: EquipoConNombre[] = categorias.map(categoria => {
    const persona = responsables.find(p => p.id === categoria.responsable_id);
    if (!persona) throw new Error("No se pudo identificar al responsable de la categoría.");
    return { ...categoria, responsable: persona.nombre };
  });
  return { equipos, responsables };
});
