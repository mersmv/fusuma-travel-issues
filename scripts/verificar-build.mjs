import { existsSync } from "node:fs";

const archivos = ["app/layout.tsx", "app/page.tsx"];
const faltan = archivos.filter((ruta) => !existsSync(ruta));

console.log("Directorio de compilación:", process.cwd());
console.log("Commit de Vercel:", process.env.VERCEL_GIT_COMMIT_SHA ?? "no disponible");

if (faltan.length) {
  console.error("Faltan archivos de Next.js:", faltan.join(", "));
  console.error("Comprueba el commit y que Root Directory apunte a la raíz del repositorio.");
  process.exitCode = 1;
}
