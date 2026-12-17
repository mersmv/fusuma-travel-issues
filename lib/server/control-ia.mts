import { z } from "zod";

const campo = (max: number) => z.string().trim().min(1).max(max).refine(v => !v.includes("\0"));
export const altaManual = z.object({
  fromName: campo(120), fromEmail: campo(254).pipe(z.email()),
  subject: campo(250), body: campo(12000),
});

export function modoIA(ticket: { version: string; categoriaId: string | null; revisada: boolean },
  version?: string, confirmado = false) {
  if (version !== undefined && version !== ticket.version) return "cambio";
  if (!ticket.categoriaId && !ticket.revisada) return "asignar";
  return confirmado && version !== undefined ? "consulta" : "cambio";
}

export async function conReintento<T>(llamar: () => Promise<T>,
  esperar = () => new Promise<void>(resolve => setTimeout(resolve, 2000))) {
  try {
    return await llamar();
  } catch (error) {
    if (!(error instanceof Error && "statusCode" in error &&
        [429, 502, 503, 504].includes(Number(error.statusCode)))) throw error;
    await esperar();
    return llamar();
  }
}
