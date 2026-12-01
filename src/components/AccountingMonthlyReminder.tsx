import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { CalendarClock } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { accountingReminderPeriod, shouldShowAccountingReminder } from '@/lib/accounting-reminder';

export function AccountingMonthlyReminder() {
  const { user, role } = useAuth();
  const [open, setOpen] = useState(false);
  const [period, setPeriod] = useState('');
  const [storageKey, setStorageKey] = useState('');

  useEffect(() => {
    if (!user) { setOpen(false); return; }
    const now = new Date();
    const current = accountingReminderPeriod(now);
    const key = `accounting-reminder:${user.id}:${current.key}`;
    let dismissed = false;
    try { dismissed = sessionStorage.getItem(key) === 'seen'; } catch { /* Reminder still works without storage. */ }
    setStorageKey(key);
    setPeriod(current.label);
    setOpen(shouldShowAccountingReminder(role, now, dismissed));
  }, [user?.id, role]);

  const close = () => {
    try { if (storageKey) sessionStorage.setItem(storageKey, 'seen'); } catch { /* Closing remains available. */ }
    setOpen(false);
  };

  return <Dialog open={open} onOpenChange={value => { if (!value) close(); }}>
    <DialogContent className="max-w-md">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2"><CalendarClock className="h-5 w-5 shrink-0 text-primary" />Samira — rappel comptabilité</DialogTitle>
        <DialogDescription>Samira, pensez à transmettre les fichiers de {period} pour mettre à jour la comptabilité et le suivi des dossiers.</DialogDescription>
      </DialogHeader>
      <ul className="list-disc space-y-3 pl-5 text-sm">
        <li>Factures et avoirs Cosium</li>
        <li>Règlements Cosium : clients, mutuelles et Sécurité sociale</li>
        <li>Relevé bancaire LCL</li>
      </ul>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={close}>Plus tard</Button>
        <Button asChild><Link to="/comptabilite" search={{ year: '2026', month: 'all', unit: 'ht', tab: 'overview' }} onClick={close}>Voir la comptabilité</Link></Button>
      </div>
    </DialogContent>
  </Dialog>;
}