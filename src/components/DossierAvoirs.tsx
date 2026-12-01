import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Receipt } from 'lucide-react';

export function DossierAvoirs({ dossierId, enabled }: { dossierId: string; enabled: boolean }) {
  const { data: credits = [], isError } = useQuery({
    queryKey: ['avoirs', dossierId], enabled,
    queryFn: async () => {
      const { data, error } = await supabase.from('dossier_avoirs').select('*').eq('dossier_id', dossierId).order('date_avoir');
      if (error) throw error;
      return data ?? [];
    },
  });
  if (isError) return <p role="alert" className="text-sm text-destructive">Les avoirs n’ont pas pu être chargés.</p>;
  if (credits.length === 0) return null;
  return <section aria-label="Avoirs du dossier" className="mt-4 space-y-3 border-t pt-4">
    <h3 className="flex items-center gap-2 font-semibold"><Receipt className="h-4 w-4" />Avoirs · hors paiements</h3>
    <ul className="divide-y">
      {credits.map(credit => <li key={credit.id} className="flex flex-wrap items-start justify-between gap-2 py-2 text-sm">
        <div className="min-w-0"><p className="break-words font-medium">{credit.reference.startsWith('AV:') ? `Imputation AV · ${credit.facture_reference}` : credit.reference}</p>
          <p className="text-xs text-muted-foreground">{new Date(credit.date_avoir + 'T12:00:00').toLocaleDateString('fr-FR')} · {credit.facture_reference}</p>
          <p className="break-words text-xs text-muted-foreground">{credit.source}</p>
          {!credit.applique_rac && <p className="text-xs text-muted-foreground">Imputation au reste à charge à vérifier · non déduite une deuxième fois</p>}
        </div>
        <span className="shrink-0 font-semibold tabular-nums">−{Number(credit.montant).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €</span>
      </li>)}
    </ul>
  </section>;
}