import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CONCENTRATEURS, PAPIER } from "@/lib/concentrateurs";

const NONE = "__none__";

export function ConcentrateurField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const options = value && !(CONCENTRATEURS as readonly string[]).includes(value) ? [value, ...CONCENTRATEURS] : CONCENTRATEURS;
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
    </div>
  );
}
