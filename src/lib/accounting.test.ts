import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { accountingTotals, filterAccounting, monthlyAccounting } from './accounting';
import type { AccountingDocument } from './accounting';

const documents: AccountingDocument[] = [
  { kind: 'Facture', reference: 'F1', date: '2026-01-08', client: 'Client lunettes', ht: 10000, ttc: 12000, balance: 4000 },
  { kind: 'Avoir', reference: 'A1', date: '2026-01-09', client: 'Client lunettes', ht: -2000, ttc: -2400, balance: -1000 },
  { kind: 'Devis', reference: 'D1', date: '2026-01-08', client: 'Client lunettes', ht: 90000, ttc: 108000, balance: 108000 },
  { kind: 'Facture', reference: 'F2', date: '2026-02-01', client: 'Client lentilles', ht: 5000, ttc: 6000, balance: 0 },
];
test('CA excludes quotes and deducts signed credit notes without discarding a second invoice', () => {
  const totals = accountingTotals(documents);
  assert.equal(totals.ht, 13000); assert.equal(totals.ttc, 15600); assert.equal(totals.invoices, 2); assert.equal(totals.credits, 1);
});
test('VAT uses actual TTC minus HT, net of credits', () => assert.equal(accountingTotals(documents).vat, 2600));
test('Invoice balances and credit balances remain distinct, not bank receipts', () => {
  const t = accountingTotals(documents); assert.equal(t.invoiceBalance, 4000); assert.equal(t.creditBalance, -1000);
});
test('Monthly filtering uses issue dates and preserves credit notes', () => {
  assert.equal(filterAccounting(documents, '2026', '01').length, 3);
  assert.equal(monthlyAccounting(documents, '2026')[0]?.ttc, 9600);
  assert.equal(filterAccounting(documents, '2025', 'all').length, 0);
});