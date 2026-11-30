import { describe, expect, it } from "vitest";
import { buildWeeklyRoadmap } from "./weekly-roadmap";

const now = new Date("2026-11-30T08:00:00Z");
const base = { client_nom: "A", client_prenom: "B", mutuelle: "M", montant_pec: 0, reste_a_charge: 0 };
const ago = (d: number) => new Date(now.getTime() - d * 86400000).toISOString();

describe("buildWeeklyRoadmap", () => {
  it("keeps only dossiers inactive more than 4 days, plus flagged ones", () => {
    const rows = buildWeeklyRoadmap([
      { ...base, id: "1", status: "a_traiter", last_status_change_at: ago(2) },
      { ...base, id: "2", status: "a_traiter", last_status_change_at: ago(6) },
      { ...base, id: "3", status: "regle", last_status_change_at: ago(1), appeler_mutuelle: true },
    ], now);
    expect(rows.map((r) => [r.dossier.id, r.category])).toEqual([["3", "appeler"], ["2", "a_traiter"]]);
  });
  it("skips dossiers whose PEC date is still in the future", () => {
    const rows = buildWeeklyRoadmap([
      { ...base, id: "1", status: "a_traiter", last_status_change_at: ago(30), pec_a_demander_le: "2026-12-20" },
      { ...base, id: "2", status: "a_traiter", last_status_change_at: ago(1), pec_a_demander_le: "2026-11-29" },
    ], now);
    expect(rows.map((r) => [r.dossier.id, r.category])).toEqual([["2", "pec"]]);
  });
});
