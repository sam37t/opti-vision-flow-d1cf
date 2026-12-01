import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatMoney as money, type BankSnapshot } from '@/lib/accounting';

const monthLabel = (m: string) => new Date(2026, Number(m) - 1, 1).toLocaleDateString('fr-FR', { month: 'short' });

export function BankTab({ bank, year }: { bank: BankSnapshot; year: string }) {
  const y = bank.years[year];
  if (!y) return <p className="py-12 text-center text-muted-foreground">Aucun relevé bancaire pour {year}.</p>;
  const totalIn = y.months.reduce((s, m) => s + m.in, 0);
  const totalOut = y.months.reduce((s, m) => s + m.out, 0);
  const prev = bank.years[String(Number(year) - 1)];
  const journal = bank.journals[year];
  const prevJournal = bank.journals[String(Number(year) - 1)];
  const maxExp = Math.max(1, ...y.expenses.map(e => e.amount));
  const kpis = [
    { label: 'Solde au ' + y.to, value: y.closing, note: `Début d’année : ${money(y.opening)}` },
    { label: 'Entrées bancaires', value: totalIn, note: prev ? `${year === '2026' ? 'Année précédente' : 'N-1'} : ${money(prev.months.reduce((s, m) => s + m.in, 0))}` : '' },
    { label: 'Sorties bancaires', value: totalOut, note: prev ? `N-1 : ${money(prev.months.reduce((s, m) => s + m.out, 0))}` : '' },
    { label: 'Variation de trésorerie', value: totalIn - totalOut, note: journal ? `CA journal Cosium ${money(journal.ttc)} TTC${prevJournal ? ` (N-1 ${money(prevJournal.ttc)})` : ''}` : '' },
  ];
  return <section className="space-y-6">
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">{kpis.map(k => <div key={k.label} className="rounded-lg border bg-card p-4"><p className="text-sm text-muted-foreground">{k.label}</p><p className={`mt-1 text-2xl font-semibold tabular-nums ${k.value < 0 ? 'text-destructive' : ''}`}>{money(k.value)}</p><p className="mt-1 text-xs text-muted-foreground">{k.note}</p></div>)}</div>
    <div className="rounded-lg border bg-card p-4"><h2 className="text-lg font-semibold">Entrées, sorties et solde mensuel</h2>
      <div className="mt-4 h-64 w-full"><ResponsiveContainer width="100%" height="100%"><ComposedChart data={y.months.map(m => ({ label: monthLabel(m.month), in: m.in / 100, out: m.out / 100, balance: m.balance / 100 }))}><CartesianGrid vertical={false} stroke="var(--border)" /><XAxis dataKey="label" tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} axisLine={false} tickLine={false} /><YAxis width={48} tickFormatter={v => `${Number(v) / 1000}k`} tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} axisLine={false} tickLine={false} /><Tooltip formatter={(v: number) => money(Math.round(v * 100))} contentStyle={{ background: 'var(--card)', borderColor: 'var(--border)', color: 'var(--foreground)' }} /><Bar name="Entrées" dataKey="in" fill="var(--success)" radius={[3, 3, 0, 0]} /><Bar name="Sorties" dataKey="out" fill="var(--destructive)" radius={[3, 3, 0, 0]} /><Line name="Solde fin de mois" dataKey="balance" stroke="var(--primary)" strokeWidth={2} dot={false} /></ComposedChart></ResponsiveContainer></div>
    </div>
    <div className="grid gap-6 lg:grid-cols-2">
      <div><h2 className="mb-3 text-lg font-semibold">Dépenses par poste</h2><ul className="space-y-2">{y.expenses.map(e => <li key={e.label}><div className="flex justify-between gap-3 text-sm"><span className="min-w-0 truncate">{e.label}</span><span className="shrink-0 tabular-nums">{money(e.amount)} · {Math.round(e.amount / totalOut * 100)} %</span></div><div className="mt-1 h-1.5 rounded bg-muted"><div className="h-1.5 rounded bg-destructive/70" style={{ width: `${e.amount / maxExp * 100}%` }} /></div></li>)}</ul></div>
      <div><h2 className="mb-3 text-lg font-semibold">Origine des entrées</h2><ul className="space-y-2">{y.income.map(e => <li key={e.label} className="flex justify-between gap-3 border-b pb-2 text-sm"><span className="min-w-0 truncate">{e.label}</span><span className="shrink-0 tabular-nums">{money(e.amount)}</span></li>)}</ul>
        <div className="mt-4 overflow-x-auto"><table className="w-full text-sm"><thead className="border-b text-xs text-muted-foreground"><tr><th className="p-2 text-left">Mois</th><th className="p-2 text-right">Entrées</th><th className="p-2 text-right">Sorties</th><th className="p-2 text-right">Solde</th></tr></thead><tbody>{y.months.map(m => <tr key={m.month} className="border-b"><td className="p-2">{monthLabel(m.month)}</td><td className="p-2 text-right tabular-nums">{money(m.in)}</td><td className="p-2 text-right tabular-nums">{money(m.out)}</td><td className="p-2 text-right font-semibold tabular-nums">{money(m.balance)}</td></tr>)}</tbody></table></div></div>
    </div>
    <p className="text-xs text-muted-foreground">Source : relevés LCL importés (classement automatique des libellés, à affiner). Les dépenses sont TTC : la TVA déductible et le bénéfice ne sont pas encore calculés.</p>
  </section>;
}
