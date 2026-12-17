import assert from "node:assert/strict";
import test from "node:test";
import { categoriaPorNombre, convieneRevisar, nombreEquipo } from "../lib/catalogo.ts";

test("el clasificador resuelve categorías sin fijar personas", () => {
  assert.equal(categoriaPorNombre("Reservas y modificaciones")?.id, "reservas");
  assert.equal(categoriaPorNombre("Otros"), undefined);
});

test("el equipo se actualiza al recibir o perder categorías", () => {
  const equipos = [{ nombre: "Reservas" }, { nombre: "Facturación" }];
  assert.equal(nombreEquipo("responsable", equipos), "Facturación · Reservas");
  assert.equal(nombreEquipo("responsable", []), "Sin categorías asignadas");
  assert.equal(nombreEquipo("administrador", []), "Administración");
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
