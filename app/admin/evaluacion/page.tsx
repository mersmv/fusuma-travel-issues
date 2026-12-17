import Link from "../../../componentes/enlace.tsx";
import { redirect } from "next/navigation";
import { Marco } from "../../../componentes/marco.tsx";
import { categoriaPorId } from "../../../lib/catalogo.ts";
import { evaluar } from "../../../lib/evaluacion.ts";
import { leerEvaluacion } from "../../../lib/server/mesa.ts";
import { leerUsuario } from "../../../lib/server/sesion.ts";

const filtros = [
  { id: "todos", nombre: "Todos" },
  { id: "correo", nombre: "Correos" },
  { id: "manual", nombre: "Altas manuales" },
];
const porcentaje = new Intl.NumberFormat("es-ES", { style: "percent", maximumFractionDigits: 1 });

export default async function Evaluacion({ searchParams }: {
  searchParams: Promise<{ origen?: string }>;
}) {
  const usuario = await leerUsuario();
  if (!usuario) redirect("/");
  if (usuario.rol !== "administrador") redirect("/tablero");

  const { origen } = await searchParams;
  const filtro = origen === "correo" || origen === "manual" ? origen : "todos";
  const tickets = await leerEvaluacion();
  const seleccion = tickets.filter(t => filtro === "todos" || t.origen === filtro);
  const { total, media, revisadas, confirmadas, corregidas, distribucion } = evaluar(seleccion);

  return (
    <Marco usuario={usuario} activo="evaluacion">
      <div className="mx-auto max-w-6xl px-4 py-7 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-3xl font-bold tracking-tight">Evaluación de la IA</h1>
          <nav className="selector-vista flex flex-wrap" aria-label="Origen de los tickets">
            {filtros.map(f => (
              <Link key={f.id} href={f.id === "todos" ? "/admin/evaluacion" : `/admin/evaluacion?origen=${f.id}`}
                aria-current={filtro === f.id ? "page" : undefined}>
                {f.nombre}
              </Link>
            ))}
          </nav>
        </div>
        <section className="mt-6 rounded-xl bg-white p-5 sm:p-7">
          <h2 className="text-lg font-semibold">Revisión humana</h2>
          <p className="mt-3 text-2xl tracking-tight">
            <strong className="text-brand">{corregidas.length} {corregidas.length === 1 ? "corrección" : "correcciones"}</strong>
            {" en "}{revisadas} {revisadas === 1 ? "propuesta revisada" : "propuestas revisadas"}
          </p>
          <p className="mt-2 text-sm text-mute">
            {confirmadas} {confirmadas === 1 ? "confirmada" : "confirmadas"} sin cambios · {total - revisadas} sin revisión humana
          </p>
          <div className="mt-6 flex flex-wrap gap-x-12 gap-y-3 border-t border-line pt-4 text-sm">
            <p>Clasificaciones de Gemini <strong className="ml-1">{total} de {seleccion.length}</strong></p>
            <p>Confianza media <strong className="ml-1">{media === null ? "Sin datos" : porcentaje.format(media)}</strong></p>
          </div>
          <p className="mt-2 text-sm text-mute">La confianza es una estimación de Gemini. Para medir la precisión global habría que validar también las propuestas sin revisar.</p>
        </section>

        <h2 className="mt-7 mb-3 text-lg font-semibold">Correcciones</h2>
        {corregidas.length === 0 ? <p className="text-sm text-mute">Sin correcciones para esta selección.</p> : (
          <ul className="divide-y divide-line overflow-hidden rounded-xl bg-white">
            {corregidas.map(t => (
              <li key={t.id}>
                <Link href={`/tickets/${t.id}`} className="grid gap-2 p-5 text-sm hover:bg-pale sm:grid-cols-2 sm:items-center">
                  <span className="font-semibold text-brand">{t.externalId ?? "Alta manual"} · {t.subject}</span>
                  <span>{categoriaPorId(t.categoriaSugeridaId ?? "")?.nombre} → <strong>{categoriaPorId(t.categoriaId ?? "")?.nombre}</strong></span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        <h2 className="mt-7 mb-3 text-lg font-semibold">Categorías propuestas por Gemini</h2>
        <div className="overflow-x-auto rounded-xl bg-white">
          <table className="w-full text-right text-sm tabular-nums">
            <thead className="bg-[#e0e5f1] text-xs text-[#34405f]">
              <tr>
                <th scope="col" className="p-3 text-left">Categoría</th>
                {["Total", "Revisadas", "Corregidas"].map(label => <th key={label} scope="col" className="px-2 sm:px-5">{label}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {distribucion.map(c => (
                <tr key={c.id}>
                  <th scope="row" className="p-3 text-left font-medium">{c.nombre}</th>
                  <td className="px-2 sm:px-5">{c.total}</td>
                  <td className="px-2 sm:px-5">{c.revisadas}</td>
                  <td className="px-2 sm:px-5">{c.corregidas}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Marco>
  );
}
