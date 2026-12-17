"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

export function Avisos() {
  const router = useRouter();
  const privada = usePathname() !== "/";

  useEffect(() => {
    if (!privada) return;
    const fuente = new EventSource("/avisos");
    let temporizador: number | undefined;
    let pendiente = false;
    let respaldo: number | undefined;

    // Agrupar avisos de una misma importación y volver a leer con RLS.
    function actualizar() {
      pendiente = true;
      if (document.hidden || temporizador !== undefined) return;
      temporizador = window.setTimeout(() => {
        temporizador = undefined;
        if (document.hidden) return;
        pendiente = false;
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
      if (!document.hidden && (pendiente || fuente.readyState !== EventSource.OPEN)) actualizar();
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      fuente.close();
      window.clearTimeout(temporizador);
      window.clearInterval(respaldo);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [privada, router]);

  return null;
}
