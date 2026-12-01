import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { isCashPayment, confirmedSettlementTotal, importedPaymentEvidence } from './cash-payments';

test('Un avoir commercial ne constitue jamais un paiement', () => {
  assert.equal(isCashPayment({ methode: 'avoir_commercial', note: 'Annulation RAC' }), false);
});
test('Les AV importés à tort comme acomptes sont exclus des paiements réels', () => {
  assert.equal(isCashPayment({ methode: 'autre', note: 'Acompte Cosium AV F100001478' }), false);
  assert.equal(isCashPayment({ methode: 'virement', note: 'Banque LCL F100001478' }), true);
});
test('Les avoirs AV ne gonflent pas le total encaissé', () => {
  assert.equal(confirmedSettlementTotal([{ type: 'AV', collected: 3827380 }, { type: 'TPMV', collected: 10157706 }, { type: 'CB', collected: 2958668 }]), 13116374);
});
test('Un import marqué payé par avoir ne prouve pas un encaissement', () => {
  assert.equal(importedPaymentEvidence('x', 'AV'), false);
  assert.equal(importedPaymentEvidence('x', 'Avoir commercial'), false);
  assert.equal(importedPaymentEvidence('x', 'CB'), true);
  assert.equal(importedPaymentEvidence(null, 'CB'), false);
});