// Concentrateur = portail où faire la PEC et suivre le remboursement.
// Il peut différer de la mutuelle du client (ex. Dynalis → APGIS).

export const PAPIER = "Papier";

export const CONCENTRATEURS = [
  "Actil",
  "APGIS",
  "SP Santé",
  "Viamedis",
  "Génération",
  "Almerys",
  "Isanté",
  "Mercer",
  "Filhet-Allard",
  "Ociane",
  "Korélio",
  "Ameli (CSS)",
  PAPIER,
] as const;

/** Shared catalogue plus historical selection, without case-only duplicates. */
export function concentrateurOptions(names: readonly string[], value = ""): string[] {
  const unique = new Map<string, string>();
  for (const name of [...names, value]) {
    const trimmed = name.trim();
    if (trimmed && !unique.has(trimmed.toLocaleLowerCase("fr"))) unique.set(trimmed.toLocaleLowerCase("fr"), trimmed);
  }
  return [...unique.values()].sort((a, b) => a.localeCompare(b, "fr"));
}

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
  // Oxantis a été remplacé par Viamedis.
  [/harmonie|oxantis|^mnt$/, "Viamedis"],
  [/mercer/, "Mercer"],
  [/filhet/, "Filhet-Allard"],
  [/ociane/, "Ociane"],
  [/^isante/, "Isanté"],
  [/^korelio/, "Korélio"],
  [/boissi[eè]re/, "Korélio"],
  [/^(cmu|css)\b/, "Ameli (CSS)"],
];

/** Concentrateur proposé automatiquement à partir de la mutuelle ("" si inconnu). */
export function suggestConcentrateur(mutuelle: string | null | undefined, typeDossier?: string | null): string {
  const m = norm(mutuelle);
  if (!m) return "";
  // Dynalis ne fait pas de tiers payant en lentilles : le client avance les frais.
  if (typeDossier === "lentilles" && /dynalis/.test(m)) return PAPIER;
  for (const [re, c] of RULES) if (re.test(m)) return c;
  return "";
}

/** Pas de tiers payant : le client règle tout, aucun paiement mutuelle attendu. */
export function isSansTp(d: { mutuelle?: string | null; concentrateur?: string | null; type_dossier?: string | null }): boolean {
  if (d.type_dossier === "lentilles" && /dynalis/.test(norm(d.mutuelle))) return true;
  const c = norm(d.concentrateur);
  if (c) return c === "papier" || c === "papiers";
  return suggestConcentrateur(d.mutuelle, d.type_dossier) === PAPIER;
}
