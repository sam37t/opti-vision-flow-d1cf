import { createFileRoute, Link } from "@tanstack/react-router";
import { BackToListLink } from "@/components/BackToListLink";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Archive, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/StatusBadge";
import { TERMINAL_STATUSES, type DossierStatus } from "@/lib/dossier-status";
import { matchesAmountQuery } from "@/lib/dossier-search";

export const Route = createFileRoute("/_authenticated/dossiers/archives")({
  head: () => ({ meta: [{"title": "Dossiers archivés — Optique Suivi"}, {"name": "description", "content": "Consultation des dossiers optiques archivés dans OptiVision."}, {"property": "og:title", "content": "Dossiers archivés — Optique Suivi"}, {"property": "og:description", "content": "Consultation des dossiers optiques archivés dans OptiVision."}, {"property": "og:type", "content": "website"}, {"name": "twitter:card", "content": "summary"}] }),
  component: ArchivesPage,
});

type Dossier = {
  id: string;
  client_nom: string;
  client_prenom: string;
  telephone: string | null;
  mutuelle: string | null;
  status: DossierStatus;
  montant_devis: number | null;
  montant_pec: number | null;
  reste_a_charge: number | null;
  paiement_client_recu: boolean | null;
  paiement_recu: boolean | null;
  created_at: string;
  updated_at: string;
  last_status_change_at: string;
  type_dossier: string | null;
};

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

function ArchivesPage() {
  const [q, setQ] = useState("");

  const { data: dossiers = [], isLoading } = useQuery({
    queryKey: ["dossiers-archives"],
    refetchOnMount: "always",
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dossiers")
        .select("*")
        .in("status", TERMINAL_STATUSES)
        .order("client_nom", { ascending: true })
        .order("client_prenom", { ascending: true });
      if (error) throw error;
      return data as unknown as Dossier[];
    },
  });

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return dossiers;
    return dossiers.filter(
      (d) =>
        [d.client_nom, d.client_prenom, d.telephone, d.mutuelle]
          .filter(Boolean)
          .some((v) => (v as string).toLowerCase().includes(term)) || matchesAmountQuery(d, q),
    );
  }, [dossiers, q]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <Archive className="h-6 w-6" /> Dossiers archivés
          </h1>
          <p className="text-sm text-muted-foreground">
            {filtered.length} dossier{filtered.length > 1 ? "s" : ""} terminé
            {filtered.length > 1 ? "s" : ""} (réglés, refusés, sans suite, sans TP)
          </p>
        </div>
        <BackToListLink label="Retour aux dossiers actifs" variant="outline" size="sm" />
      </div>

      <div className="rounded-xl border bg-card p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Nom, prénom, téléphone, mutuelle ou montant..."
            className="pl-8"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement...</p>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed bg-card p-10 text-center">
          <p className="text-sm text-muted-foreground">Aucun dossier archivé trouvé.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-muted-foreground">
              <tr>
                <Th>Client</Th>
                <Th>Mutuelle</Th>
                <Th>Devis</Th>
                <Th>Accordé</Th>
                <Th>Reste à charge</Th>
                <Th>Statut</Th>
                <Th>Clôturé le</Th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((d) => (
                <tr key={d.id} className="border-t hover:bg-accent/50">
                  <td className="px-4 py-3">
                    <Link
                      to="/dossiers/$id"
                      params={{ id: d.id }}
                      className="inline-flex items-center gap-2 font-medium hover:underline"
                    >
                      <span>{d.client_nom.toUpperCase()} {d.client_prenom}</span>
                      {d.type_dossier === "lentilles" && <LensBadge />}
                    </Link>
                    {d.telephone && (
                      <div className="text-xs text-muted-foreground">{d.telephone}</div>
                    )}
                  </td>
                  <td className="px-4 py-3">{d.mutuelle || "—"}</td>
                  <td className="px-4 py-3 tabular-nums">
                    {Number(d.montant_devis ?? 0).toFixed(2)} €
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {d.montant_pec != null ? `${Number(d.montant_pec).toFixed(2)} €` : "—"}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {d.paiement_client_recu || d.paiement_recu
                      ? "0.00 €"
                      : d.reste_a_charge != null
                        ? `${Number(d.reste_a_charge).toFixed(2)} €`
                        : "—"}
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={d.status} /></td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {new Date(d.last_status_change_at).toLocaleDateString("fr-FR")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return (
    <th className="px-4 py-2.5 text-xs font-medium uppercase tracking-wide">{children}</th>
  );
}
