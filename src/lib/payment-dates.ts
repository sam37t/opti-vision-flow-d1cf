export function parisDate(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const part = (type: string) => parts.find(p => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function assertPaymentDate(value: string, today = parisDate()) {
  if (!isCalendarDate(value) || value > today) throw new Error('Saisissez une date de paiement valide, au plus tard aujourd’hui.');
  return value;
}

export function settlementDatePatch(date: string | null, dossier: {
  paiement_client_recu: boolean; paiement_client_recu_at: string | null;
  paiement_mutuelle_recu: boolean; paiement_mutuelle_recu_at: string | null;
}) {
  if (date) assertPaymentDate(date);
  return {
    paiement_recu: !!date, paiement_recu_at: date,
    paiement_client_recu: !!date,
    paiement_client_recu_at: date ? (dossier.paiement_client_recu ? dossier.paiement_client_recu_at ?? date : date) : null,
    paiement_mutuelle_recu: !!date,
    paiement_mutuelle_recu_at: date ? (dossier.paiement_mutuelle_recu ? dossier.paiement_mutuelle_recu_at ?? date : date) : null,
  };
}