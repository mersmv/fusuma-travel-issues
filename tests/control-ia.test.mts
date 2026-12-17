import test from "node:test";
import assert from "node:assert/strict";
import { altaManual, conReintento, modoIA } from "../lib/server/control-ia.mts";

const datos = { fromName: "  Ana ", fromEmail: "ana@example.com", subject: "Viaje", body: "Cambio" };
test("alta válida y límites del formulario", () => {
  assert.equal(altaManual.parse(datos).fromName, "Ana");
  for (const [campo, max] of Object.entries({ fromName: 120, subject: 250, body: 12000 })) {
    assert.ok(altaManual.safeParse({ ...datos, [campo]: "x".repeat(max) }).success);
    assert.ok(!altaManual.safeParse({ ...datos, [campo]: "x".repeat(max + 1) }).success);
  }
  for (const cambio of [{ fromEmail: "ana@" }, { subject: " " }, { body: "a\0b" }]) {
    assert.ok(!altaManual.safeParse({ ...datos, ...cambio }).success);
  }
});

const pendiente = { version: "v1", categoriaId: null, revisada: false };
test("solo una primera clasificación puede asignar el ticket", () => {
  assert.equal(modoIA(pendiente), "asignar");
  for (const revisada of [true, false]) {
    const asignado = { ...pendiente, categoriaId: "destino", revisada };
    assert.equal(modoIA(asignado), "cambio");
    assert.equal(modoIA(asignado, "v1"), "cambio");
    assert.equal(modoIA(asignado, "v1", true), "consulta");
    assert.equal(modoIA(asignado, "v0", true), "cambio");
  }
});

test("reintenta una sola vez al saturarse el servicio", async () => {
  let intentos = 0;
  const temporal = Object.assign(new Error("ocupado"), { statusCode: 429 });
  const esperar = async () => {};
  assert.equal(await conReintento(async () => {
    if (++intentos === 1) throw temporal;
    return "ok";
  }, esperar), "ok");
  for (const statusCode of [401, 429, 503]) {
    intentos = 0;
    await assert.rejects(conReintento(async () => {
      intentos++;
      throw Object.assign(new Error("fallo"), { statusCode });
    }, esperar));
    assert.equal(intentos, statusCode === 401 ? 1 : 2);
  }
});
