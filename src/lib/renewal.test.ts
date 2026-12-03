import { test } from "node:test";
import { strict as assert } from "node:assert";
import { renewalNote } from "./renewal";

test("la note inclut le montant de la dernière PEC et la date de facturation", () => {
  const n = renewalNote({ montant_pec: 420, facture_cosium_at: "2025-01-15", type_dossier: "lunettes", type_verres: "Progressifs" });
  assert.ok(n.includes("Montant dernière PEC : 420,00 €"));
  assert.ok(n.includes("Date de facturation : 15/01/2025"));
});

test("la note indique Aucune PEC sans montant", () => {
  assert.ok(renewalNote({ montant_pec: null, facture_cosium_at: null, type_dossier: "lentilles", type_verres: null }).includes("Aucune PEC"));
});
