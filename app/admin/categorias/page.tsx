import { redirect } from "next/navigation";
import { Marco } from "../../../componentes/marco.tsx";
import { Asignacion } from "../../../componentes/asignacion.tsx";
import { leerUsuario } from "../../../lib/server/sesion.ts";
import { leerEquipos } from "../../../lib/server/equipos.ts";
import { contadores, contar } from "../../../lib/server/mesa.ts";

export default async function GestionCategorias() {
  const usuario = await leerUsuario();
  if (!usuario) redirect("/");
  if (usuario.rol !== "administrador") redirect("/tablero");
  const [{ equipos, responsables }, grupos] = await Promise.all([leerEquipos(), contadores()]);

  return (
    <Marco usuario={usuario} activo="equipos">
      <div className="mx-auto max-w-5xl px-4 py-8 lg:px-8">
        <h1 className="text-3xl font-bold tracking-tight">Gestionar categorías</h1>
        <p className="mt-2 max-w-2xl text-sm text-mute">
          Cada categoría tiene un responsable. Si lo cambias, recibirá los tickets actuales y futuros.
          Los tickets conservarán su estado y su historial.
        </p>
        <ul className="mt-6 divide-y divide-line rounded-xl border border-line bg-white">
          {equipos.map(equipo => (
            <li key={equipo.id} className="p-5">
              <Asignacion equipo={equipo} responsables={responsables}
                total={contar(grupos, g => g.categoria_id === equipo.id)} />
            </li>
          ))}
        </ul>
      </div>
    </Marco>
  );
}
