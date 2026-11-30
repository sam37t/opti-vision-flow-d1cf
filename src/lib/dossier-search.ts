// Recherche par montant dans les zones de recherche des dossiers.
// « 417 » trouve 417,00 à 417,99 ; « 417,9 » trouve 417,90 à 417,99 ;
// « 417,91 » trouve 417,91 ; « 100-200 » trouve la plage. Accepte €, espaces, virgule ou point.
// Le montant est cherché sur : devis, accordé (PEC) et reste à charge.
// Un numéro de téléphone (commence par 0, 6 chiffres ou plus) n'est jamais lu comme un montant.

export const AMOUNT_COLUMNS = ["montant_devis", "montant_pec", "reste_a_charge"] as const;

export type AmountFields = {
  montant_devis?: number | string | null;
  montant_pec?: number | string | null;
  reste_a_charge?: number | string | null;
};

// Intervalle [min, max[ en centimes pour éviter les erreurs d'arrondi.
export type AmountQuery = { minCents: number; maxCents: number };

function clean(raw: string): string {
  return raw.trim().replace(/[\s\u00a0\u202f]/g, "").replace(/€/g, "").replace(/eur$/i, "");
}

function bounds(raw: string): AmountQuery | null {
  const m = raw.match(/^(\d+)(?:[.,](\d{0,2}))?$/);
  if (!m) return null;
  const ent = Number(m[1]);
  const dec = m[2] ?? "";
  if (dec.length === 2) {
    const c = ent * 100 + Number(dec);
    return { minCents: c, maxCents: c + 1 };
  }
  if (dec.length === 1) {
    const c = ent * 100 + Number(dec) * 10;
    return { minCents: c, maxCents: c + 10 };
  }
  return { minCents: ent * 100, maxCents: ent * 100 + 100 };
}

function looksLikePhone(t: string): boolean {
  return /^0\d{5,}$/.test(t) || /^\+\d+$/.test(t);
}

// Renvoie null si la saisie n'est pas un montant (nom, téléphone, etc.)
export function parseAmountQuery(q: string): AmountQuery | null {
  const t = clean(q);
  if (!t || looksLikePhone(t)) return null;
  const range = t.match(/^(\d+(?:[.,]\d{0,2})?)[-–](\d+(?:[.,]\d{0,2})?)$/);
  if (range) {
    const a = bounds(range[1] ?? "");
    const b = bounds(range[2] ?? "");
    if (!a || !b) return null;
    const lo = Math.min(a.minCents, b.minCents);
    const hi = Math.max(a.minCents, b.minCents);
    // Bornes incluses : « 100-200 » contient 200,00
    return { minCents: lo, maxCents: hi + 1 };
  }
  return bounds(t);
}

function toCents(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

// Filtre côté client (Accueil, Factures, Archives)
export function matchesAmountQuery(d: AmountFields, q: string): boolean {
  const p = parseAmountQuery(q);
  if (!p) return false;
  return AMOUNT_COLUMNS.some((col) => {
    const c = toCents(d[col]);
    return c != null && c >= p.minCents && c < p.maxCents;
  });
}

// Clauses PostgREST à ajouter au `or(...)` de la recherche (page Dossiers)
export function amountOrClauses(q: string): string[] {
  const p = parseAmountQuery(q);
  if (!p) return [];
  const min = (p.minCents / 100).toFixed(2);
  const max = (p.maxCents / 100).toFixed(2);
  return AMOUNT_COLUMNS.map((col) => `and(${col}.gte.${min},${col}.lt.${max})`);
}

export const AMOUNT_SEARCH_HINT = "ex : 417, 417,91 ou 100-200";
