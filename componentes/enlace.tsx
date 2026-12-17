"use client";

import Link, { useLinkStatus } from "next/link";
import type { ComponentProps } from "react";

function Progreso() {
  const { pending } = useLinkStatus();
  return pending ? <span role="status" className="progreso-ruta"><span className="sr-only">Cargando…</span></span> : null;
}

export default function Enlace({ children, ...props }: ComponentProps<typeof Link>) {
  return <Link {...props}>{children}<Progreso /></Link>;
}
