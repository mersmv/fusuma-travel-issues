import { entrar } from "../lib/server/acciones.ts";
import { leerUsuario } from "../lib/server/sesion.ts";
import { redirect } from "next/navigation";

const avisos: Record<string, string> = {
  clave: "No se pudo acceder. Comprueba tus datos y que tengas un perfil asignado.",
};

export default async function Inicio({
  searchParams,
}: {
  searchParams: Promise<{ aviso?: string }>;
}) {
  const usuario = await leerUsuario();
  if (usuario?.rol === "administrador") redirect("/admin");
  if (usuario) redirect("/tablero");

  const { aviso } = await searchParams;
  const texto = aviso ? avisos[aviso] : undefined;

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-2">
      <section className="relative hidden min-h-[630px] overflow-hidden bg-rail lg:block">
        <p className="relative z-10 flex items-center gap-2 px-10 pt-10 text-[25px] font-extrabold tracking-[-1.2px]">
          <img src="/marca/nomadia.svg" alt="" className="h-8 w-8" />
          <span>Nomadia<span className="text-brand">.</span></span>
        </p>
        <h1 className="relative z-10 mt-10 max-w-sm px-10 text-[33px] leading-[1.13] font-bold tracking-[-1.2px]">
          Tu equipo de soporte, en un mismo lugar.
        </h1>
        <img src="/marca/paisaje.svg" alt="" className="absolute bottom-0 w-full" />
      </section>
      <section className="flex flex-col justify-center px-6 py-16 lg:px-14">
        <p className="mb-8 flex items-center gap-2 text-2xl font-extrabold lg:hidden">
          <img src="/marca/nomadia.svg" alt="" className="h-8 w-8" />
          <span>Nomadia<span className="text-brand">.</span></span>
        </p>
        <h2 className="text-[27px] font-bold tracking-[-0.6px]">Iniciar sesión</h2>
        <p className="mt-2 text-sm text-mute">Accede con tu cuenta del equipo de soporte.</p>
        {texto ? (
          <p className="mt-4 rounded-xl bg-[#fff5e7] px-4 py-3 text-sm text-[#864919]" role="alert">
            {texto}
          </p>
        ) : null}
        <form action={entrar} className="mt-8">
          <label className="mb-5 block text-xs font-semibold text-[#656a81]" htmlFor="email">
            Correo electrónico
            <input id="email" name="email" type="email" autoComplete="username" required
              className="mt-2 h-[41px] w-full rounded-lg border border-[#dddfea] px-3 text-sm font-normal" />
          </label>
          <label className="block text-xs font-semibold text-[#656a81]" htmlFor="clave">
            Contraseña
            <input
              id="clave"
              name="clave"
              type="password"
              autoComplete="current-password"
              required
              className="mt-2 h-[41px] w-full rounded-lg border border-[#dddfea] px-3 text-sm font-normal"
            />
          </label>
          <button type="submit" className="mt-6 h-11 w-full rounded-lg bg-brand text-sm font-semibold text-white">Entrar</button>
        </form>
      </section>
    </div>
  );
}

