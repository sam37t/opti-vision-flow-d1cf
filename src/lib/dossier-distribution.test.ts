import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { dossierDistribution, distributionSelection } from "./dossier-distribution";

describe("Répartition des dossiers par statut et mutuelle", () => {
  const dossiers = [
    { status: "a_traiter" as const, mutuelle: "APGIS" },
    { status: "a_traiter" as const, mutuelle: "APGIS" },
    { status: "a_traiter" as const, mutuelle: "DYNALIS" },
    { status: "facture" as const, mutuelle: "DYNALIS" },
  ];
  test("compte séparément les mutuelles pour chaque statut", () => {
    const result = dossierDistribution(dossiers);
    const pending = result.find((group) => group.status === "a_traiter");
    assert.equal(pending?.total, 3);
    assert.deepEqual(pending?.slices.map((slice) => [slice.name, slice.value]), [["APGIS", 2], ["DYNALIS", 1]]);
    assert.equal(result.find((group) => group.status === "facture")?.total, 1);
  });
  test("respecte le filtre de statut", () => {
    assert.deepEqual(dossierDistribution(dossiers, "facture").map((group) => [group.status, group.total]), [["facture", 1]]);
  });
  test("ouvre uniquement les dossiers de la part sélectionnée, dans l’ordre existant", () => {
    assert.deepEqual(distributionSelection(dossiers, "a_traiter", "DYNALIS"), [dossiers[2]]);
    assert.deepEqual(distributionSelection(dossiers, "a_traiter", "APGIS"), dossiers.slice(0, 2));
  });
  test("la sélection retrouve aussi les mutuelles vides ou avec espaces", () => {
    const rows = [
      { status: "a_traiter" as const, mutuelle: null },
      { status: "a_traiter" as const, mutuelle: "" },
      { status: "a_traiter" as const, mutuelle: " Dynalis " },
    ];
    assert.deepEqual(distributionSelection(rows, "a_traiter", "Non renseignée"), rows.slice(0, 2));
    assert.deepEqual(distributionSelection(rows, "a_traiter", "Dynalis"), rows.slice(2));
  });
  test("conserve les dossiers sans mutuelle et les statuts vides", () => {
    const result = dossierDistribution([{ status: "accord_recu", mutuelle: null }]);
    assert.equal(result.find((group) => group.status === "accord_recu")?.slices[0]?.name, "Non renseignée");
    assert.equal(result.find((group) => group.status === "a_traiter")?.total, 0);
  });
});