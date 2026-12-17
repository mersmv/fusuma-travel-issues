import emails from "../emails.json" with { type: "json" };
import { clasificar } from "../lib/server/clasificar.mts";

const id = process.argv[2] ?? "MAIL-001";
const correo = emails.find((email) => email.id === id);

if (!correo) {
  console.error("Ese identificador no existe en emails.json.");
  process.exitCode = 1;
} else if (!process.env.AI_GATEWAY_API_KEY?.trim()) {
  console.error("Falta AI_GATEWAY_API_KEY en .env.local.");
  process.exitCode = 1;
} else {
  console.log(correo.id, correo.subject);
  try {
    const { resultado, uso } = await clasificar(correo);
    console.log(resultado);
    console.log("Tokens de entrada", uso.inputTokens, "y de salida", uso.outputTokens);
  } catch (error) {
    const estado = error instanceof Error && "statusCode" in error ? error.statusCode : "";
    console.error("No se pudo clasificar el correo.", error instanceof Error ? error.name : "", estado);
    process.exitCode = 1;
  }
}
