import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { rememberListLocation, getListLocation, forgetListLocation } from "@/lib/last-list-location";
import { matchesAmountQuery, AMOUNT_SEARCH_HINT } from "@/lib/dossier-search";

const HOME_SEARCH_KEY = "optic-house:home-search";
import { AlertOctagon, AlertTriangle, FolderKanban, TrendingUp, Wallet, Receipt, BadgeEuro, Search, X, Files, FileText, Phone } from "lucide-react";
import { isSansTp } from "@/lib/concentrateurs";
import { isCashPayment } from "@/lib/cash-payments";
import { clientExpectedCents } from "@/lib/dossier-balances";
import { supabase } from "@/integrations/supabase/client";
import { DOSSIER_STATUSES, STATUS_LABELS, type DossierStatus } from "@/lib/dossier-status";
import { StatusBadge } from "@/components/StatusBadge";
import { WeeklyRoadmap } from "@/components/WeeklyRoadmap";

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({ meta: [{"title": "Tableau de bord — Optique Suivi"}, {"name": "description", "content": "Tableau de bord OptiVision : dossiers, retards et paiements de l’équipe Optic House."}, {"property": "og:title", "content": "Tableau de bord — Optique Suivi"}, {"property": "og:description", "content": "Tableau de bord OptiVision : dossiers, retards et paiements de l’équipe Optic House."}, {"property": "og:type", "content": "website"}, {"name": "twitter:card", "content": "summary"}] }),
  component: Dashboard,
});

type DateField = "created_at" | "facture_cosium_at";

function Dashboard() {
  const qc = useQueryClient();

  const { data: dossiers = [], isLoading } = useQuery({
    queryKey: ["dossiers-dashboard"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dossiers")
        .select("id, client_nom, client_prenom, mutuelle, concentrateur, status, montant_devis, montant_pec, montant_ss, reste_a_charge, avoir_commercial, probleme, last_status_change_at, created_at, facture_cosium, facture_cosium_at, facture_client, transmis_mutuelle, paiement_client_recu, paiement_mutuelle_recu, paiement_recu, type_dossier, pec_a_demander_le, appeler_mutuelle")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  // Règlements déjà encaissés côté client (déduits du reste à charge)
  const { data: paidByDossier = { client: {}, mutuelle: {}, ss: {} } } = useQuery({
    queryKey: ["paiements-par-part-dashboard", "ss-v1"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("dossier_paiements")
        .select("dossier_id, part, montant, methode, note");
      if (error) throw error;
      const paid: Record<string, number> = {};
      const mutuelle: Record<string, number> = {};
      const ss: Record<string, number> = {};
      ((data ?? []) as any[]).forEach((p) => {
        if (!isCashPayment(p)) return;
        const target = p.part === "client" ? paid : p.part === "mutuelle" ? mutuelle : p.part === "securite_sociale" ? ss : null;
        if (target) target[p.dossier_id] = (target[p.dossier_id] ?? 0) + (Number(p.montant) || 0);
      });
      return { client: paid, mutuelle, ss };
    },
  });

  const paidClientByDossier = paidByDossier.client;

  useEffect(() => {
    const channel = supabase
      .channel("dossiers-dashboard-rt")
      .on("postgres_changes", { event: "*", schema: "public", table: "dossiers" },
        () => qc.invalidateQueries({ queryKey: ["dossiers-dashboard"] }))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [qc]);

  const counts = DOSSIER_STATUSES.reduce<Record<DossierStatus, number>>((acc, s) => {
    acc[s] = dossiers.filter((d) => d.status === s).length;
    return acc;
  }, {} as Record<DossierStatus, number>);

  const ACTIFS_STATUSES: DossierStatus[] = [
    "a_traiter",
    "devis_envoye",
    "en_attente",
    "cotation_recue",
    "accord_recu",
  ];

  const now = Date.now();
  const stale = dossiers.filter(
    (d) =>
      ACTIFS_STATUSES.includes(d.status as DossierStatus) &&
      now - new Date(d.last_status_change_at).getTime() > 48 * 3600 * 1000,
  );


  const problemes = dossiers.filter((d) => d.probleme);

  const actifs = dossiers.filter(
    (d) => ACTIFS_STATUSES.includes(d.status as DossierStatus),
  );

  const totalActifs = actifs.length;
  const totalDossiersAll = dossiers.length;

  // Factures réellement émises et non encore réglées (aligné avec /factures)
  const facturesEnAttente = dossiers.filter(
    (d) =>
      !d.paiement_recu &&
      (d.facture_cosium || d.facture_client || d.transmis_mutuelle),
  );
  const computeDue = (d: typeof dossiers[number]) => {
    const isLentilles = d.type_dossier === "lentilles";
    const pec = Number(d.montant_pec) || 0;
    const rac = Number(d.reste_a_charge) || 0;
    const avoir = Number(d.avoir_commercial) || 0;
    const sansTp = isSansTp(d);
    const mutuelleExpected = sansTp ? 0 : pec;
    const mutuelleDue = sansTp || d.paiement_mutuelle_recu ? 0 : Math.max(0, mutuelleExpected - (paidByDossier.mutuelle[d.id] ?? 0));
    const clientExpected = clientExpectedCents(d) / 100;
    const clientDue = d.paiement_client_recu ? 0 : Math.max(0, clientExpected - (paidClientByDossier[d.id] ?? 0));
    const ssExpected = Number(d.montant_ss) || 0;
    const ssDue = Math.max(0, Math.round((ssExpected - (paidByDossier.ss[d.id] ?? 0)) * 100) / 100);
    return { mutuelleExpected, mutuelleDue, clientExpected, clientDue, ssExpected, ssDue };
  };
  const totalFacture = facturesEnAttente.reduce((s, d) => {
    const due = computeDue(d);
    return s + due.mutuelleExpected + due.clientExpected + due.ssExpected;
  }, 0);
  const totalEnAttente = facturesEnAttente.reduce((s, d) => {
    const due = computeDue(d);
    return s + due.mutuelleDue + due.clientDue + due.ssDue;
  }, 0);

  const totalDevisAll = dossiers.reduce((s, d) => s + (Number(d.montant_devis) || 0), 0);
  const totalAccorde = actifs.reduce((s, d) => s + (Number(d.montant_pec) || 0), 0);
  const totalRAC = actifs.reduce(
    (s, d) => s + Math.max(0, (Number(d.reste_a_charge) || 0) - (paidClientByDossier[d.id] ?? 0)),
    0,
  );
  const totalEncaisse = dossiers
    .filter((d) => d.status === "regle")
    .reduce((s, d) => s + (Number(d.montant_pec) || 0), 0);
  const fmt = (n: number) => `${n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

  // ---- Filtres / recherche ----
  const [query, setQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<DossierStatus | "">("");
  const [filterMutuelle, setFilterMutuelle] = useState("");
  const [dateField, setDateField] = useState<DateField>("created_at");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [restored, setRestored] = useState(false);

  // Restaure la recherche de l'accueil (retour depuis une fiche dossier)
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(HOME_SEARCH_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        setQuery(s.query ?? "");
        setFilterStatus(s.filterStatus ?? "");
        setFilterMutuelle(s.filterMutuelle ?? "");
        setDateField(s.dateField ?? "created_at");
        setDateFrom(s.dateFrom ?? "");
        setDateTo(s.dateTo ?? "");
      }
    } catch { /* ignore */ }
    setRestored(true);
  }, []);

  useEffect(() => {
    if (!restored) return;
    const active = Boolean(query || filterStatus || filterMutuelle || dateFrom || dateTo);
    try {
      if (active) {
        sessionStorage.setItem(HOME_SEARCH_KEY, JSON.stringify({ query, filterStatus, filterMutuelle, dateField, dateFrom, dateTo }));
        rememberListLocation("/");
      } else {
        sessionStorage.removeItem(HOME_SEARCH_KEY);
        if (getListLocation() === "/") forgetListLocation();
      }
    } catch { /* ignore */ }
  }, [restored, query, filterStatus, filterMutuelle, dateField, dateFrom, dateTo]);

  const mutuelles = useMemo(() => {
    const set = new Set<string>();
    dossiers.forEach((d) => { if (d.mutuelle) set.add(d.mutuelle); });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "fr"));
  }, [dossiers]);

  const hasFilters = Boolean(query || filterStatus || filterMutuelle || dateFrom || dateTo);
  const filtered = useMemo(() => {
    if (!hasFilters) return [];
    const q = query.trim().toLowerCase();
    const from = dateFrom ? new Date(dateFrom).getTime() : null;
    const to = dateTo ? new Date(dateTo).getTime() + 24 * 3600 * 1000 - 1 : null;
    return dossiers
      .filter((d) => {
        if (filterStatus && d.status !== filterStatus) return false;
        if (filterMutuelle && d.mutuelle !== filterMutuelle) return false;
        if (q) {
          const name = `${d.client_nom ?? ""} ${d.client_prenom ?? ""}`.toLowerCase();
          if (!name.includes(q) && !matchesAmountQuery(d, query)) return false;
        }
        if (from !== null || to !== null) {
          const raw = (d as Record<string, unknown>)[dateField] as string | null | undefined;
          if (!raw) return false;
          const t = new Date(raw).getTime();
          if (from !== null && t < from) return false;
          if (to !== null && t > to) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Filtre par statut : les dossiers les plus anciens sans traitement d'abord
        if (filterStatus) {
          const refA = a.last_status_change_at || a.created_at;
          const refB = b.last_status_change_at || b.created_at;
          const dA = refA ? Math.floor((Date.now() - new Date(refA).getTime()) / 86400000) : 0;
          const dB = refB ? Math.floor((Date.now() - new Date(refB).getTime()) / 86400000) : 0;
          if (dA !== dB) return dB - dA;
          const nomA = `${a.client_nom} ${a.client_prenom}`.toLocaleLowerCase("fr-FR");
          const nomB = `${b.client_nom} ${b.client_prenom}`.toLocaleLowerCase("fr-FR");
          const cmp = nomA.localeCompare(nomB, "fr-FR");
          if (cmp !== 0) return cmp;
        }
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      });
  }, [dossiers, query, filterStatus, filterMutuelle, dateField, dateFrom, dateTo, hasFilters]);

  const resetFilters = () => {
    setQuery(""); setFilterStatus(""); setFilterMutuelle("");
    setDateField("created_at"); setDateFrom(""); setDateTo("");
  };

  const appelerMutuelle = useMemo(
    () =>
      dossiers
        .filter((d: any) => d.appeler_mutuelle)
        .sort((a: any, b: any) =>
          `${a.client_nom} ${a.client_prenom}`.localeCompare(`${b.client_nom} ${b.client_prenom}`, "fr", { sensitivity: "base" }),
        ),
    [dossiers],
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Tableau de bord</h1>
        <p className="text-sm text-muted-foreground">Vue d'ensemble de l'activité du magasin (dossiers en cours)</p>
      </div>

      {appelerMutuelle.length > 0 && (
        <section className="rounded-xl border border-pink-300 bg-pink-50 p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center gap-2 text-pink-800">
            <Phone className="h-5 w-5" />
            <h2 className="text-base font-semibold">Dossiers à appeler mutuelle</h2>
            <span className="inline-flex min-w-6 items-center justify-center rounded-full border border-pink-300 bg-pink-100 px-2 py-0.5 text-xs font-bold tabular-nums text-pink-700">
              {appelerMutuelle.length}
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {appelerMutuelle.slice(0, 12).map((d: any) => (
              <Link
                key={d.id}
                to="/dossiers/$id"
                params={{ id: d.id }}
                className="grid min-w-0 grid-cols-[1fr_auto] items-center gap-2 rounded-md border border-pink-200 bg-background/80 px-3 py-2 text-xs hover:bg-background"
              >
                <span className="min-w-0 truncate font-medium">{d.client_nom.toUpperCase()} {d.client_prenom}</span>
                <span className="max-w-28 truncate text-pink-700 sm:max-w-36">{d.mutuelle || "—"}</span>
              </Link>
            ))}
          </div>
          {appelerMutuelle.length > 12 && (
            <p className="mt-2 text-xs text-pink-700">+ {appelerMutuelle.length - 12} autre{appelerMutuelle.length - 12 > 1 ? "s" : ""}</p>
          )}
        </section>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={<FolderKanban className="h-5 w-5" />} label="Dossiers actifs" valueText={String(totalActifs)} />
        <StatCard icon={<Files className="h-5 w-5" />} label="Total dossiers" valueText={String(totalDossiersAll)} />
        <StatCard icon={<Receipt className="h-5 w-5" />} label="Total facturé (en attente)" valueText={fmt(totalFacture)} hint={`${facturesEnAttente.length} facture${facturesEnAttente.length > 1 ? "s" : ""} en attente`} />
        <StatCard icon={<Wallet className="h-5 w-5" />} label="Total en attente de règlement" valueText={fmt(totalEnAttente)} />
        <StatCard icon={<FileText className="h-5 w-5" />} label="Total devis (tous dossiers)" valueText={fmt(totalDevisAll)} />
        <StatCard icon={<TrendingUp className="h-5 w-5" />} label="Total accordé (PEC)" valueText={fmt(totalAccorde)} />
        <StatCard icon={<Wallet className="h-5 w-5" />} label="Total reste à charge" valueText={fmt(totalRAC)} />
        <StatCard icon={<BadgeEuro className="h-5 w-5" />} label="Total encaissé (réglé)" valueText={fmt(totalEncaisse)} />
      </div>

      <section className="rounded-xl border bg-card p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Search className="h-4 w-4" /> Rechercher un dossier
          </h2>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 rounded-md border bg-background px-2.5 py-1 text-xs text-muted-foreground hover:bg-accent"
            >
              <X className="h-3 w-3" /> Réinitialiser
            </button>
          )}
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-muted-foreground">Client ou montant</span>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Nom, prénom ou montant (${AMOUNT_SEARCH_HINT})`}
              className="h-9 rounded-md border bg-background px-2 text-sm"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs">
            <span className="text-muted-foreground">Statut</span>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as DossierStatus | "")}
              className="h-9 rounded-md border bg-background px-2 text-sm"
            >
              <option value="">Tous</option>
              {DOSSIER_STATUSES.map((s) => (
                <option key={s} value={s}>{STATUS_LABELS[s]}</option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs">
            <span className="text-muted-foreground">Mutuelle</span>
            <select
              value={filterMutuelle}
              onChange={(e) => setFilterMutuelle(e.target.value)}
              className="h-9 rounded-md border bg-background px-2 text-sm"
            >
              <option value="">Toutes</option>
              {mutuelles.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs">
            <span className="text-muted-foreground">Période sur</span>
            <select
              value={dateField}
              onChange={(e) => setDateField(e.target.value as DateField)}
              className="h-9 rounded-md border bg-background px-2 text-sm"
            >
              <option value="created_at">Date de création</option>
              <option value="facture_cosium_at">Date de facturation</option>
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs">
            <span className="text-muted-foreground">Du</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="h-9 rounded-md border bg-background px-2 text-sm"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs">
            <span className="text-muted-foreground">Au</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="h-9 rounded-md border bg-background px-2 text-sm"
            />
          </label>
        </div>

        {hasFilters && (
          <div className="mt-4">
            <div className="mb-2 text-xs text-muted-foreground">
              {filtered.length} résultat{filtered.length > 1 ? "s" : ""}
            </div>
            {filtered.length > 0 ? (
              <ul className="divide-y rounded-lg border">
                {filtered.slice(0, 50).map((d) => (
                  <li key={d.id}>
                    <Link
                      to="/dossiers/$id"
                      params={{ id: d.id }}
                      className="flex items-center justify-between gap-3 px-3 py-2 text-sm hover:bg-accent"
                    >
                      <span className="font-medium truncate flex items-center gap-1.5">
                        <span className="truncate">{(d.client_nom || "").toUpperCase()} {d.client_prenom}</span>
                        {d.type_dossier === "lentilles" && <LensBadge />}
                      </span>
                      <span className="flex items-center gap-3 text-muted-foreground">
                        <span className="hidden sm:inline truncate max-w-[14rem]">{d.mutuelle || "—"}</span>
                        <StatusBadge status={d.status as DossierStatus} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-lg border bg-background px-3 py-4 text-sm text-muted-foreground">
                Aucun dossier ne correspond aux filtres.
              </p>
            )}
            {filtered.length > 50 && (
              <p className="mt-2 text-xs text-muted-foreground">
                Affichage des 50 premiers résultats sur {filtered.length}.
              </p>
            )}
          </div>
        )}
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard
          icon={<AlertTriangle className="h-5 w-5" />}
          label="En retard (>48h)"
          valueText={String(stale.length)}
          tone={stale.length > 0 ? "warning" : "default"}
        />
        <StatCard
          icon={<AlertOctagon className="h-5 w-5" />}
          label="Problèmes signalés"
          valueText={String(problemes.length)}
          tone={problemes.length > 0 ? "danger" : "default"}
        />
      </div>

      <WeeklyRoadmap dossiers={dossiers as any} />





      <section className="rounded-xl border bg-card p-5">
        <h2 className="mb-4 text-base font-semibold">Répartition par statut</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Link
            to="/dossiers"
            className="flex items-center justify-between rounded-lg border bg-primary/10 px-3 py-3 transition-colors hover:bg-primary/20"
          >
            <span className="inline-flex items-center rounded-full border border-primary/30 bg-background px-2.5 py-0.5 text-xs font-medium text-primary">
              Total dossiers actifs
            </span>
            <span className="text-lg font-semibold tabular-nums">{totalActifs}</span>
          </Link>
          {DOSSIER_STATUSES.map((s) => (
            <Link
              key={s}
              to="/dossiers"
              search={{ status: s }}
              className="flex items-center justify-between rounded-lg border bg-background px-3 py-3 transition-colors hover:bg-accent"
            >
              <StatusBadge status={s} />
              <span className="text-lg font-semibold tabular-nums">{counts[s]}</span>
            </Link>
          ))}
        </div>
      </section>

      {problemes.length > 0 && (
        <section className="rounded-xl border border-destructive/30 bg-destructive/5 p-5">
          <div className="mb-3 flex items-center gap-2 text-destructive">
            <AlertOctagon className="h-5 w-5" />
            <h2 className="font-semibold">Dossiers signalés comme problématiques</h2>
          </div>
          <ul className="divide-y divide-destructive/20">
            {problemes.map((d) => (
              <li key={d.id} className="py-2">
                <Link to="/dossiers/$id" params={{ id: d.id }} className="flex items-center justify-between text-sm hover:underline">
                  <span className="font-medium flex items-center gap-1.5">{d.client_nom.toUpperCase()} {d.client_prenom}{d.type_dossier === "lentilles" && <LensBadge />}</span>
                  <span className="text-muted-foreground">{d.mutuelle || "—"}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}


      {isLoading && <p className="text-sm text-muted-foreground">Chargement...</p>}
    </div>
  );
}

function StatCard({
  icon, label, valueText, tone = "default", hint,
}: { icon: React.ReactNode; label: string; valueText: string; tone?: "default" | "warning" | "danger"; hint?: string }) {
  const hasValue = valueText !== "0" && valueText !== "0,00 €";
  const toneClass =
    tone === "warning" && hasValue ? "border-amber-300 bg-amber-50" :
    tone === "danger" && hasValue ? "border-destructive/30 bg-destructive/5" :
    "bg-card";
  return (
    <div className={`rounded-xl border p-5 ${toneClass}`}>
      <div className="mb-2 flex items-center gap-2 text-muted-foreground">
        {icon}
        <span className="text-sm">{label}</span>
      </div>
      <div className="text-2xl font-semibold tabular-nums">{valueText}</div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </div>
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


