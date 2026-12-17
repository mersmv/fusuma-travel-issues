import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { Avisos } from "../componentes/avisos.tsx";

export const metadata: Metadata = {
  title: "Nomadia",
  description: "Correos de las agencias, clasificados y asignados a quien debe actuar.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body className="bg-white font-sans text-ink antialiased">
        <Avisos />
        {children}
      </body>
    </html>
  );
}
