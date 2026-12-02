import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { assertPaymentDate, isCalendarDate, parisDate, settlementDatePatch } from './payment-dates';

test('Les paiements utilisent le jour français, même après minuit en été', () => {
  assert.equal(parisDate(new Date('2026-06-01T22:30:00Z')), '2026-06-02');
});
test('Une date incomplète ou impossible ne doit pas être enregistrée', () => {
  assert.equal(isCalendarDate('2026-02-30'), false);
  assert.equal(isCalendarDate('2026-12'), false);
  assert.equal(isCalendarDate('2026-12-02'), true);
});
test('Une date de paiement future est refusée', () => {
  assert.throws(() => assertPaymentDate('2026-12-03', '2026-12-02'));
  assert.equal(assertPaymentDate('2026-12-01', '2026-12-02'), '2026-12-01');
});
test('Confirmer le règlement ne remplace pas les dates client et mutuelle déjà confirmées', () => {
  const patch = settlementDatePatch('2026-11-30', { paiement_client_recu: true, paiement_client_recu_at: '2026-10-12', paiement_mutuelle_recu: true, paiement_mutuelle_recu_at: '2026-11-28' });
  assert.equal(patch.paiement_recu_at, '2026-11-30');
  assert.equal(patch.paiement_client_recu_at, '2026-10-12');
  assert.equal(patch.paiement_mutuelle_recu_at, '2026-11-28');
});