import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { isCalendarDate } from '@/lib/payment-dates';
import { toast } from 'sonner';

export function DateField({ label, value, onChange, max, compact = false }: {
  label: string;
  value: string | null | undefined;
  onChange: (date: string | null) => Promise<void>;
  max?: string;
  compact?: boolean;
}) {
  const saved = value?.slice(0, 10) ?? '';
  const [draft, setDraft] = useState(saved);
  const [pending, setPending] = useState(false);
  useEffect(() => { setDraft(saved); }, [saved]);
  const save = async (date: string | null) => {
    if (date && (!isCalendarDate(date) || (max && date > max))) {
      toast.error('Saisissez une date valide' + (max ? ', au plus tard aujourd’hui.' : '.'));
      return;
    }
    setPending(true);
    try { await onChange(date); setDraft(date ?? ''); }
    catch (error) { toast.error(error instanceof Error ? error.message : 'La date n’a pas été enregistrée.'); }
    finally { setPending(false); }
  };
  return <div className="space-y-1.5">
    {!compact && <Label className="text-xs text-muted-foreground">{label}</Label>}
    <div className="flex min-w-0 items-center gap-1">
      <Input type="date" aria-label={label} value={draft} max={max} disabled={pending}
        className={compact ? 'h-8 w-[140px] text-xs' : 'h-9 min-w-0 flex-1'}
        onChange={e => setDraft(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void save(draft || null); } }} />
      <Button type="button" variant="outline" size="icon" className="h-8 w-8 shrink-0"
        aria-label={`Enregistrer : ${label}`} title="Enregistrer la date" disabled={pending || draft === saved}
        onClick={() => void save(draft || null)}><Check className="h-4 w-4" /></Button>
      {!compact && <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0"
        aria-label={`Effacer : ${label}`} title="Effacer la date" disabled={pending || !saved}
        onClick={() => void save(null)}><X className="h-4 w-4" /></Button>}
    </div>
  </div>;
}