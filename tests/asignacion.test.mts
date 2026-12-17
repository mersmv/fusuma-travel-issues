import assert from "node:assert/strict";
import test from "node:test";
import { categoriaPorNombre, convieneRevisar } from "../lib/catalogo.ts";

test("el responsable sale del catálogo, no de un nombre escrito en la llamada", () => {
  assert.equal(categoriaPorNombre("Incidencias en destino")?.responsableId, "irene");
  assert.equal(categoriaPorNombre("Reservas y modificaciones")?.responsableId, "lucia");
  assert.equal(categoriaPorNombre("Facturación y pagos")?.responsableId, "marc");
  assert.equal(categoriaPorNombre("Acceso y soporte técnico")?.responsableId, "dani");
  assert.equal(categoriaPorNombre("Otros"), undefined);
});

test("una confianza baja se puede revisar y no es un fallo del esquema", () => {
  assert.equal(convieneRevisar(0.42), true);
  assert.equal(convieneRevisar(0.7499), true);
  assert.equal(convieneRevisar(0.75), true);
  assert.equal(convieneRevisar(0.75, true), false);
  assert.equal(convieneRevisar(0.42, true), false);
  assert.equal(convieneRevisar(0.7501), false);
  assert.equal(convieneRevisar(0.9), false);
  assert.equal(convieneRevisar(null), false);
});
