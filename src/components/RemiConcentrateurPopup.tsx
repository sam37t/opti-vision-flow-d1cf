import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const REMI_EMAIL = "remifunky@gmail.com";

type Row = { id: string; client_nom: string | null; client_prenom: string | null; mutuelle: string | null };

/** Pop-up pour Rémi : dossiers dont le concentrateur reste à préciser. */
export function RemiConcentrateurPopup() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (user?.email?.toLowerCase() !== REMI_EMAIL) return;
    if (sessionStorage.getItem("remi-concentrateur-vu")) return;
    supabase
      .from("dossiers")
      .select("id, client_nom, client_prenom, mutuelle")
      .eq("concentrateur", "")
      .order("client_nom")
      .then(({ data }) => {
        if (data && data.length) { setRows(data as Row[]); setOpen(true); }
      });
  }, [user]);

  const close = () => { sessionStorage.setItem("remi-concentrateur-vu", "1"); setOpen(false); };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) close(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Rémi — rappel : concentrateurs à renseigner</DialogTitle>
          <DialogDescription>
            Rémi, pour un bon suivi des PEC et des remboursements, merci de renseigner le concentrateur manquant sur chacun de ces dossiers ({rows.length}).
          </DialogDescription>
        </DialogHeader>
        <ul className="max-h-72 space-y-1 overflow-y-auto">
          {rows.map((r) => (
            <li key={r.id}>
              <Link to="/dossiers/$id" params={{ id: r.id }} onClick={close} className="flex justify-between gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent">
                <span className="min-w-0 truncate font-medium">{r.client_nom} {r.client_prenom}</span>
                <span className="shrink-0 text-muted-foreground">{r.mutuelle || "Mutuelle ?"}</span>
              </Link>
            </li>
          ))}
        </ul>
        <Button variant="outline" onClick={close}>Plus tard</Button>
      </DialogContent>
    </Dialog>
  );
}
