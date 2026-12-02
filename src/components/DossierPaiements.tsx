import { useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { Plus, Trash2, Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { PaymentMethodSelect } from "@/components/PaymentMethodSelect";
import { PaymentMethodBadge } from "@/components/PaymentMethodBadge";
import type { PaymentMethod } from "@/lib/payment-methods";
import { isCashPayment } from "@/lib/cash-payments";
import { cashTotals, PART_LABELS, type CashPart } from "@/lib/dossier-balances";
import { toast } from "sonner";
import { DateField } from "@/components/DateField";
import { assertPaymentDate, parisDate } from "@/lib/payment-dates";

export interface Paiement {
  id: string;
  dossier_id: string;
  part: CashPart;
  montant: number;
  methode: PaymentMethod;
  date_paiement: string;
  note: string;
}

const db = supabase as any;

export function useDossierPaiements(dossierId: string, enabled = true) {
  return useQuery({
    queryKey: ["paiements", dossierId],
    enabled,
    queryFn: async () => {
      const { data, error } = await db
        .from("dossier_paiements")
        .select("*")
        .eq("dossier_id", dossierId)
        .order("date_paiement", { ascending: true });
      if (error) throw error;
      return ((data ?? []) as Paiement[]).filter(isCashPayment);
    },
  });
}

interface Props {
  dossierId: string;
  resteACharge: number;
  montantPec: number;
  montantSs?: number;
  enabled?: boolean;
}

export function DossierPaiements({ dossierId, resteACharge, montantPec, montantSs = 0, enabled = true }: Props) {
  const qc = useQueryClient();
  const { data: paiements = [] } = useDossierPaiements(dossierId, enabled);

  const [open, setOpen] = useState(false);
  const [part, setPart] = useState<CashPart>("client");
  const [montant, setMontant] = useState("");
  const [methode, setMethode] = useState<PaymentMethod | null>("carte_credit");
  const [date, setDate] = useState(() => parisDate());
  const [note, setNote] = useState("");

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["paiements", dossierId] });
    qc.invalidateQueries({ queryKey: ["dossier", dossierId] });
    qc.invalidateQueries({ queryKey: ["dossiers"] });
    qc.invalidateQueries({ queryKey: ["dossiers-dashboard"] });
    qc.invalidateQueries({ queryKey: ["paiements-par-part-dashboard"] });
    qc.invalidateQueries({ queryKey: ["history", dossierId] });
    qc.invalidateQueries({ queryKey: ["recap-payments"] });
    qc.invalidateQueries({ queryKey: ["factures-en-attente"] });
    qc.invalidateQueries({ queryKey: ["accounting-cosium-snapshot"] });
  };

  const addMutation = useMutation({
    mutationFn: async () => {
      const value = Number(montant.replace(",", "."));
      if (!value || value <= 0) throw new Error("Montant invalide");
      if (methode === "avoir_commercial") throw new Error("Un avoir n’est pas un paiement. Renseignez l’avoir commercial du dossier.");
      assertPaymentDate(date);
      const { data: userData } = await supabase.auth.getUser();
      const { error } = await db.from("dossier_paiements").insert({
        dossier_id: dossierId,
        part,
        montant: value,
        methode: methode ?? "autre",
        date_paiement: date,
        note: note.trim(),
        created_by: userData.user?.id ?? null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Paiement enregistré");
      setMontant("");
      setNote("");
      setOpen(false);
      invalidate();
    },
    onError: (e: any) => toast.error(e?.message ?? "Erreur lors de l'enregistrement"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (paiementId: string) => {
      const { error } = await db.from("dossier_paiements").delete().eq("id", paiementId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Paiement supprimé");
      invalidate();
    },
    onError: () => toast.error("Erreur lors de la suppression"),
  });

  const sums = cashTotals(paiements);
  const clientPaid = sums.client / 100;
  const mutuellePaid = sums.mutuelle / 100;
  const ssPaid = sums.securite_sociale / 100;
  const ssRest = Math.max(0, Math.round(montantSs * 100) - sums.securite_sociale) / 100;
  const clientRest = Math.max(0, resteACharge - clientPaid);
  const mutuelleRest = Math.max(0, montantPec - mutuellePaid);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border p-3">
          <div className="text-xs text-muted-foreground">Part client</div>
          <div className="text-lg font-semibold">
            {clientPaid.toFixed(2)} € <span className="text-sm font-normal text-muted-foreground">/ {resteACharge.toFixed(2)} €</span>
          </div>
          <div className={`text-xs ${clientRest > 0 ? "text-amber-600" : "text-emerald-600"}`}>
            {clientRest > 0 ? `Reste ${clientRest.toFixed(2)} €` : "Soldé"}
          </div>
        </div>
        <div className="rounded-lg border p-3">
          <div className="text-xs text-muted-foreground">Part mutuelle</div>
          <div className="text-lg font-semibold">
            {mutuellePaid.toFixed(2)} € <span className="text-sm font-normal text-muted-foreground">/ {montantPec.toFixed(2)} €</span>
          </div>
          <div className={`text-xs ${mutuelleRest > 0 ? "text-amber-600" : "text-emerald-600"}`}>
            {mutuelleRest > 0 ? `Reste ${mutuelleRest.toFixed(2)} €` : "Soldé"}
          </div>
        </div>
      </div>

      <div className="rounded-md border p-3" aria-label="Paiements Sécurité sociale">
        <div className="text-xs text-muted-foreground">Part Sécurité sociale</div>
        <div className="text-lg font-semibold tabular-nums">{ssPaid.toFixed(2)} € <span className="text-sm font-normal text-muted-foreground">/ {montantSs.toFixed(2)} €</span></div>
        <div className="text-xs text-muted-foreground">{ssRest > 0 ? `En attente : ${ssRest.toFixed(2)} €` : ssPaid > montantSs ? "Écart avec le montant attendu à vérifier" : "Aucun solde SS attendu"}</div>
      </div>

      {paiements.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {paiements.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{Number(p.montant).toFixed(2)} €</span>
                <PaymentMethodBadge method={p.methode} />
                <span className="text-xs text-muted-foreground">
                  {new Date(p.date_paiement).toLocaleDateString("fr-FR")} · {PART_LABELS[p.part] ?? p.part}
                </span>
                {p.note && <span className="text-xs italic text-muted-foreground">{p.note}</span>}
              </div>
              <DateField compact label={`Date du paiement ${PART_LABELS[p.part]} de ${Number(p.montant).toFixed(2)} €`}
                value={p.date_paiement} max={parisDate()} onChange={async value => {
                  if (!value) throw new Error('La date du paiement est obligatoire.');
                  assertPaymentDate(value);
                  const { error } = await db.from('dossier_paiements').update({ date_paiement: value }).eq('id', p.id).select('id').single();
                  if (error) throw new Error(error.message);
                  invalidate();
                  toast.success('Date du paiement enregistrée');
                }} />
              <Button
                variant="ghost"
                size="icon"
                onClick={() => deleteMutation.mutate(p.id)}
                title="Supprimer ce paiement"
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {open ? (
        <div className="space-y-3 rounded-lg border p-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Part</Label>
              <Select value={part} onValueChange={(v) => setPart(v as CashPart)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="client">Client</SelectItem>
                  <SelectItem value="mutuelle">Mutuelle</SelectItem>
                  <SelectItem value="securite_sociale">Sécurité sociale</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Montant (€)</Label>
              <Input
                inputMode="decimal"
                value={montant}
                onChange={(e) => setMontant(e.target.value)}
                placeholder="0,00"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Mode de paiement</Label>
              <PaymentMethodSelect value={methode} onChange={setMethode} required />
            </div>
            <div className="space-y-1.5">
              <Label>Date</Label>
              <Input type="date" aria-label="Date du nouveau paiement" value={date} max={parisDate()} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Note (facultatif)</Label>
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex : acompte" />
          </div>
          <div className="flex gap-2">
            <Button onClick={() => addMutation.mutate()} disabled={addMutation.isPending}>
              Enregistrer le paiement
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>Annuler</Button>
          </div>
        </div>
      ) : (
        <Button variant="outline" onClick={() => setOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" /> Ajouter un paiement
        </Button>
      )}

      {paiements.length === 0 && !open && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Wallet className="h-3.5 w-3.5" /> Aucun encaissement enregistré.
        </p>
      )}
    </div>
  );
}
