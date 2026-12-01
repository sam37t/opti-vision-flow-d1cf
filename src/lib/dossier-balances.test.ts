import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { cashTotals, clientExpectedCents, equilibrationRows, socialSecurityCollected, type BalanceDossier } from './dossier-balances';

test('Les 9 et 11 centimes de Sécurité sociale ne deviennent pas des paiements client ou mutuelle', () => {
  assert.deepEqual(cashTotals([{ part: 'securite_sociale', montant: 0.09, methode: 'virement' }, { part: 'securite_sociale', montant: 0.11, methode: 'virement' }]), { client: 0, mutuelle: 0, securite_sociale: 20 });
});
test('Une annulation TPSV reste signée, sans inventer un encaissement', () => {
  assert.equal(cashTotals([{ part: 'securite_sociale', montant: 0.09, methode: 'virement' }, { part: 'securite_sociale', montant: -0.09, methode: 'virement' }]).securite_sociale, 0);
});
test('Papier supprime la part mutuelle, pas un TP Sécurité sociale réellement présent', () => {
  assert.equal(clientExpectedCents({ concentrateur: 'Papier', montant_devis: 200, montant_ss: 0.09, avoir_commercial: 100, reste_a_charge: 99.91 }), 9991);
});
const dossier: BalanceDossier = { id: 'd1', client_nom: 'Client', client_prenom: 'Test', status: 'facture', type_dossier: 'lunettes', mutuelle: 'Mercer', concentrateur: 'Mercer', montant_devis: 200, montant_ss: 0.11, montant_pec: 100, reste_a_charge: 99.89, avoir_commercial: 0, facture_cosium: true, facture_client: false, facture_cosium_at: '2026-01-01', created_at: '2026-01-01', paiement_client_recu: false, paiement_recu: false };
test('Un reste client sans avoir émis est repéré sans déduire de TVA anticipée', () => {
  const row = equilibrationRows([dossier], [], [])[0]; assert.ok(row);
  assert.equal(row.creditState, 'sans_avoir'); assert.equal(row.clientDue, 9989); assert.equal(row.ssDue, 11);
});
test('Une imputation AV sans référence A confirmée reste à vérifier, jamais à créer une deuxième fois', () => {
  const row = equilibrationRows([dossier], [], [{ dossier_id: 'd1', reference: 'AV:F1', facture_reference: 'F1', montant: 10, applique_rac: true }])[0]; assert.ok(row);
  assert.equal(row.creditState, 'a_verifier');
});
test('Les encaissements SS de 2026 comptent même sur un dossier ancien sans case facture', () => {
  const rows = equilibrationRows([{ ...dossier, facture_cosium: false, facture_cosium_at: null, created_at: '2025-12-01' }], [{ dossier_id: 'd1', part: 'securite_sociale', montant: 0.09, methode: 'virement', note: 'Cosium TPSV F1', date_paiement: '2026-01-09' }], []);
  assert.equal(rows.length, 1); assert.equal(socialSecurityCollected(rows, '2026', 'all'), 9); assert.equal(socialSecurityCollected(rows, '2025', 'all'), 0);
});
test('Un avoir Cosium non encore affecté bloque une nouvelle création aveugle pour le même client', () => {
  const row = equilibrationRows([dossier], [], [], [{ kind: 'Avoir', reference: 'A123', client: '100001 Mme. CLIENT TEST', date: '2026-01-02' }])[0]; assert.ok(row);
  assert.equal(row.creditState, 'a_verifier'); assert.deepEqual(row.sourceCreditReferences, ['A123']); assert.equal(row.clientDue, 9989);
});