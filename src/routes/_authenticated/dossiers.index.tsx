import { createFileRoute, Link, useRouterState } from "@tanstack/react-router";
import { rememberListLocation } from "@/lib/last-list-location";
import { compareDossierPriority, daysUnprocessed, sortByDossierPriority } from "@/lib/dossier-priority";
import { distributionSelection } from "@/lib/dossier-distribution";
import { daysSinceDevisSansRetour, daysSinceTransmisNonRegle } from "@/lib/dossier-alerts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { ArrowLeft, AlertOctagon, AlertTriangle, Clock, LayoutGrid, List, Phone, PieChart, Search, X } from "lucide-react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { isCashPayment } from "@/lib/cash-payments";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { amountOrClauses, AMOUNT_SEARCH_HINT } from "@/lib/dossier-search";
import { StatusBadge } from "@/components/StatusBadge";
import { DOSSIER_STATUSES, SELECTABLE_STATUSES, STATUS_LABELS, TERMINAL_STATUSES, type DossierStatus } from "@/lib/dossier-status";

const DossierDistribution = lazy(() => import("@/components/DossierDistribution"));

const searchSchema = z.object({
  status: z.coerce.string().optional(),
  mutuelle: z.coerce.string().optional(),
  from: z.coerce.string().optional(),
  to: z.coerce.string().optional(),
  q: z.coerce.string().optional(),
  probleme: z.coerce.string().optional(),
  appeler: z.coerce.string().optional(),
  view: z.enum(["list", "kanban", "distribution"]).optional(),
  selectionStatus: z.enum(DOSSIER_STATUSES).optional(),
  selectionMutuelle: z.string().optional(),
});

export const Route = createFileRoute("/_authenticated/dossiers/")({
  head: () => ({
    meta: [
      { title: "Dossiers — Optique Suivi" },
      { name: "description", content: "Liste, recherche et suivi des dossiers optiques du cabinet." },
      { property: "og:title", content: "Dossiers — Optique Suivi" },
      { property: "og:description", content: "Liste, recherche et suivi des dossiers optiques du cabinet." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (s) => searchSchema.parse(s),
  component: DossiersPage,
});

function parisDayBounds(date: string, end: boolean): string {
  const [y, m, d] = date.split("-").map(Number);
  const isDST = (() => {
    const jan = new Date(y, 0, 1).getTimezoneOffset();
    const jul = new Date(y, 6, 1).getTimezoneOffset();
    const cur = new Date(y, m - 1, d).getTimezoneOffset();
    return cur < Math.max(jan, jul);
  })();
  const offset = isDST ? "+02:00" : "+01:00";
  return new Date(`${date}T${end ? "23:59:59.999" : "00:00:00.000"}${offset}`).toISOString();
}

type Dossier = {
  id: string;
  client_nom: string;
  client_prenom: string;
  telephone: string;
  mutuelle: string;
  status: DossierStatus;
  montant_devis: number;
  montant_pec: number | null;
  reste_a_charge: number | null;
  remboursement_attendu: number | null;
  probleme: boolean;
  appeler_mutuelle: boolean;
  facture_cosium: boolean;
  transmis_mutuelle: boolean;
  paiement_recu: boolean;
  pec_demande_at: string | null;
  transmis_mutuelle_at: string | null;
  facture_cosium_at: string | null;
  created_at: string;
  updated_at: string;
  last_status_change_at: string;
  type_dossier: string | null;
  pec_a_demander_le: string | null;
  paid_client?: number;
};

// Reste à charge restant = reste à charge − règlements déjà encaissés côté client
function racRestant(d: Dossier): number | null {
  if (d.reste_a_charge == null) return null;
  return Math.max(0, Math.round((Number(d.reste_a_charge) - (Number(d.paid_client) || 0)) * 100) / 100);
}

// Dossier « À traiter » dont la demande de PEC est planifiée dans le futur → à ne pas traiter maintenant
function isPecFuture(d: Dossier): boolean {
  if (!d.pec_a_demander_le || d.status !== "a_traiter") return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return new Date(d.pec_a_demander_le).getTime() > today.getTime();
}

function CallMutuelleBadge() {
  return (
    <span
      className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-pink-300 bg-pink-100 text-pink-700"
      title="Appeler la mutuelle"
      aria-label="Appeler la mutuelle"
    >
      <Phone className="h-3 w-3" />
    </span>
  );
}

function LensBadge() {
  return (
    <span
      className="inline-flex items-center rounded-full border border-red-300 bg-red-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-red-600"
      title="Dossier lentilles"
    >
      LENT
    </span>
  );
}

function isRecentlyUpdated(d: Dossier): boolean {
  if (!d.updated_at) return false;
  const updated = new Date(d.updated_at).getTime();
  const created = new Date(d.created_at).getTime();
  // Évite d'afficher le badge sur les dossiers tout juste créés (création ≈ update)
  if (Math.abs(updated - created) < 60 * 1000) return false;
  return Date.now() - updated < 24 * 3600 * 1000;
}

function RecentBadge({ d, compact }: { d: Dossier; compact?: boolean }) {
  if (!isRecentlyUpdated(d)) return null;
  const cls = compact ? "text-[10px] px-1.5 py-0.5" : "text-xs px-2 py-0.5";
  const size = compact ? "h-3 w-3" : "h-3.5 w-3.5";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-amber-50 font-medium text-amber-700 border border-amber-200 ${cls}`}
      title={`Modifié le ${new Date(d.updated_at).toLocaleString("fr-FR")}`}
    >
      <Clock className={size} /> Modifié récemment
    </span>
  );
}

function UnprocessedBadge({ d }: { d: Dossier }) {
  if (daysSinceDevisSansRetour(d) != null || daysSinceTransmisNonRegle(d) != null) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full border bg-muted px-1.5 py-0.5 text-xs font-medium text-foreground tabular-nums" title="Délai d’attente de l’étape actuelle">
      <Clock className="h-3 w-3" /> {daysUnprocessed(d)} j d’attente
    </span>
  );
}

function alertFactureNonTransmise(d: Dossier): boolean {
  // Facturé mais pas encore transmis à la mutuelle
  return d.status === "facture";
}

function AlertBadges({ d, compact }: { d: Dossier; compact?: boolean }) {
  const a1 = alertFactureNonTransmise(d);
  const daysSansRetour = daysSinceDevisSansRetour(d);
  const daysNonRegle = daysSinceTransmisNonRegle(d);
  if (!a1 && daysSansRetour == null && daysNonRegle == null) return null;
  const cls = compact ? "text-[10px] px-1.5 py-0.5" : "text-xs px-2 py-0.5";
  const size = compact ? "h-3 w-3" : "h-3.5 w-3.5";
  return (
    <div className="flex flex-wrap items-center gap-1">
      {a1 && (
        <span className={`inline-flex items-center gap-1 rounded-full bg-red-600 font-medium text-white ${cls}`} title="Facturé sur Cosium mais non transmis à la mutuelle">
          <AlertOctagon className={size} /> À transmettre
        </span>
      )}
      {daysSansRetour != null && (
        <span className={`inline-flex items-center gap-1 rounded-full bg-red-600 font-medium text-white ${cls}`} title={`Devis envoyé sans retour depuis ${daysSansRetour} jours`}>
          <AlertOctagon className={size} /> {daysSansRetour}j sans retour
        </span>
      )}
      {daysNonRegle != null && (
        <span className={`inline-flex items-center gap-1 rounded-full bg-red-600 font-medium text-white ${cls}`} title={`Transmis à la mutuelle depuis ${daysNonRegle} jours sans règlement`}>
          <AlertOctagon className={size} /> {daysNonRegle}j non réglé
        </span>
      )}
    </div>
  );
}

const REMINDER_META: Partial<Record<DossierStatus, { label: string; tone: string }>> = {
  a_traiter: { label: "À traiter", tone: "bg-amber-100 text-amber-900 border-amber-300" },
  accord_recu: { label: "À facturer", tone: "bg-orange-100 text-orange-900 border-orange-300" },
  facture: { label: "À transmettre", tone: "bg-sky-100 text-sky-900 border-sky-300" },
};

function ReminderBadge({ d, compact }: { d: Dossier; compact?: boolean }) {
  const meta = REMINDER_META[d.status];
  if (!meta) return null;
  const days = Math.floor((Date.now() - new Date(d.last_status_change_at).getTime()) / (24 * 3600 * 1000));
  if (days < 4) return null;
  const cls = compact ? "text-[10px] px-1.5 py-0.5" : "text-xs px-2 py-0.5";
  const size = compact ? "h-3 w-3" : "h-3.5 w-3.5";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border font-medium ${meta.tone} ${cls}`}
      title={`${meta.label} — inactif depuis ${days} jours`}
    >
      <AlertTriangle className={size} /> {meta.label} · {days}j
    </span>
  );
}

const STATUS_RANK: Partial<Record<DossierStatus, number>> = {
  refuse: 10,
  a_traiter: 20,
  devis_envoye: 30,
  en_attente: 40,
  cotation_recue: 50,
  a_modifier: 55,
  accord_recu: 60,
  verres_commandes: 70,
  facture: 80,
  transmis_mutuelle: 90,
  sans_suite_client: 100,
  livre_facture: 105,
  regle: 110,
  pas_de_tp: 110,
};

function dossierRank(d: Dossier): number {
  // Problème — prioritaire sur tout le reste
  if (d.probleme) return 0;
  return STATUS_RANK[d.status] ?? 999;
}

function BillingBadges(_props: { d: Dossier; compact?: boolean }) {
  // Le statut affiche déjà l'état (Facturé / Transmis / Réglé) — on évite le doublon.
  return null;
}


function DossiersPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const qc = useQueryClient();
  const appelerFilterActive = search.appeler?.replace(/["']/g, "") === "1";
  const view = search.view ?? "kanban";
  const setView = (value: "list" | "kanban" | "distribution") =>
    navigate({ search: { ...search, view: value, selectionStatus: undefined, selectionMutuelle: undefined } });
  const listHref = useRouterState({ select: (s) => s.location.href });

  useEffect(() => {
    rememberListLocation(listHref);
  }, [listHref]);


  useEffect(() => {
    const channel = supabase
      .channel("dossiers-list")
      .on("postgres_changes", { event: "*", schema: "public", table: "dossiers" },
        () => qc.invalidateQueries({ queryKey: ["dossiers"] }))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [qc]);


  const { data: dossiers = [], isLoading } = useQuery({
    queryKey: ["dossiers", { status: search.status, mutuelle: search.mutuelle, from: search.from, to: search.to, q: search.q, probleme: search.probleme, appeler: search.appeler }],
    queryFn: async () => {
      let q = supabase.from("dossiers").select("*").order("created_at", { ascending: false });
      if (search.status) q = q.eq("status", search.status as DossierStatus);
      if (search.mutuelle) q = q.eq("mutuelle", search.mutuelle);
      if (search.probleme === "1") q = q.eq("probleme", true);
      if (appelerFilterActive) q = q.eq("appeler_mutuelle", true);
      if (search.from) q = q.gte("created_at", parisDayBounds(search.from, false));
      if (search.to) q = q.lte("created_at", parisDayBounds(search.to, true));
      if (search.q) {
        const amountClauses = amountOrClauses(search.q);
        // Si la saisie est un montant, on ne filtre que sur les montants
        // (la virgule de « 843,37 » casserait la clause or() de PostgREST).
        const clauses =
          amountClauses.length > 0
            ? amountClauses
            : [
                `client_nom.ilike.%${search.q}%`,
                `client_prenom.ilike.%${search.q}%`,
                `telephone.ilike.%${search.q}%`,
              ];
        q = q.or(clauses.join(","));
      }
      const { data, error } = await q;
      if (error) throw error;
      const rows = (data ?? []) as unknown as Dossier[];
      // Règlements déjà encaissés côté client (paiements partiels)
      const { data: paiements } = await (supabase as any)
        .from("dossier_paiements")
        .select("dossier_id, part, montant, methode, note");
      const paid: Record<string, number> = {};
      ((paiements ?? []) as any[]).forEach((p) => {
        if (p.part === "mutuelle" || !isCashPayment(p)) return;
        paid[p.dossier_id] = (paid[p.dossier_id] ?? 0) + (Number(p.montant) || 0);
      });
      return rows.map((d) => ({ ...d, paid_client: paid[d.id] ?? 0 }));
    },
  });

  const sortedDossiers = useMemo(() => {
    const byPriority = Boolean(search.status || search.q?.trim() || search.mutuelle || search.from || search.to || search.probleme || search.appeler);
    const now = Date.now();
    return [...dossiers].sort((a, b) => {
      if (byPriority) return compareDossierPriority(a, b, now);
      if (!!a.appeler_mutuelle !== !!b.appeler_mutuelle) return a.appeler_mutuelle ? -1 : 1;
      const nomA = `${a.client_nom} ${a.client_prenom}`.toLocaleLowerCase("fr-FR");
      const nomB = `${b.client_nom} ${b.client_prenom}`.toLocaleLowerCase("fr-FR");
      return nomA.localeCompare(nomB, "fr-FR");
    });
  }, [dossiers, search.q, search.status, search.mutuelle, search.from, search.to, search.probleme, search.appeler]);

  const appelerMutuelleDossiers = useMemo(
    () => sortedDossiers.filter((d) => d.appeler_mutuelle),
    [sortedDossiers],
  );

  const { data: mutuelles = [] } = useQuery({
    queryKey: ["mutuelles"],
    queryFn: async () => {
      const { data, error } = await supabase.from("mutuelles").select("name").order("name");
      if (error) throw error;
      return data.map((m) => m.name);
    },
  });

  const update = (key: string, value: string | undefined) =>
    navigate({ search: { ...search, [key]: value || undefined } });

  const clearFilters = () => navigate({ search: {} });

  const hasFilters = !!(search.status || search.mutuelle || search.from || search.to || search.q || search.probleme || search.appeler);
  const selectedDossiers = useMemo(() => {
    if (!search.selectionStatus || !search.selectionMutuelle) return null;
    return sortByDossierPriority(
      distributionSelection(sortedDossiers, search.selectionStatus, search.selectionMutuelle),
    );
  }, [sortedDossiers, search.selectionStatus, search.selectionMutuelle]);

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Dossiers</h1>
          <p className="text-sm text-muted-foreground">
            {dossiers.length} dossier{dossiers.length > 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex justify-center">
          <div className="grid grid-cols-3 gap-1 rounded-lg border bg-card p-1 shadow-sm">
            <Button variant={view === "list" ? "secondary" : "ghost"} size="sm" onClick={() => setView("list")} className="gap-1.5 px-6">
              <List className="h-4 w-4" /> Liste
            </Button>
            <Button variant={view === "kanban" ? "secondary" : "ghost"} size="sm" onClick={() => setView("kanban")} className="gap-1.5 px-6">
              <LayoutGrid className="h-4 w-4" /> Kanban
            </Button>
            <Button variant={view === "distribution" ? "secondary" : "ghost"} size="sm" onClick={() => setView("distribution")} className="gap-1.5 px-2 sm:px-6">
              <PieChart className="h-4 w-4" /> Mutuelles
            </Button>
          </div>
        </div>
      </div>

      <div className="space-y-3 rounded-lg border bg-card p-3 sm:p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder={`Nom, prénom, téléphone ou montant (${AMOUNT_SEARCH_HINT})`}
              className="pl-8"
              value={search.q ?? ""}
              onChange={(e) => update("q", e.target.value)}
            />
          </div>
          <Select value={search.status ?? "all"} onValueChange={(v) => update("status", v === "all" ? undefined : v)}>
            <SelectTrigger><SelectValue placeholder="Statut" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous les statuts</SelectItem>
              {SELECTABLE_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>{STATUS_LABELS[s]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={search.mutuelle ?? "all"} onValueChange={(v) => update("mutuelle", v === "all" ? undefined : v)}>
            <SelectTrigger><SelectValue placeholder="Mutuelle" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes mutuelles</SelectItem>
              {mutuelles.map((m) => (
                <SelectItem key={m} value={m}>{m}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex flex-wrap items-center gap-2 lg:col-span-1">
            <Button
              variant={search.probleme === "1" ? "destructive" : "outline"}
              size="sm"
              onClick={() => update("probleme", search.probleme === "1" ? undefined : "1")}
              className="gap-1"
            >
              <AlertOctagon className="h-4 w-4" /> Problèmes
            </Button>
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-1">
                <X className="h-4 w-4" /> Effacer
              </Button>
            )}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1 lg:col-span-2">
            <label className="text-xs text-muted-foreground">Du</label>
            <Input type="date" value={search.from ?? ""} onChange={(e) => update("from", e.target.value)} />
          </div>
          <div className="space-y-1 lg:col-span-2">
            <label className="text-xs text-muted-foreground">Au</label>
            <Input type="date" value={search.to ?? ""} onChange={(e) => update("to", e.target.value)} />
          </div>
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement...</p>
      ) : selectedDossiers ? (
        <section className="space-y-3" aria-label="Dossiers sélectionnés">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">{search.selectionStatus ? STATUS_LABELS[search.selectionStatus] : ""} — {search.selectionMutuelle}</h2>
              <p className="text-sm text-muted-foreground">{selectedDossiers.length} dossier{selectedDossiers.length > 1 ? "s" : ""}</p>
            </div>
            <Button variant="outline" onClick={() => setView("distribution")}><ArrowLeft className="h-4 w-4" /> Retour à la répartition</Button>
          </div>
          <ListView dossiers={selectedDossiers} showDays />
        </section>
      ) : view === "distribution" ? (
        <Suspense fallback={<p className="text-sm text-muted-foreground">Chargement des graphiques…</p>}>
          <DossierDistribution dossiers={dossiers} selectedStatus={search.status} onSelect={(status, mutuelle) =>
            navigate({ search: { ...search, view: "list", selectionStatus: status, selectionMutuelle: mutuelle } })
          } />
        </Suspense>
      ) : view === "list" ? (
        <ListView dossiers={sortedDossiers} showDays={hasFilters} />
      ) : (
        <KanbanView dossiers={sortedDossiers} selectedStatus={search.status} showDays={hasFilters} />
      )}

    </div>
  );
}

function ListView({ dossiers, showDays }: { dossiers: Dossier[]; showDays: boolean }) {
  if (dossiers.length === 0) return <EmptyState />;
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table className="min-w-[980px] w-full text-sm">
        <thead className="bg-muted/50 text-left text-muted-foreground">
          <tr>
            <Th>Client</Th><Th>Mutuelle</Th><Th>Devis</Th><Th>Accordé</Th><Th>Reste à charge</Th><Th>Statut</Th><Th>Créé le</Th>
          </tr>
        </thead>
        <tbody>
          {dossiers.map((d) => {
            const stale =
              !TERMINAL_STATUSES.includes(d.status) &&
              Date.now() - new Date(d.last_status_change_at).getTime() > 48 * 3600 * 1000;
            const gris = isPecFuture(d);
            return (
              <tr key={d.id} className={`border-t hover:bg-accent/50 ${d.appeler_mutuelle ? "bg-pink-50" : d.probleme ? "bg-destructive/5" : ""} ${gris ? "opacity-40" : ""}`}>
                <td className="px-4 py-3">
                  <Link to="/dossiers/$id" params={{ id: d.id }} className="flex items-center gap-2 font-medium hover:underline">
                    {d.probleme && <AlertOctagon className="h-4 w-4 text-destructive" />}
                    <span>{d.client_nom.toUpperCase()} {d.client_prenom}</span>
                    {d.type_dossier === "lentilles" && <LensBadge />}
                  </Link>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    {d.appeler_mutuelle && <CallMutuelleBadge />}
                    <StatusBadge status={d.status} className="text-[10px] px-1.5 py-0" />
                    <BillingBadges d={d} compact />
                    <AlertBadges d={d} compact />
                    {showDays ? <UnprocessedBadge d={d} /> : <ReminderBadge d={d} compact />}
                    <RecentBadge d={d} compact />
                    {gris && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500" title={`Demande de PEC à partir du ${new Date(d.pec_a_demander_le!).toLocaleDateString("fr-FR")}`}>
                        <Clock className="h-3 w-3" /> PEC {new Date(d.pec_a_demander_le!).toLocaleDateString("fr-FR")}
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3">{d.mutuelle || "—"}</td>
                <td className="px-4 py-3 tabular-nums">{Number(d.montant_devis ?? 0).toFixed(2)} €</td>
                <td className="px-4 py-3 tabular-nums">
                  {d.montant_pec != null ? `${Number(d.montant_pec).toFixed(2)} €` : "—"}
                </td>
                <td className="px-4 py-3 tabular-nums">
                  {racRestant(d) != null ? `${racRestant(d)!.toFixed(2)} €` : "—"}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={d.status} />
                    {stale && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                        &gt;48h
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {new Date(d.created_at).toLocaleDateString("fr-FR")}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function KanbanView({ dossiers, selectedStatus, showDays }: { dossiers: Dossier[]; selectedStatus: string | undefined; showDays: boolean }) {
  const statuses = selectedStatus ? [selectedStatus as DossierStatus] : SELECTABLE_STATUSES;
  return (
    <div className="space-y-4">
      <div className={selectedStatus ? "grid gap-3" : "grid gap-3 md:grid-cols-2 xl:grid-cols-4"}>
        {statuses.map((s) => {
          const items = dossiers.filter((d) => d.status === s);
          return (
            <div key={s} className="min-w-0 rounded-lg border bg-card p-3">
              <div className="mb-3 flex items-center justify-between gap-2">
                <StatusBadge status={s} />
                <span className="text-xs font-medium text-muted-foreground">{items.length}</span>
              </div>
              <div className={selectedStatus ? "grid items-start gap-2 sm:grid-cols-2 xl:grid-cols-3" : "space-y-2"}>
                {items.map((d) => (
                  <Link
                    key={d.id}
                    to="/dossiers/$id"
                    params={{ id: d.id }}
                    className={`block rounded-md border p-3 transition-colors hover:bg-accent ${
                      d.appeler_mutuelle ? "border-pink-300 bg-pink-50" : d.probleme ? "border-destructive/40 bg-destructive/5" : "bg-background"
                    } ${isPecFuture(d) ? "opacity-40" : ""}`}
                  >
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-sm font-medium">
                      {d.probleme && <AlertOctagon className="h-3.5 w-3.5 shrink-0 text-destructive" />}
                      {d.appeler_mutuelle && <CallMutuelleBadge />}
                      <span className="min-w-0 max-w-full break-words">{d.client_nom.toUpperCase()} {d.client_prenom}</span>
                      {d.type_dossier === "lentilles" && <LensBadge />}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">{d.mutuelle || "—"}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-1"><StatusBadge status={d.status} className="text-[10px] px-1.5 py-0" /><BillingBadges d={d} compact /><AlertBadges d={d} compact />{showDays ? <UnprocessedBadge d={d} /> : <ReminderBadge d={d} compact />}<RecentBadge d={d} compact /></div>
                    <div className="mt-1 space-y-0.5 text-xs tabular-nums">
                      <div>Devis : <span className="font-medium">{Number(d.montant_devis ?? 0).toFixed(2)} €</span></div>
                      {d.montant_pec != null && <div>Accordé : <span className="font-medium">{Number(d.montant_pec).toFixed(2)} €</span></div>}
                      {racRestant(d) != null && <div>Reste à charge : <span className="font-medium">{racRestant(d)!.toFixed(2)} €</span></div>}
                    </div>
                  </Link>
                ))}
                {items.length === 0 && (
                  <p className="px-1 py-3 text-xs text-muted-foreground">Aucun dossier</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return <th className="px-4 py-2.5 text-xs font-medium uppercase tracking-wide">{children}</th>;
}

function EmptyState() {
  return (
    <div className="rounded-xl border border-dashed bg-card p-10 text-center">
      <p className="text-sm text-muted-foreground">Aucun dossier trouvé pour ces critères.</p>
      <Link to="/dossiers/new">
        <Button className="mt-4">Créer un dossier</Button>
      </Link>
    </div>
  );
}
