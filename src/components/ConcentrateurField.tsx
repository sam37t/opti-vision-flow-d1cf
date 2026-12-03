import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useId } from "react";
import { useQuery } from "@tanstack/react-query";
import { CONCENTRATEURS, PAPIER, concentrateurOptions } from "@/lib/concentrateurs";
import { concentrateursQueryOptions } from "@/lib/concentrateurs-query";

export function ConcentrateurField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const id = useId();
  const { data, error } = useQuery(concentrateursQueryOptions);
  const options = concentrateurOptions([...CONCENTRATEURS, ...(data?.map((item) => item.name) ?? [])], value);
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>Concentrateur (PEC et remboursement)</Label>
      <Input
        id={id}
        value={value}
        list={`${id}-options`}
        maxLength={120}
        placeholder="Tapez ou choisissez"
        onChange={(event) => onChange(event.target.value)}
      />
      <datalist id={`${id}-options`}>
        {options.map((c) => (
          <option key={c} value={c}>{c === PAPIER ? "Papier — pas de tiers payant" : c}</option>
        ))}
      </datalist>
      {error && <p className="text-xs text-destructive">Impossible de charger les concentrateurs ajoutés.</p>}
    </div>
  );
}
