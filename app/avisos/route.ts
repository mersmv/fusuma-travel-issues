import { sesion } from "../../lib/server/sesion.ts";

export const maxDuration = 300;

// El navegador recibe eventos SSE. Las cookies HttpOnly y el token de
// Supabase se usan exclusivamente en el servidor.
export async function GET(request: Request) {
  const db = await sesion();
  const { data: { user }, error } = await db.auth.getUser();
  if (error || !user) return new Response(null, { status: 401 });
  const { data: { session } } = await db.auth.getSession();
  if (!session) return new Response(null, { status: 401 });
  await db.realtime.setAuth(session.access_token);

  const canal = db.channel(`mesa:${user.id}`, { config: { private: true } });
  const encoder = new TextEncoder();
  let cerrar: (cancelado?: boolean) => void;
  const alDesconectar = () => cerrar();
  const stream = new ReadableStream<Uint8Array>({
    start(control) {
      let cerrado = false;
      const enviar = (texto: string) => {
        if (!cerrado) control.enqueue(encoder.encode(texto + "\n\n"));
      };
      const pulso = setInterval(() => enviar(": pulso"), 20_000);
      // Renovar la sesión antes del límite de ejecución del servidor.
      const limite = setTimeout(() => cerrar(), 240_000);
      cerrar = (cancelado = false) => {
        if (cerrado) return;
        cerrado = true;
        clearInterval(pulso);
        clearTimeout(limite);
        request.signal.removeEventListener("abort", alDesconectar);
        if (!cancelado) control.close();
        void db.removeChannel(canal).finally(() => db.realtime.disconnect());
      };
      if (request.signal.aborted) return cerrar();
      request.signal.addEventListener("abort", alDesconectar, { once: true });
      enviar("retry: 3000");
      canal.on("broadcast", { event: "actualizar" }, () => enviar("data: cambio"))
        .subscribe(estado => {
          if (estado === "SUBSCRIBED") enviar("data: conectado");
          else cerrar();
        });
    },
    cancel() { cerrar(true); },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "private, no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
