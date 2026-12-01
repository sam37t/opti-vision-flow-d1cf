import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { equilibrationRows } from './dossier-balances';

export const getAccounting = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: staff, error } = await context.supabase.rpc('is_staff', { _user_id: context.userId });
    if (error || !staff) throw new Error('Accès réservé à l’équipe Optic House.');
    setResponseHeader('Cache-Control', 'private, no-store');
    const { accountingSnapshot } = await import('./accounting-snapshot.server');
    const { bankSnapshot } = await import('./accounting-bank.server');
    const { socialSecurityReview } = await import('./accounting-ss-review.server');
    const [dossiers, payments, credits] = await Promise.all([
      context.supabase.from('dossiers').select('id,client_nom,client_prenom,status,type_dossier,mutuelle,concentrateur,montant_devis,montant_pec,montant_ss,reste_a_charge,avoir_commercial,facture_cosium,facture_client,facture_cosium_at,created_at,paiement_client_recu,paiement_recu').range(0, 9999),
      context.supabase.from('dossier_paiements').select('dossier_id,part,montant,methode,note,date_paiement').range(0, 9999),
      context.supabase.from('dossier_avoirs').select('dossier_id,reference,facture_reference,montant,applique_rac').range(0, 9999),
    ]);
    if (dossiers.error || payments.error || credits.error) throw new Error('Impossible de charger le suivi des avoirs et de la Sécurité sociale.');
    return { ...accountingSnapshot, bank: bankSnapshot, equilibration: equilibrationRows(dossiers.data ?? [], payments.data ?? [], credits.data ?? [], accountingSnapshot.documents), socialSecurityReview };
  });