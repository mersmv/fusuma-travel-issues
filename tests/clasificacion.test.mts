import assert from "node:assert/strict";
import test from "node:test";
import { esquema } from "../lib/server/clasificar.mts";

const ejemplo = {
  categoria: "Incidencias en destino",
  confianza: 0.9,
  motivo: "El hotel debe facilitar una habitación adaptada.",
};

test("acepta una clasificación completa y los extremos de confianza", () => {
  for (const confianza of [0, 0.42, 0.7499, 0.75, 0.83, 0.9, 1]) {
    assert.equal(esquema.parse({ ...ejemplo, confianza }).confianza, confianza);
  }
});

test("rechaza datos que no se deben guardar en el ticket", () => {
  for (const cambio of [
    { categoria: "Otros" },
    { confianza: -0.1 },
    { confianza: 1.1 },
    { confianza: "0.5" },
    { motivo: "   " },
    { motivo: undefined },
  ]) {
    assert.equal(esquema.safeParse({ ...ejemplo, ...cambio }).success, false);
  }
});
