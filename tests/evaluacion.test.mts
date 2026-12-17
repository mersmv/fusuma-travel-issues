import assert from "node:assert/strict";
import test from "node:test";
import { evaluar } from "../lib/evaluacion.ts";

const propuesta = {
  categoriaSugeridaId: "facturacion", categoriaId: "facturacion",
  confianza: 0.75, revisada: true,
};

test("distingue confirmaciones, correcciones y propuestas sin revisar", () => {
  const cambio = { ...propuesta, categoriaId: "destino" };
  const resultado = evaluar([propuesta, cambio, { ...propuesta, revisada: false, confianza: 0 }]);
  assert.equal(resultado.total, 3);
  assert.equal(resultado.media, 0.5);
  assert.equal(resultado.revisadas, 2);
  assert.equal(resultado.confirmadas, 1);
  assert.deepEqual(resultado.corregidas, [cambio]);
  assert.equal(resultado.distribucion.find(c => c.id === "facturacion")?.corregidas, 1);
  assert.equal(resultado.distribucion.find(c => c.id === "destino")?.corregidas, 0);
});

test("excluye las altas sin propuesta de IA y evita dividir por cero", () => {
  const resultado = evaluar([{ ...propuesta, categoriaSugeridaId: null, confianza: null }]);
  assert.equal(resultado.total, 0);
  assert.equal(resultado.media, null);
  assert.equal(resultado.revisadas, 0);
});
