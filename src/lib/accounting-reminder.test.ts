import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { accountingReminderPeriod, shouldShowAccountingReminder } from './accounting-reminder';

test('rappel du 1er au 5 du mois en France', () => {
  assert.equal(accountingReminderPeriod(new Date('2026-11-30T23:00:00Z')).active, true);
  assert.equal(accountingReminderPeriod(new Date('2026-12-05T22:59:00Z')).active, true);
  assert.equal(accountingReminderPeriod(new Date('2026-12-05T23:00:00Z')).active, false);
});
test('rappel destiné à Samira, pas aux employés', () => {
  const now = new Date('2026-12-01T15:48:00Z');
  assert.equal(shouldShowAccountingReminder('gerante', now, false), true);
  assert.equal(shouldShowAccountingReminder('employe', now, false), false);
  assert.equal(shouldShowAccountingReminder(null, now, false), false);
});
test('fermeture valable pour la session', () => {
  assert.equal(shouldShowAccountingReminder('gerante', new Date('2026-12-01T15:48:00Z'), true), false);
});
test('période à transmettre : mois précédent, même en janvier', () => {
  assert.equal(accountingReminderPeriod(new Date('2027-01-01T09:00:00Z')).key, '2027-01');
  assert.equal(accountingReminderPeriod(new Date('2027-01-01T09:00:00Z')).label, 'décembre 2026');
});