export type RenewalSource = {
  montant_pec: number | null;
  facture_cosium_at: string | null;
  type_dossier: string | null;
  type_verres: string | null;
};

function frDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

/** Note pré-remplie d'un dossier de renouvellement (dernière PEC + date de facturation). */
export function renewalNote(src: RenewalSource): string {
  const pec = src.montant_pec && src.montant_pec > 0
    ? `${src.montant_pec.toFixed(2).replace(".", ",")} €`
    : "Aucune PEC";
  const fact = src.facture_cosium_at ? frDate(src.facture_cosium_at) : "non facturé";
  const equip = src.type_dossier === "lentilles" ? "Lentilles" : src.type_dossier === "autre" ? "Autre" : "Lunettes";
  const verres = src.type_verres ? ` (${src.type_verres})` : "";
  return [
    "Renouvellement du dossier précédent :",
    `• Montant dernière PEC : ${pec}`,
    `• Date de facturation : ${fact}`,
    `• Équipement précédent : ${equip}${verres}`,
  ].join("\n");
}
