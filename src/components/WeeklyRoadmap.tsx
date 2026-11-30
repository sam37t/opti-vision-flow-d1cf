import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronDown, ClipboardList, Download, Printer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { STATUS_LABELS, type DossierStatus } from "@/lib/dossier-status";
import { buildWeeklyRoadmap, roadmapToCsv, ROADMAP_CATEGORIES, type RoadmapDossier, type RoadmapCategory } from "@/lib/weekly-roadmap";

// Même code couleur que les bandeaux de l'Accueil (rose, indigo, ambre, orange, bleu ciel)
const CATEGORY_TONES: Record<RoadmapCategory, { card: string; text: string; dot: string; ring: string }> = {
  appeler: { card: "border-pink-300 bg-pink-50", text: "text-pink-800", dot: "bg-pink-500", ring: "ring-pink-400" },
  pec: { card: "border-indigo-200 bg-indigo-50", text: "text-indigo-800", dot: "bg-indigo-500", ring: "ring-indigo-400" },
  a_traiter: { card: "border-amber-200 bg-amber-50", text: "text-amber-800", dot: "bg-amber-500", ring: "ring-amber-400" },
  accord: { card: "border-orange-200 bg-orange-50", text: "text-orange-800", dot: "bg-orange-500", ring: "ring-orange-400" },
  facture: { card: "border-sky-200 bg-sky-50", text: "text-sky-800", dot: "bg-sky-500", ring: "ring-sky-400" },
};

const CATEGORY_ORDER = Object.keys(ROADMAP_CATEGORIES) as RoadmapCategory[];
const statusLabel = (s: string) => STATUS_LABELS[s as DossierStatus] ?? s;
const esc = (v: string) => v.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function WeeklyRoadmap({ dossiers }: { dossiers: RoadmapDossier[] }) {
  const rows = useMemo(() => buildWeeklyRoadmap(dossiers), [dossiers]);
  const [focus, setFocus] = useState<RoadmapCategory | null>(null);
  const counts = useMemo(() => {
    const c = {} as Record<RoadmapCategory, number>;
    for (const k of CATEGORY_ORDER) c[k] = 0;
    rows.forEach((r) => c[r.category]++);
    return c;
  }, [rows]);
  const dateStr = new Date().toLocaleDateString("fr-FR");

  const focusedRows = focus ? rows.filter((r) => r.category === focus) : [];

  const download = () => {
    const blob = new Blob([roadmapToCsv(rows, statusLabel)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `feuille-de-route-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  };

  const print = () => {
    const w = window.open("", "_blank");
    if (!w) return;
    const body = rows.map((r) => {
      const c = ROADMAP_CATEGORIES[r.category];
      return `<tr><td>☐</td><td><b>${c.priority}</b></td><td>${esc(`${(r.dossier.client_nom ?? "").toUpperCase()} ${r.dossier.client_prenom ?? ""}`)}</td><td>${esc(r.dossier.mutuelle ?? "—")}</td><td>${esc(statusLabel(r.dossier.status))}</td><td>${r.days} j</td><td>${esc(c.action)}</td></tr>`;
    }).join("");
    w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Feuille de route ${dateStr}</title><style>@page{size:A4;margin:12mm}body{font-family:Arial,sans-serif;font-size:11px}h1{font-size:16px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #999;padding:4px;text-align:left}tr{break-inside:avoid}th{background:#eee}</style></head><body><h1>Feuille de route — dossiers urgents (${dateStr})</h1><p>${rows.length} dossiers à traiter</p><table><thead><tr><th>Fait</th><th>Priorité</th><th>Client</th><th>Mutuelle</th><th>Statut</th><th>Attente</th><th>Action</th></tr></thead><tbody>${body}</tbody></table></body></html>`);
    w.document.close();
    w.focus();
    w.print();
  };

  return (
    <section className="rounded-xl border bg-card p-5">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-2">
          <ClipboardList className="h-5 w-5 shrink-0 text-primary" />
          <h2 className="font-semibold">Feuille de route — {rows.length} dossiers urgents</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={download} disabled={rows.length === 0}><Download className="mr-1 h-4 w-4" />Télécharger (Excel)</Button>
          <Button size="sm" variant="outline" onClick={print} disabled={rows.length === 0}><Printer className="mr-1 h-4 w-4" />Imprimer</Button>
        </div>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {CATEGORY_ORDER.map((k) => {
          const tone = CATEGORY_TONES[k];
          const active = focus === k;
          const empty = counts[k] === 0;
          return (
            <li key={k}>
              <button
                type="button"
                disabled={empty}
                aria-pressed={active}
                onClick={() => setFocus(active ? null : k)}
                className={`w-full rounded-lg border p-3 text-left transition ${tone.card} ${
                  empty ? "cursor-default opacity-50" : "cursor-pointer hover:shadow-sm"
                } ${active ? `ring-2 ${tone.ring}` : ""}`}
              >
                <p className={`text-xs font-semibold ${tone.text}`}>{ROADMAP_CATEGORIES[k].priority}</p>
                <p className="text-sm font-medium">{ROADMAP_CATEGORIES[k].label}</p>
                <p className={`text-2xl font-bold tabular-nums ${tone.text}`}>{counts[k]}</p>
                {!empty && (
                  <span className={`mt-1 inline-flex items-center gap-1 text-xs ${tone.text}`}>
                    {active ? "Masquer la liste" : "Afficher la liste"}
                    <ChevronDown className={`h-3 w-3 transition-transform ${active ? "rotate-180" : ""}`} />
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      {focus && (
        <div className="mt-3 rounded-lg border">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
            <p className="text-sm font-medium">
              <span className={`mr-1.5 inline-block h-2 w-2 rounded-full ${CATEGORY_TONES[focus].dot}`} />
              {ROADMAP_CATEGORIES[focus].label} — {focusedRows.length} dossier{focusedRows.length > 1 ? "s" : ""}
            </p>
            <Button size="sm" variant="ghost" onClick={() => setFocus(null)}>
              <X className="mr-1 h-3.5 w-3.5" />Masquer
            </Button>
          </div>
          <ul className="divide-y">
            {focusedRows.map((r) => (
              <li key={r.dossier.id}>
                <Link to="/dossiers/$id" params={{ id: r.dossier.id }} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 px-3 py-2 text-sm hover:bg-muted">
                  <span className="min-w-0 truncate">
                    <span className={`mr-1.5 inline-block h-2 w-2 rounded-full ${CATEGORY_TONES[r.category].dot}`} />
                    <b className={CATEGORY_TONES[r.category].text}>{ROADMAP_CATEGORIES[r.category].priority}</b> · {(r.dossier.client_nom ?? "").toUpperCase()} {r.dossier.client_prenom} · {r.dossier.mutuelle || "—"}
                  </span>
                  <span className="shrink-0 text-muted-foreground">{r.days} j</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {rows.length > 0 && (
        <details className="mt-3">
          <summary className="cursor-pointer text-sm text-muted-foreground">Voir la liste complète</summary>
          <ul className="mt-2 divide-y rounded-lg border">
            {rows.map((r) => (
              <li key={r.dossier.id}>
                <Link to="/dossiers/$id" params={{ id: r.dossier.id }} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 px-3 py-2 text-sm hover:bg-muted">
                  <span className="min-w-0 truncate"><span className={`mr-1.5 inline-block h-2 w-2 rounded-full ${CATEGORY_TONES[r.category].dot}`} /><b className={CATEGORY_TONES[r.category].text}>{ROADMAP_CATEGORIES[r.category].priority}</b> · {(r.dossier.client_nom ?? "").toUpperCase()} {r.dossier.client_prenom} · {r.dossier.mutuelle || "—"}</span>
                  <span className="shrink-0 text-muted-foreground">{r.days} j</span>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
