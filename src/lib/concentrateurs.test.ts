import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isSansTp, suggestConcentrateur, PAPIER } from "./concentrateurs";

test("Dynalis passe par APGIS", () => assert.equal(suggestConcentrateur("Dynalis"), "APGIS"));
test("Henner Amis = Papier (pas de TP)", () => {
  assert.equal(suggestConcentrateur("HENNER ET AMIS"), "Papier");
  assert.equal(isSansTp({ mutuelle: "Henner Amis", concentrateur: "" }), true);
});
test("concentrateur Papier = pas de TP même si la mutuelle a un TP", () =>
  assert.equal(isSansTp({ mutuelle: "Dynalis", concentrateur: "Papier" }), true));
test("concentrateur TP = paiement mutuelle attendu", () =>
  assert.equal(isSansTp({ mutuelle: "Papiers", concentrateur: "APGIS" }), false));

test("Dynalis en lentilles = Papier (pas de TP)", () => {
  assert.equal(suggestConcentrateur("Dynalis", "lentilles"), PAPIER);
  assert.equal(suggestConcentrateur("Dynalis", "lunettes"), "APGIS");
  assert.equal(isSansTp({ mutuelle: "Dynalis", concentrateur: "APGIS", type_dossier: "lentilles" }), true);
  assert.equal(isSansTp({ mutuelle: "Dynalis", concentrateur: "APGIS", type_dossier: "lunettes" }), false);
});
