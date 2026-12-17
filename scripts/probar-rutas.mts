import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { cuentas } from "./cuentas.mts";
import { once } from "node:events";
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","3347"],{stdio:["ignore","pipe","inherit"]});
const base = "http://127.0.0.1:3347";
const pedir = (ruta: string, cookie = "") => fetch(base+ruta,{redirect:"manual",headers:{cookie}});
try {
  await Promise.race([once(app.stdout,"data"),once(app,"exit")]);
  await new Promise(resolve=>setTimeout(resolve,2000));
  for (const ruta of ["/admin","/admin/categorias","/tablero","/tickets/123"]) {
    const res = await pedir(ruta,"nomadia_sesion=mercedes");
    assert.equal(res.headers.get("location"),"/");
    console.log(ruta, "sin sesión OK");
  }
  const html = await (await pedir("/")).text();
  const action = html.match(/name="(\$ACTION_ID_[^"]+)"/)?.[1];
  assert.ok(action, "No se encontró el formulario de acceso");
  for (const { codigo, email, password } of cuentas) {
    const data=new FormData();
    data.set(action,""); data.set("email",email); data.set("clave",password);
    const res=await fetch(base,{method:"POST",body:data,redirect:"manual",headers:{origin:base}});
    const destino=codigo==="mercedes"?"/admin":"/tablero";
    assert.equal(res.headers.get("location"),destino);
    const cookie=res.headers.getSetCookie().map(c=>c.split(";")[0]).join("; ");
    const pagina = await pedir(destino,cookie);
    assert.equal(pagina.status,200);
    const contenido = await pagina.text();
    assert.ok(contenido.includes("Cerrar sesión"));
    if (codigo !== "mercedes") assert.ok(!contenido.includes('aria-label="Responsables"'));
    const gestion = await pedir("/admin/categorias",cookie);
    if (destino === "/admin") {
      assert.equal(gestion.status,200);
      assert.equal(((await gestion.text()).match(/<select /g) ?? []).length,4);
    } else {
      assert.equal(gestion.headers.get("location"),"/tablero");
    }
    const enlace = contenido.match(/href="(\/tickets\/[a-f0-9-]+)"/);
    if (codigo === "mercedes") assert.ok(enlace);
    if (enlace) {
      const detalle = await pedir(enlace[1],cookie);
      assert.equal(detalle.status,200);
      assert.ok((await detalle.text()).includes("Volver a la lista"));
    }
    assert.equal((await pedir(destino==="/admin"?"/tablero":"/admin",cookie)).headers.get("location"),destino);
    console.log(codigo, destino, "OK");
  }
} finally { app.kill(); }
