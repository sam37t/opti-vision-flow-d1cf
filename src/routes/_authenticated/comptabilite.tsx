import { createFileRoute, Link, useRouter } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { BarChart3, Download, Receipt, Landmark, Percent, TrendingUp, ArrowUpRight, AlertTriangle, Search, CalendarDays, Wallet } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BankTab } from '@/components/accounting/BankTab';
import { EquilibrationTab } from '@/components/accounting/EquilibrationTab';
import { confirmedSettlementTotal } from '@/lib/cash-payments';
import { getAccounting } from '@/lib/accounting.functions';
import { accountingTotals, filterAccounting, monthlyAccounting, formatMoney as money, accountingCsv } from '@/lib/accounting';

const accountingQuery = queryOptions({ queryKey: ['accounting-cosium-snapshot', 'equilibration-ss-v1'], queryFn: () => getAccounting(), staleTime: 60_000 });
const searchSchema = z.object({ year: z.string().regex(/^\d{4}$/).catch('2026'), month: z.string().regex(/^(all|0[1-9]|1[0-2])$/).catch('all'), unit: z.enum(['ht', 'ttc']).catch('ht'), tab: z.enum(['overview', 'sales', 'payments', 'vat', 'bank', 'equilibration']).catch('overview') });

export const Route = createFileRoute('/_authenticated/comptabilite')({
  validateSearch: (input: Record<string, unknown>) => searchSchema.parse(input),
  loader: ({ context }) => context.queryClient.ensureQueryData(accountingQuery),
  head: () => ({ meta: [
    { title: 'Comptabilité & pilotage — OptiVision · Optic House' },
    { name: 'description', content: 'Suivi comptable Optic House : ventes nettes, avoirs, évolution mensuelle, règlements et TVA collectée.' },
    { property: 'og:title', content: 'Comptabilité & pilotage — Optic House' },
    { property: 'og:description', content: 'Situation des ventes, règlements et TVA collectée dans OptiVision.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: AccountingPage,
  errorComponent: AccountingError,
  notFoundComponent: () => <p>Suivi comptable introuvable.</p>,
  pendingComponent: () => <p className="py-12 text-center text-muted-foreground">Chargement des chiffres comptables…</p>,
});

function AccountingError() {
  const router = useRouter();
  return <section className="py-12 text-center"><h1 className="text-xl font-semibold">Chiffres comptables indisponibles</h1><p className="my-4 text-muted-foreground">Vérifiez votre connexion et votre accès à l’équipe.</p><Button onClick={() => router.invalidate()}>Réessayer</Button></section>;
}

function AccountingPage() {
  const { data } = useSuspenseQuery(accountingQuery);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('all');
  const [page, setPage] = useState(1);
  const { year, month, unit, tab } = search;
  const change = (next: Partial<typeof search>) => { setPage(1); void navigate({ search: prev => ({ ...prev, ...next }) }); };
  const documents = useMemo(() => filterAccounting(data.documents, year, month), [data, year, month]);
  const totals = accountingTotals(documents);
  const months = monthlyAccounting(data.documents, year);
  const monthNumber = Number(month);
  const previous = month === 'all' ? null : months[monthNumber - 2];
  const delta = previous && previous[unit] > 0 ? (totals[unit] - previous[unit]) / previous[unit] * 100 : null;
  const allTotals = accountingTotals(data.documents);
  const settlementTotal = confirmedSettlementTotal(data.settlements);
  const filtered = documents.filter(d => (kind === 'all' || d.kind === kind) && `${d.client} ${d.reference}`.toLocaleLowerCase('fr').includes(query.toLocaleLowerCase('fr'))).sort((a, b) => b.date.localeCompare(a.date) || a.reference.localeCompare(b.reference));
  const pages = Math.max(1, Math.ceil(filtered.length / 20));
  const visible = filtered.slice((Math.min(page, pages) - 1) * 20, Math.min(page, pages) * 20);
  const years = [...new Set([...data.documents.map(d => d.date.slice(0, 4)), ...Object.keys(data.bank?.years ?? {})])].sort();
  const exportData = () => {
    const url = URL.createObjectURL(new Blob([accountingCsv(tab === 'sales' ? filtered : documents)], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `OptiVision-comptabilite-${year}-${month}.csv`; a.click(); URL.revokeObjectURL(url);
  };

  return <div className="space-y-6">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div><p className="mb-1 text-xs font-semibold uppercase text-muted-foreground">OPTIC HOUSE / PILOTAGE</p><h1 className="flex items-center gap-3 text-2xl font-semibold"><BarChart3 className="h-6 w-6 text-primary" />Comptabilité</h1><p className="mt-2 text-sm text-muted-foreground">Ventes, règlements et fiscalité · Situation au 1er décembre 2026</p></div>
      <Button variant="outline" onClick={exportData} className="gap-2"><Download className="h-4 w-4" />Exporter les ventes</Button>
    </header>

    <div className="flex flex-wrap items-center justify-between gap-3 border-y py-3">
      <div className="flex flex-wrap items-center gap-2"><CalendarDays className="h-4 w-4 text-muted-foreground" />
        <select aria-label="Année comptable" value={year} onChange={e => change({ year: e.target.value, month: 'all' })} className="h-9 rounded-md border bg-card px-3 text-sm">{years.map(y => <option key={y}>{y}</option>)}</select>
        <select aria-label="Mois comptable" value={month} onChange={e => change({ month: e.target.value })} className="h-9 rounded-md border bg-card px-3 text-sm"><option value="all">Année entière</option>{months.map(m => <option key={m.month} value={m.month}>{new Date(2026, Number(m.month) - 1, 1).toLocaleDateString('fr-FR', { month: 'long' })}</option>)}</select>
      </div>
      <div className="flex gap-1 rounded-md border bg-card p-1">{(['ht', 'ttc'] as const).map(u => <Button key={u} size="sm" variant={unit === u ? 'default' : 'ghost'} onClick={() => change({ unit: u })}>{u.toUpperCase()}</Button>)}</div>
    </div>

    <div className="flex gap-1 overflow-x-auto border-b pb-2">{([{ id: 'overview', label: 'Vue d’ensemble', icon: BarChart3 }, { id: 'sales', label: 'Ventes & avoirs', icon: Receipt }, { id: 'payments', label: 'Règlements', icon: Landmark }, { id: 'equilibration', label: 'Équilibrage', icon: Receipt }, { id: 'vat', label: 'TVA', icon: Percent }, { id: 'bank', label: 'Trésorerie', icon: Wallet }] as const).map(t => <Button key={t.id} variant={tab === t.id ? 'default' : 'ghost'} onClick={() => change({ tab: t.id })} className="shrink-0 gap-2"><t.icon className="h-4 w-4" />{t.label}</Button>)}</div>

    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"><span>Source : exports Cosium du 01/12/2026 · Factures du 08/01 au 30/11/2026</span><span className="font-medium text-primary">Instantané · pas de synchronisation automatique</span></div>

    {(tab === 'overview' || tab === 'sales' || tab === 'vat') && <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Metric title={`CA net ${unit.toUpperCase()}`} value={money(totals[unit])} icon={TrendingUp} note={delta === null ? 'Factures − avoirs · hors devis' : `${delta > 0 ? '+' : ''}${delta.toFixed(1)} % par rapport au mois précédent`} />
      <Metric title={`Ventes brutes ${unit.toUpperCase()}`} value={money(unit === 'ht' ? totals.grossHt : totals.grossTtc)} icon={Receipt} note={`${totals.invoices} factures émises`} />
      <Metric title={`Avoirs ${unit.toUpperCase()}`} value={money(unit === 'ht' ? totals.creditHt : totals.creditTtc)} icon={ArrowUpRight} note={`${totals.credits} avoirs · déduits du CA`} />
      <Metric title="TVA collectée nette" value={money(totals.vat)} icon={Percent} note="TVA facturée − TVA des avoirs" />
    </div>}

    {tab === 'overview' && <>
      <section className="grid gap-8 border-b pb-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-w-0"><h2 className="text-lg font-semibold">Évolution des ventes</h2><div className="mt-2 flex flex-wrap gap-4 text-xs text-muted-foreground"><span className="flex items-center gap-1.5"><span className="h-2 w-2 bg-primary" />CA net {unit.toUpperCase()}</span><span className="flex items-center gap-1.5"><span className="h-2 w-2 bg-accent" />Avoirs déduits</span></div>
          <div className="mt-4 h-64 w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={months.map(m => ({ ...m, net: m[unit] / 100, avoirs: -(unit === 'ht' ? m.creditHt : m.creditTtc) / 100 }))} onClick={state => { const selected = state?.activePayload?.[0]?.payload?.month; if (typeof selected === 'string') change({ month: selected, tab: 'sales' }); }}><CartesianGrid vertical={false} stroke="var(--border)" /><XAxis dataKey="label" tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} axisLine={false} tickLine={false} /><YAxis width={48} tickFormatter={v => `${Number(v) / 1000}k`} tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} axisLine={false} tickLine={false} /><Tooltip formatter={(value: number) => money(Math.round(value * 100))} contentStyle={{ background: 'var(--card)', borderColor: 'var(--border)', color: 'var(--foreground)' }} /><Bar name="CA net" dataKey="net" fill="var(--primary)" radius={[3, 3, 0, 0]} cursor="pointer" /><Bar name="Avoirs" dataKey="avoirs" fill="var(--accent)" radius={[3, 3, 0, 0]} cursor="pointer" /></BarChart></ResponsiveContainer></div>
        </div>
        <div className="space-y-5"><h2 className="text-lg font-semibold">À garder en vue</h2><div className="border-l-2 border-accent pl-4"><p className="text-sm text-muted-foreground">Reste dû sur factures · période sélectionnée</p><p className="mt-1 text-2xl font-semibold tabular-nums">{money(totals.invoiceBalance)}</p><p className="mt-1 text-xs text-muted-foreground">Crédits restant sur avoirs : {money(totals.creditBalance)}. Rapprochement à effectuer avant compensation.</p></div><div className="border-l-2 border-success pl-4"><p className="text-sm text-muted-foreground">Encaissements Cosium hors avoirs AV</p><p className="mt-1 text-2xl font-semibold tabular-nums">{money(settlementTotal)}</p><p className="mt-1 text-xs text-muted-foreground">AV exclus : les avoirs ne sont pas des encaissements. Ne constitue pas un solde bancaire.</p></div><Link to="/factures"><Button variant="outline" className="w-full gap-2">Suivi des paiements dossiers<ArrowUpRight className="h-4 w-4" /></Button></Link></div>
      </section>
      <section><h2 className="mb-3 text-lg font-semibold">Lecture mensuelle</h2><div className="overflow-x-auto"><table className="w-full text-sm"><thead className="border-b text-xs text-muted-foreground"><tr><th className="p-3 text-left">Mois</th><th className="p-3 text-right">Factures {unit.toUpperCase()}</th><th className="p-3 text-right">Avoirs {unit.toUpperCase()}</th><th className="p-3 text-right">CA net {unit.toUpperCase()}</th><th className="p-3 text-right">TVA</th></tr></thead><tbody>{months.map(m => <tr key={m.month} className="border-b hover:bg-muted/50"><td className="p-2"><Button variant="ghost" size="sm" onClick={() => change({ month: m.month, tab: 'sales' })}>{m.label}<ArrowUpRight className="ml-2 h-3 w-3" /></Button></td><td className="whitespace-nowrap p-3 text-right tabular-nums">{money(unit === 'ht' ? m.grossHt : m.grossTtc)}</td><td className="whitespace-nowrap p-3 text-right tabular-nums text-muted-foreground">{money(unit === 'ht' ? m.creditHt : m.creditTtc)}</td><td className="whitespace-nowrap p-3 text-right font-semibold tabular-nums">{money(m[unit])}</td><td className="whitespace-nowrap p-3 text-right tabular-nums">{money(m.vat)}</td></tr>)}</tbody></table></div></section>
    </>}

    {tab === 'sales' && <section className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Pièces de la période <span className="text-sm font-normal text-muted-foreground">· {filtered.length}</span></h2><div className="flex flex-wrap gap-2"><div className="relative"><Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input aria-label="Rechercher une pièce" placeholder="Client ou référence…" value={query} onChange={e => { setQuery(e.target.value); setPage(1); }} className="pl-9" /></div><select aria-label="Type de pièce" value={kind} onChange={e => { setKind(e.target.value); setPage(1); }} className="rounded-md border bg-card px-3 text-sm"><option value="all">Toutes les pièces</option><option>Facture</option><option>Avoir</option></select></div></div><div className="overflow-x-auto"><table className="w-full text-sm"><thead className="border-b text-xs text-muted-foreground"><tr>{['Date', 'Pièce', 'Client', 'HT', 'TVA', 'TTC', 'Reste dû'].map((h, i) => <th key={h} className={`p-3 ${i > 2 ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr></thead><tbody>{visible.map(d => <tr key={d.reference} className="border-b hover:bg-muted/50"><td className="whitespace-nowrap p-3">{new Date(d.date + 'T12:00:00').toLocaleDateString('fr-FR')}</td><td className="whitespace-nowrap p-3"><span className={d.kind === 'Avoir' ? 'text-destructive' : 'text-primary'}>{d.reference}</span><span className="block text-xs text-muted-foreground">{d.kind}</span></td><td className="min-w-44 p-3">{d.client}</td>{[d.ht, d.ttc - d.ht, d.ttc, d.balance].map((v, i) => <td key={i} className="whitespace-nowrap p-3 text-right tabular-nums">{money(v)}</td>)}</tr>)}</tbody></table>{visible.length === 0 && <p className="py-12 text-center text-muted-foreground">Aucune pièce pour cette sélection.</p>}</div><div className="flex items-center justify-between"><span className="text-xs text-muted-foreground">Page {Math.min(page, pages)} sur {pages}</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Précédent</Button><Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(p => p + 1)}>Suivant</Button></div></div><p className="text-xs text-muted-foreground">Type lunettes / lentilles et ventilation client / mutuelle absents de cet export : aucune attribution automatique.</p></section>}

    {tab === 'payments' && <section className="space-y-5"><div><h2 className="text-lg font-semibold">Récapitulatif des règlements Cosium</h2><p className="mt-1 text-sm text-muted-foreground">Export complet du 01/12/2026 · indépendant du filtre mensuel des ventes.</p></div><div className="overflow-x-auto"><table className="w-full text-sm"><thead className="border-b text-xs text-muted-foreground"><tr>{['Type', 'Lignes', 'Montant Cosium', 'Crédit', 'Encaissés Cosium'].map((h, i) => <th key={h} className={`p-3 ${i ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr></thead><tbody>{data.settlements.map(s => <tr key={s.type} className="border-b"><td className="p-3 font-medium">{({ AV: 'Avoirs imputés (AV) · hors paiements', CB: 'Carte bancaire', CHQ: 'Chèque', 'CHQ-D': 'Chèque différé', ESP: 'Espèces', PNFC: 'PNFC · libellé Cosium', TPMV: 'Tiers payant mutuelle', TPSV: 'Tiers payant Sécurité sociale', VIR: 'Virement' } as Record<string, string>)[s.type]}</td><td className="p-3 text-right">{s.count}</td>{[s.amount, s.credit, s.collected].map((v, i) => <td key={i} className="whitespace-nowrap p-3 text-right tabular-nums">{money(v)}</td>)}</tr>)}</tbody><tfoot className="border-t bg-muted/50 font-semibold"><tr><td className="p-3">Total affiché par Cosium</td><td className="p-3 text-right">{data.settlements.reduce((a, s) => a + s.count, 0)}</td>{['amount', 'credit', 'collected'].map(k => <td key={k} className="whitespace-nowrap p-3 text-right tabular-nums">{money(data.settlements.reduce((a, s) => a + s[k as 'amount' | 'credit' | 'collected'], 0))}</td>)}</tr></tfoot></table></div><p className="font-semibold">Encaissements hors avoirs AV : {money(settlementTotal)}</p><div className="flex gap-3 rounded-md border border-warning/50 bg-warning/10 p-4"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" /><div className="space-y-2 text-sm"><p className="font-semibold">Avoirs : séparés des encaissements</p><p>Le détail AV totalise 69 280,86 €, mais le récapitulatif indique 38 273,80 € dans « Encaissés » et 7 266,74 € dans « Montant ». Les AV annulent le reste à charge : ce ne sont ni des acomptes clients ni des encaissements. Ils sont exclus du total encaissé ci-dessous.</p><p>Le tableau par date de votre capture totalise 144 148,97 €, différent des 172 456,03 € du total brut Cosium. Aucune équivalence bancaire n’est donc validée.</p></div></div></section>}

    {tab === 'equilibration' && <EquilibrationTab rows={data.equilibration ?? []} pendingSs={data.socialSecurityReview ?? []} year={year} month={month} />}
    {tab === 'bank' && (data.bank ? <BankTab bank={data.bank} year={year} /> : <p className="py-12 text-center text-muted-foreground">Relevés bancaires indisponibles.</p>)}
    {tab === 'vat' && <section className="space-y-6"><h2 className="text-lg font-semibold">TVA sur les ventes</h2><div className="grid gap-6 md:grid-cols-2"><dl className="space-y-3 border-y py-4">{[['TVA des factures', totals.grossTtc - totals.grossHt], ['TVA des avoirs', totals.creditTtc - totals.creditHt], ['TVA collectée nette', totals.vat]].map(([label, v]) => <div key={label} className="flex flex-wrap justify-between gap-2"><dt className="text-sm">{label}</dt><dd className="font-semibold tabular-nums">{money(Number(v))}</dd></div>)}</dl><div className="border-l-2 border-accent pl-4"><p className="font-semibold">TVA à payer : non disponible</p><p className="mt-2 text-sm text-muted-foreground">Les achats et leur TVA déductible ne sont pas fournis. La TVA collectée n’est pas la TVA à reverser. Les dates d’exigibilité et le régime déclaratif restent à confirmer avec votre comptable.</p></div></div><p className="text-sm text-muted-foreground">Calcul sur les montants réels exportés : TTC − HT, avoirs inclus. Aucun taux uniforme supposé.</p><div className="border-t pt-5"><h3 className="font-semibold">Rentabilité et trésorerie disponible</h3><p className="mt-2 text-sm text-muted-foreground">Bénéfice, marge réelle et solde bancaire non calculables sans achats, charges, salaires et relevés bancaires.</p></div></section>}

    <footer className="border-t pt-4 text-xs text-muted-foreground">{allTotals.invoices} factures et {allTotals.credits} avoirs dans la source · devis exclus du CA · aucun dossier ni règlement OptiVision modifié.</footer>
  </div>;
}

function Metric({ title, value, note, icon: Icon }: { title: string; value: string; note: string; icon: typeof Receipt }) {
  return <article className="rounded-md border bg-card p-4"><div className="flex items-center justify-between gap-2"><h2 className="text-sm font-medium text-muted-foreground">{title}</h2><Icon className="h-4 w-4 shrink-0 text-primary" /></div><p className="mt-3 break-words text-2xl font-semibold tabular-nums">{value}</p><p className="mt-2 text-xs text-muted-foreground">{note}</p></article>;
}