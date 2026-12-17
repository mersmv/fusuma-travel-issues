import { categorias } from "./catalogo.ts";

type Clasificacion = {
  categoriaSugeridaId: string | null;
  categoriaId: string | null;
  confianza: number | null;
  revisada: boolean;
};

export function evaluar<T extends Clasificacion>(tickets: T[]) {
  const propuestas = tickets.filter(t => t.categoriaSugeridaId !== null && t.confianza !== null);
  const revisadas = propuestas.filter(t => t.revisada);
  const corregidas = revisadas.filter(t => t.categoriaId !== t.categoriaSugeridaId);
  const media = propuestas.length
    ? propuestas.reduce((total, t) => total + (t.confianza ?? 0), 0) / propuestas.length
    : null;
  const distribucion = categorias.map(({ id, nombre }) => ({
    id, nombre,
    total: propuestas.filter(t => t.categoriaSugeridaId === id).length,
    revisadas: revisadas.filter(t => t.categoriaSugeridaId === id).length,
    corregidas: corregidas.filter(t => t.categoriaSugeridaId === id).length,
  }));
  return {
    total: propuestas.length, media, revisadas: revisadas.length,
    confirmadas: revisadas.length - corregidas.length, corregidas, distribucion,
  };
}
