import Link from "./enlace.tsx";

type Props = { lista: boolean; tableroHref: string; listaHref: string };

export function SelectorVista({ lista, tableroHref, listaHref }: Props) {
  return (
    <nav aria-label="Vista de tickets" className="selector-vista ml-auto flex">
      <Link href={tableroHref} aria-current={!lista ? "page" : undefined}>
        <svg aria-hidden="true" viewBox="0 0 16 16" fill="currentColor">
          <path d="M1 2h4v12H1zM6 2h4v8H6zM11 2h4v10h-4z"/>
        </svg>
        Tablero
      </Link>
      <Link href={listaHref} aria-current={lista ? "page" : undefined}>
        <svg aria-hidden="true" viewBox="0 0 16 16" fill="currentColor">
          <path d="M1 2h14v2H1zM1 7h14v2H1zM1 12h14v2H1z"/>
        </svg>
        Lista
      </Link>
    </nav>
  );
}
