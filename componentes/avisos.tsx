"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function Avisos() {
  const router = useRouter();

  useEffect(() => {
    const fuente = new EventSource("/avisos");
    let temporizador: number | undefined;
    let respaldo: number | undefined;

    // Agrupar avisos de una misma importación y volver a leer con RLS.
    function actualizar() {
      if (temporizador !== undefined) return;
      temporizador = window.setTimeout(() => {
        temporizador = undefined;
        router.refresh();
      }, 300);
    }

    fuente.onmessage = () => {
      window.clearInterval(respaldo);
      respaldo = undefined;
      // También al conectar, por los cambios ocurridos durante una desconexión.
      actualizar();
    };
    fuente.onerror = () => {
      if (fuente.readyState === EventSource.CLOSED) actualizar();
      respaldo ??= window.setInterval(actualizar, 30_000);
    };
    const alVolver = () => {
      if (document.visibilityState === "visible") actualizar();
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      fuente.close();
      window.clearTimeout(temporizador);
      window.clearInterval(respaldo);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [router]);

  return null;
}
