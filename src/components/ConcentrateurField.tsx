import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQuery } from "@tanstack/react-query";
import { CONCENTRATEURS, PAPIER, concentrateurOptions } from "@/lib/concentrateurs";
import { concentrateursQueryOptions } from "@/lib/concentrateurs-query";

const NONE = "__none__";

export function ConcentrateurField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { data, error } = useQuery(concentrateursQueryOptions);
  const options = concentrateurOptions(data?.map((item) => item.name) ?? CONCENTRATEURS, value);
  return (
    <div className="space-y-2">
      <Label htmlFor="concentrateur">Concentrateur (PEC et remboursement)</Label>
      <Select value={value || NONE} onValueChange={(v) => onChange(v === NONE ? "" : v)}>
        <SelectTrigger id="concentrateur"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>Non renseigné</SelectItem>
          {options.map((c) => (
            <SelectItem key={c} value={c}>{c === PAPIER ? "Papier — pas de tiers payant" : c}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error && <p className="text-xs text-destructive">Impossible de charger les concentrateurs ajoutés.</p>}
    </div>
  );
}
