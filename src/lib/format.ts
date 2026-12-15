export function formatFcfa(value: number | null | undefined) {
  const amount = Number.isFinite(value) ? Number(value) : 0;
  return `${new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 0,
  }).format(amount)} FCFA`;
}

export function formatDateFr(value: string) {
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Ouagadougou",
  }).format(new Date(value));
}

export function normalizePhone(value: string) {
  return value.replace(/[\s.-]/g, "");
}
