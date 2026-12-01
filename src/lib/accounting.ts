export type AccountingDocument = { kind: string; reference: string; date: string; client: string; ht: number; ttc: number; balance: number };
export type SettlementSummary = { type: string; count: number; amount: number; credit: number; collected: number };
export type AccountingSnapshot = { asOf: string; sources: string[]; documents: AccountingDocument[]; settlements: SettlementSummary[] };

export type BankMonth = { month: string; in: number; out: number; balance: number };
export type BankYear = { opening: number; closing: number; to: string; months: BankMonth[]; expenses: { label: string; amount: number }[]; income: { label: string; amount: number }[] };
export type BankSnapshot = { years: Record<string, BankYear>; journals: Record<string, { ht: number; ttc: number; vat: number; source: string }> };

export function accountingTotals(documents: AccountingDocument[]) {
  const totals = { ht: 0, ttc: 0, vat: 0, invoices: 0, credits: 0, grossHt: 0, grossTtc: 0, creditHt: 0, creditTtc: 0, invoiceBalance: 0, creditBalance: 0 };
  for (const d of documents) {
    if (d.kind !== 'Facture' && d.kind !== 'Avoir') continue;
    totals.ht += d.ht;
    totals.ttc += d.ttc;
    if (d.kind === 'Facture') {
      totals.invoices++; totals.grossHt += d.ht; totals.grossTtc += d.ttc; totals.invoiceBalance += d.balance;
    } else {
      totals.credits++; totals.creditHt += d.ht; totals.creditTtc += d.ttc; totals.creditBalance += d.balance;
    }
  }
  totals.vat = totals.ttc - totals.ht;
  return totals;
}

export function filterAccounting(documents: AccountingDocument[], year: string, month: string) {
  return documents.filter(d => d.date.startsWith(year + (month === 'all' ? '-' : '-' + month)));
}

export function monthlyAccounting(documents: AccountingDocument[], year: string) {
  return Array.from({ length: 12 }, (_, i) => {
    const month = String(i + 1).padStart(2, '0');
    return { month, label: new Date(2026, i, 1).toLocaleDateString('fr-FR', { month: 'short' }), ...accountingTotals(filterAccounting(documents, year, month)) };
  });
}

export const formatMoney = (cents: number) => (cents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });

export function accountingCsv(documents: AccountingDocument[]) {
  const cell = (value: string) => '"' + value.replace(/"/g, '""') + '"';
  return '\uFEFF' + ['Type;Référence;Date;Client;HT;TVA;TTC;Reste dû', ...documents.map(d => [d.kind, d.reference, d.date, d.client, (d.ht / 100).toFixed(2).replace('.', ','), ((d.ttc - d.ht) / 100).toFixed(2).replace('.', ','), (d.ttc / 100).toFixed(2).replace('.', ','), (d.balance / 100).toFixed(2).replace('.', ',')].map(cell).join(';'))].join('\r\n');
}