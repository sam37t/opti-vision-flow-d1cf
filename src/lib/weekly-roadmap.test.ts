import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildWeeklyRoadmap } from "./weekly-roadmap";

const now = new Date("2026-11-30T08:00:00Z");
const base = { client_nom: "A", client_prenom: "B", mutuelle: "M", montant_pec: 0, reste_a_charge: 0 };
const ago = (d: number) => new Date(now.getTime() - d * 86400000).toISOString();

test("keeps only dossiers inactive more than 4 days, plus flagged ones", () => {
  const rows = buildWeeklyRoadmap([
    { ...base, id: "1", status: "a_traiter", last_status_change_at: ago(2) },
    { ...base, id: "2", status: "a_traiter", last_status_change_at: ago(6) },
    { ...base, id: "3", status: "regle", last_status_change_at: ago(1), appeler_mutuelle: true },
  ], now);
  assert.deepEqual(rows.map((r) => [r.dossier.id, r.category]), [["3", "appeler"], ["2", "a_traiter"]]);
});

test("skips dossiers whose PEC date is still in the future", () => {
  const rows = buildWeeklyRoadmap([
    { ...base, id: "1", status: "a_traiter", last_status_change_at: ago(30), pec_a_demander_le: "2026-12-20" },
    { ...base, id: "2", status: "a_traiter", last_status_change_at: ago(1), pec_a_demander_le: "2026-11-29" },
  ], now);
  assert.deepEqual(rows.map((r) => [r.dossier.id, r.category]), [["2", "pec"]]);
});
