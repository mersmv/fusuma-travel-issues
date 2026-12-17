export const fechaLegible = (iso: string) =>
  new Intl.DateTimeFormat("es-ES", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));

export const confianzaLegible = (valor: number) =>
  valor.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
