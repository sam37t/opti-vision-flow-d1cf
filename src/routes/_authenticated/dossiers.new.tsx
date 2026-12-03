import { createFileRoute, useRouter, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BackToListLink } from "@/components/BackToListLink";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { suggestConcentrateur } from "@/lib/concentrateurs";
import { ConcentrateurField } from "@/components/ConcentrateurField";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useEffect } from "react";
import { renewalNote } from "@/lib/renewal";


export const Route = createFileRoute("/_authenticated/dossiers/new")({
  head: () => ({ meta: [{"title": "Nouveau dossier — Optique Suivi"}, {"name": "description", "content": "Création d’un dossier lunettes ou lentilles dans OptiVision."}, {"property": "og:title", "content": "Nouveau dossier — Optique Suivi"}, {"property": "og:description", "content": "Création d’un dossier lunettes ou lentilles dans OptiVision."}, {"property": "og:type", "content": "website"}, {"name": "twitter:card", "content": "summary"}] }),
  validateSearch: (search: Record<string, unknown>): { renew?: string } =>
    typeof search["renew"] === "string" ? { renew: search["renew"] } : {},
  component: NewDossierPage,
});

function NewDossierPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [typeDossier, setTypeDossier] = useState<"lunettes" | "lentilles" | "autre">("lunettes");
  const [concentrateur, setConcentrateur] = useState("");
  const [mutuelleInput, setMutuelleInput] = useState("");
  const { renew } = Route.useSearch();
  const [formKey, setFormKey] = useState(0);
  const [prefill, setPrefill] = useState<{ nom: string; prenom: string; tel: string; verres: string; note: string } | null>(null);

  const { data: source } = useQuery({
    queryKey: ["dossier", renew, "renewal"],
    enabled: !!renew,
    queryFn: async () => {
      const { data, error } = await supabase.from("dossiers").select("*").eq("id", renew!).single();
      if (error) throw error;
      return data as any;
    },
  });

  useEffect(() => {
    if (!source) return;
    setTypeDossier((source.type_dossier ?? "lunettes") as any);
    setMutuelleInput(source.mutuelle ?? "");
    setConcentrateur(source.concentrateur ?? "");
    setPrefill({
      nom: source.client_nom ?? "",
      prenom: source.client_prenom ?? "",
      tel: source.telephone ?? "",
      verres: source.type_verres ?? "",
      note: renewalNote(source),
    });
    setFormKey((k) => k + 1);
  }, [source]);

  const { data: mutuelles = [] } = useQuery({
    queryKey: ["mutuelles"],
    queryFn: async () => {
      const { data, error } = await supabase.from("mutuelles").select("name").order("name");
      if (error) throw error;
      return data.map((m) => m.name);
    },
  });

  const { data: typesVerres = [] } = useQuery({
    queryKey: ["types_verres"],
    queryFn: async () => {
      const { data, error } = await supabase.from("types_verres").select("name").order("name");
      if (error) throw error;
      return data.map((t) => t.name);
    },
  });

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setLoading(true);
    const { data: userData } = await supabase.auth.getUser();

    const mutuelle = String(fd.get("mutuelle") || "").trim();
    if (mutuelle && !mutuelles.includes(mutuelle)) {
      await supabase.from("mutuelles").insert({ name: mutuelle });
    }

    const typeVerres = String(fd.get("type_verres") || "").trim();
    if (typeVerres && !typesVerres.includes(typeVerres)) {
      await supabase.from("types_verres").insert({ name: typeVerres });
    }

    const parseNum = (v: FormDataEntryValue | null) =>
      v && String(v).trim() !== "" ? Number(String(v).replace(",", ".")) || null : null;

    const { data, error } = await supabase
      .from("dossiers")
      .insert({
        client_nom: String(fd.get("client_nom")),
        client_prenom: String(fd.get("client_prenom")),
        telephone: String(fd.get("telephone") || ""),
        mutuelle,
        concentrateur: concentrateur || suggestConcentrateur(mutuelle, typeDossier),
        type_verres: typeVerres,
        montant_devis: parseNum(fd.get("montant_devis")) ?? 0,
        montant_pec: parseNum(fd.get("montant_pec")),
        type_dossier: typeDossier,
        created_by: userData.user?.id,
      } as any)
      .select("id")
      .single();
    setLoading(false);
    if (error) return toast.error(error.message);

    const noteContent = String(fd.get("note_initiale") || "").trim();
    if (noteContent && data?.id) {
      const { error: noteError } = await supabase.from("dossier_notes").insert({
        dossier_id: data.id,
        author_id: userData.user?.id ?? null,
        content: noteContent,
      });
      if (noteError) toast.error(`Dossier créé, mais note non enregistrée : ${noteError.message}`);
    }

    toast.success("Dossier créé");
    router.navigate({ to: "/dossiers/$id", params: { id: data.id } });
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <BackToListLink />
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{renew ? "Renouvellement du dossier" : "Nouveau dossier"}</h1>
        <p className="text-sm text-muted-foreground">Saisir les informations du dossier client</p>
      </div>
      <form key={formKey} onSubmit={submit} className="space-y-5 rounded-xl border bg-card p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Fld name="client_nom" label="Nom" required defaultValue={prefill?.nom} />
          <Fld name="client_prenom" label="Prénom" required defaultValue={prefill?.prenom} />
          <Fld name="telephone" label="Téléphone" type="tel" defaultValue={prefill?.tel} />
          <div className="space-y-2">
            <Label htmlFor="mutuelle">Mutuelle</Label>
            <Input
              id="mutuelle"
              name="mutuelle"
              list="mutuelles-list"
              placeholder="Tapez ou choisissez"
              value={mutuelleInput}
              onChange={(e) => {
                const v = e.target.value;
                const s = suggestConcentrateur(v, typeDossier);
                if (s && (!concentrateur || concentrateur === suggestConcentrateur(mutuelleInput, typeDossier))) setConcentrateur(s);
                setMutuelleInput(v);
              }}
            />
            <datalist id="mutuelles-list">
              {mutuelles.map((m) => <option key={m} value={m} />)}
            </datalist>
          </div>
          <ConcentrateurField value={concentrateur} onChange={setConcentrateur} />
          <div className="space-y-2">
            <Label htmlFor="type_verres">Type de verres</Label>
            <Input id="type_verres" name="type_verres" defaultValue={prefill?.verres} list="types-verres-list" placeholder="Tapez ou choisissez" />
            <datalist id="types-verres-list">
              {typesVerres.map((t) => <option key={t} value={t} />)}
            </datalist>
          </div>
          <Fld name="montant_devis" label="Montant du devis (€)" type="number" step="0.01" />
          <Fld name="montant_pec" label="Montant accordé / PEC (€)" type="number" step="0.01" />
          <div className="space-y-2">
            <Label>Type de dossier</Label>
            <Select value={typeDossier} onValueChange={(v) => setTypeDossier(v as any)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="lunettes">Lunettes</SelectItem>
                <SelectItem value="lentilles">Lentilles</SelectItem>
                <SelectItem value="autre">Autre</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2 text-xs text-muted-foreground sm:col-span-1">
            Le statut est défini automatiquement à « À traiter » et évoluera ensuite selon les dates saisies.
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="note_initiale">Note initiale (envoyée dans la messagerie)</Label>
            <Textarea
              id="note_initiale"
              name="note_initiale"
              rows={renew ? 5 : 3}
              defaultValue={prefill?.note}
              maxLength={2000}
              placeholder="Ajouter une note visible par les autres utilisateurs dans la messagerie interne (optionnel)"
            />
          </div>

        </div>
        <div className="flex justify-end gap-2">
          <BackToListLink label="Annuler" variant="ghost" showIcon={false} />
          <Button disabled={loading}>{loading ? "Création..." : "Créer le dossier"}</Button>
        </div>
      </form>
    </div>
  );
}

function Fld({
  name, label, type = "text", step, required, defaultValue,
}: { name: string; label: string; type?: string; step?: string; required?: boolean; defaultValue?: string }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}{required && <span className="text-destructive"> *</span>}</Label>
      <Input id={name} name={name} type={type} step={step} required={required} defaultValue={defaultValue} />
    </div>
  );
}
