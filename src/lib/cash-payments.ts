export function isCashPayment(payment: { methode: string; note?: string | null }) {
  return payment.methode !== 'avoir_commercial' && !/^Acompte Cosium AV\b/.test(payment.note ?? '');
}

export function confirmedSettlementTotal(rows: { type: string; collected: number }[]) {
  return rows.filter(row => row.type !== 'AV').reduce((sum, row) => sum + row.collected, 0);
}

export function importedPaymentEvidence(paid: string | null, method: string | null) {
  return (paid ?? '').trim().toLowerCase() === 'x' &&
    !/avoir|^av$/.test((method ?? '').trim().toLowerCase());
}