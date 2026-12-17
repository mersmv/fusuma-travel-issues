import { readFileSync } from "node:fs";
import { z } from "zod";

const cuenta = z.object({
  codigo: z.string().min(1),
  email: z.email(),
  password: z.string().min(1),
});

export const cuentas = z.array(cuenta).length(5).parse(
  JSON.parse(readFileSync(".env.cuentas.local", "utf8")),
);
