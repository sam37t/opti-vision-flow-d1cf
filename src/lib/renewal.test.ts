import { describe, it, expect } from "vitest";
import { renewalNote } from "./renewal";

describe("renewalNote", () => {
  it("inclut le montant de la dernière PEC et la date de facturation", () => {
    const n = renewalNote({ montant_pec: 420, facture_cosium_at: "2025-01-15", type_dossier: "lunettes", type_verres: "Progressifs" });
    expect(n).toContain("Montant dernière PEC : 420,00 €");
    expect(n).toContain("Date de facturation : 15/01/2025");
  });
  it("indique Aucune PEC sans montant", () => {
    expect(renewalNote({ montant_pec: null, facture_cosium_at: null, type_dossier: "lentilles", type_verres: null })).toContain("Aucune PEC");
  });
});
