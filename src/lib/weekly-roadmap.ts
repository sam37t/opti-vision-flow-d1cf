import { isSansTp } from "./concentrateurs";

export interface RoadmapDossier {
  id: string;
  client_nom: string | null;
  client_prenom: string | null;
  mutuelle: string | null;
  concentrateur?: string | null;
  status: string;
  last_status_change_at: string;
  montant_pec: number | null;
  reste_a_charge: number | null;
  appeler_mutuelle?: boolean | null;
  pec_a_demander_le?: string | null;
}

export type RoadmapCategory = "appeler" | "pec" | "a_traiter" | "accord" | "facture";

export const ROADMAP_CATEGORIES: Record<RoadmapCategory, { label: string; priority: string; action: string }> = {
  appeler: { label: "Appeler la mutuelle", priority: "URGENT", action: "Appeler la mutuelle" },
  pec: { label: "PEC à demander (date atteinte)", priority: "PRIORITAIRE", action: "Envoyer la demande de PEC" },
  a_traiter: { label: "À traiter (> 4 jours)", priority: "ÉLEVÉ", action: "Faire le devis / la PEC" },
  accord: { label: "Accordés non facturés (> 4 jours)", priority: "À FACTURER", action: "Facturer" },
  facture: { label: "Facturés non transmis (> 4 jours)", priority: "À TRANSMETTRE", action: "Transmettre à la mutuelle" },
};

export interface RoadmapRow {
  dossier: RoadmapDossier;
  category: RoadmapCategory;
  days: number;
}

const DAY = 24 * 3600 * 1000;
const ORDER: RoadmapCategory[] = ["appeler", "pec", "a_traiter", "accord", "facture"];

/** Each dossier appears once, in its most urgent category; oldest first inside a category. */
export function buildWeeklyRoadmap(dossiers: RoadmapDossier[], now: Date = new Date()): RoadmapRow[] {
  const today = now.toISOString().slice(0, 10);
  const rows: RoadmapRow[] = [];
  for (const d of dossiers) {
    const days = Math.floor((now.getTime() - new Date(d.last_status_change_at).getTime()) / DAY);
    const stale = days > 4;
    let category: RoadmapCategory | null = null;
    if (d.appeler_mutuelle) category = "appeler";
    else if (d.status === "a_traiter" && d.pec_a_demander_le && d.pec_a_demander_le <= today) category = "pec";
    else if (d.status === "a_traiter" && d.pec_a_demander_le && d.pec_a_demander_le > today) category = null;
    else if (d.status === "a_traiter" && stale) category = "a_traiter";
    else if (d.status === "accord_recu" && stale) category = "accord";
    else if (d.status === "facture" && stale && !isSansTp(d)) category = "facture";
    if (category) rows.push({ dossier: d, category, days });
  }
  return rows.sort((a, b) => ORDER.indexOf(a.category) - ORDER.indexOf(b.category) || b.days - a.days);
}

const money = (n: number | null) => (n ? n.toFixed(2).replace(".", ",") : "0,00");

export function roadmapToCsv(rows: RoadmapRow[], statusLabel: (s: string) => string): string {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const header = ["Priorité", "Catégorie", "Client", "Mutuelle", "Statut", "Jours d'attente", "Part mutuelle (€)", "Reste à charge (€)", "Action à mener", "Fait"];
  const lines = rows.map((r) => {
    const c = ROADMAP_CATEGORIES[r.category];
    return [c.priority, c.label, `${(r.dossier.client_nom ?? "").toUpperCase()} ${r.dossier.client_prenom ?? ""}`.trim(), r.dossier.mutuelle ?? "", statusLabel(r.dossier.status), String(r.days), money(r.dossier.montant_pec), money(r.dossier.reste_a_charge), c.action, ""].map(esc).join(";");
  });
  return "\uFEFF" + [header.map(esc).join(";"), ...lines].join("\r\n");
}
