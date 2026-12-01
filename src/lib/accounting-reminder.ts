export function accountingReminderPeriod(now: Date) {
  const parts = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const value = (type: string) => parts.find(part => part.type === type)?.value ?? '';
  const day = Number(value('day'));
  const previous = new Date(Date.UTC(Number(value('year')), Number(value('month')) - 2, 1));
  return {
    active: day >= 1 && day <= 5,
    key: `${value('year')}-${value('month')}`,
    label: new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(previous),
  };
}

export function shouldShowAccountingReminder(role: string | null, now: Date, dismissed: boolean) {
  return role === 'gerante' && accountingReminderPeriod(now).active && !dismissed;
}