// Concentrateur = portail où faire la PEC et suivre le remboursement.
// Il peut différer de la mutuelle du client (ex. Dynalis → APGIS).

export const PAPIER = "Papier";

export const CONCENTRATEURS = [
  "APGIS",
  "SP Santé",
  "Viamedis",
  "Almerys",
  "Oxantis",
  "Isanté",
  "Mercer",
  "Filhet-Allard",
  "Ociane",
  "Korélio",
  "Ameli (CSS)",
  PAPIER,
] as const;

function norm(s: string | null | undefined): string {
  return (s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const RULES: Array<[RegExp, string]> = [
  [/^papiers?$|henner (et )?amis/, PAPIER],
  [/dynalis|apgis/, "APGIS"],
  [/^aon\b|^sp( sante)?$|spsante|sp sante/, "SP Santé"],
  [/viamedis|^generation/, "Viamedis"],
  [/almerys/, "Almerys"],
  [/harmonie|oxantis|^mnt$/, "Oxantis"],
  [/mercer/, "Mercer"],
  [/filhet/, "Filhet-Allard"],
  [/ociane/, "Ociane"],
  [/^isante/, "Isanté"],
  [/^korelio/, "Korélio"],
  [/boissi[eè]re/, "Korélio"],
  [/^(cmu|css)\b/, "Ameli (CSS)"],
];

/** Concentrateur proposé automatiquement à partir de la mutuelle ("" si inconnu). */
export function suggestConcentrateur(mutuelle: string | null | undefined): string {
  const m = norm(mutuelle);
  if (!m) return "";
  for (const [re, c] of RULES) if (re.test(m)) return c;
  return "";
}

/** Pas de tiers payant : le client règle tout, aucun paiement mutuelle attendu. */
export function isSansTp(d: { mutuelle?: string | null; concentrateur?: string | null }): boolean {
  const c = norm(d.concentrateur);
  if (c) return c === "papier" || c === "papiers";
  return suggestConcentrateur(d.mutuelle) === PAPIER;
}
