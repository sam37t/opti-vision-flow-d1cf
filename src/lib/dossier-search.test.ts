import { test } from "node:test";
import { strict as assert } from "node:assert";
import { matchesAmountQuery, parseAmountQuery } from "./dossier-search";

const d = { montant_devis: 453, montant_pec: 417.91, reste_a_charge: 0 };

test("un entier trouve les montants avec centimes", () => {
  assert.equal(matchesAmountQuery(d, "417"), true);
});
test("saisie partielle des centimes", () => {
  assert.equal(matchesAmountQuery(d, "417,9"), true);
  assert.equal(matchesAmountQuery(d, "417,8"), false);
});
test("montant exact avec virgule, point ou €", () => {
  assert.equal(matchesAmountQuery(d, "417,91"), true);
  assert.equal(matchesAmountQuery(d, "417.91 €"), true);
  assert.equal(matchesAmountQuery(d, "417,92"), false);
});
test("plage incluant ses bornes", () => {
  assert.equal(matchesAmountQuery(d, "400-417,91"), true);
  assert.equal(matchesAmountQuery({ montant_devis: 200 }, "100-200"), true);
});
test("milliers avec espace", () => {
  assert.equal(matchesAmountQuery({ montant_devis: 1422.8 }, "1 422,80"), true);
});
test("un téléphone n'est pas un montant", () => {
  assert.equal(parseAmountQuery("06 12 34 56 78"), null);
  assert.equal(parseAmountQuery("Dupont"), null);
});
