import { isSansTp } from './concentrateurs';
import { isCashPayment } from './cash-payments';

export type CashPart = 'client' | 'mutuelle' | 'securite_sociale';
export const PART_LABELS: Record<CashPart, string> = { client: 'Client', mutuelle: 'Mutuelle', securite_sociale: 'Sécurité sociale' };
export type CashRow = { dossier_id: string; part: string; montant: number; methode: string; note: string; date_paiement?: string };
export type BalanceDossier = { id: string; client_nom: string; client_prenom: string; status: string; type_dossier: string; mutuelle: string; concentrateur: string; montant_devis: number; montant_pec: number | null; montant_ss: number | null; reste_a_charge: number | null; avoir_commercial: number | null; facture_cosium: boolean; facture_client: boolean; facture_cosium_at: string | null; created_at: string; paiement_client_recu: boolean; paiement_recu: boolean };
export type CreditRow = { dossier_id: string; reference: string; facture_reference: string; montant: number; applique_rac: boolean };
export const toCents = (value: number | null | undefined) => Math.round(Number(value ?? 0) * 100);
export function cashTotals(rows: { part: string; montant: number; methode: string; note?: string | null }[]) {
  const total: Record<CashPart, number> = { client: 0, mutuelle: 0, securite_sociale: 0 };
  for (const row of rows) {
    if (!isCashPayment(row)) continue;
    if (row.part === 'client' || row.part === 'mutuelle' || row.part === 'securite_sociale') total[row.part] += toCents(row.montant);
  }
  return total;
}
export function clientExpectedCents(d: { mutuelle?: string | null; concentrateur?: string | null; type_dossier?: string | null; montant_devis: number | null; montant_ss?: number | null; avoir_commercial: number | null; reste_a_charge: number | null }) {
  return Math.max(0, isSansTp(d) ? toCents(d.montant_devis) - toCents(d.montant_ss) - toCents(d.avoir_commercial) : toCents(d.reste_a_charge));
}
export function equilibrationRows(dossiers: BalanceDossier[], payments: CashRow[], credits: CreditRow[], issuedCredits: { kind: string; reference: string; client: string; date: string }[] = []) {
  const normalizeClient = (value: string) => value.replace(/^\d+\s+(?:Mme\.|M\.|Mlle\.)\s*/i, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const sourceCredits = new Map<string, string[]>();
  for (const doc of issuedCredits) {
    if (doc.kind !== 'Avoir') continue;
    const key = normalizeClient(doc.client); const refs = sourceCredits.get(key) ?? []; refs.push(doc.reference); sourceCredits.set(key, refs);
  }
  const byDossier = new Map<string, CashRow[]>();
  for (const p of payments) { const rows = byDossier.get(p.dossier_id) ?? []; rows.push(p); byDossier.set(p.dossier_id, rows); }
  const byCredit = new Map<string, CreditRow[]>();
  for (const c of credits) { const rows = byCredit.get(c.dossier_id) ?? []; rows.push(c); byCredit.set(c.dossier_id, rows); }
  return dossiers.filter(d => d.facture_cosium || d.facture_client || byDossier.get(d.id)?.some(p => p.part === 'securite_sociale')).map(d => {
    const cash = byDossier.get(d.id) ?? []; const avoirs = byCredit.get(d.id) ?? []; const paid = cashTotals(cash);
    const clientDue = d.paiement_client_recu || d.paiement_recu ? 0 : Math.max(0, clientExpectedCents(d) - paid.client);
    const ssExpected = toCents(d.montant_ss); const ssDue = Math.max(0, ssExpected - paid.securite_sociale);
    const confirmedCredit = avoirs.some(a => /^A\d+$/.test(a.reference));
    const sourceCreditReferences = sourceCredits.get(normalizeClient(`${d.client_nom} ${d.client_prenom}`)) ?? [];
    const review = avoirs.length > 0 || toCents(d.avoir_commercial) > 0 || sourceCreditReferences.length > 0;
    const creditState = confirmedCredit ? 'present' : review ? 'a_verifier' : 'sans_avoir';
    const references = [...new Set([...avoirs.map(a => a.facture_reference), ...cash.flatMap(p => p.note.match(/F\d+/g) ?? [])].filter(Boolean))];
    const ssPayments = cash.filter(p => p.part === 'securite_sociale' && isCashPayment(p)).map(p => ({ date: p.date_paiement ?? '', cents: toCents(p.montant) }));
    return { id: d.id, client: `${d.client_nom} ${d.client_prenom}`, type: d.type_dossier, status: d.status, date: d.facture_cosium_at ?? d.created_at.slice(0, 10), references, clientDue, clientPaid: paid.client, credit: toCents(d.avoir_commercial), creditState, ssExpected, ssPaid: paid.securite_sociale, ssDue, ssPayments, sourceCreditReferences };
  });
}
export type EquilibrationRow = ReturnType<typeof equilibrationRows>[number];
export function socialSecurityCollected(rows: EquilibrationRow[], year: string, month: string) {
  const prefix = year + (month === 'all' ? '-' : '-' + month);
  return rows.flatMap(r => r.ssPayments).filter(p => p.date.startsWith(prefix)).reduce((sum, p) => sum + p.cents, 0);
}