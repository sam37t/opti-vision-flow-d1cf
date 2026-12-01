CREATE TABLE public.dossier_avoirs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), dossier_id uuid NOT NULL REFERENCES public.dossiers(id) ON DELETE CASCADE,
 reference text NOT NULL UNIQUE, facture_reference text NOT NULL DEFAULT '', date_avoir date NOT NULL,
 montant numeric NOT NULL CHECK (montant > 0), source text NOT NULL DEFAULT '', applique_rac boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.dossier_avoirs TO authenticated;
GRANT ALL ON public.dossier_avoirs TO service_role;
ALTER TABLE public.dossier_avoirs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read credit notes" ON public.dossier_avoirs FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Editors manage credit notes" ON public.dossier_avoirs FOR ALL TO authenticated USING (public.can_edit(auth.uid())) WITH CHECK (public.can_edit(auth.uid()));
INSERT INTO public.dossier_avoirs (dossier_id,reference,facture_reference,date_avoir,montant,source,applique_rac)
SELECT dossier_id,'AV:'||substring(note from 'F[0-9]+')||':'||id,substring(note from 'F[0-9]+'),date_paiement,montant,'Cosium AV — avoir imputé, référence de pièce à vérifier',true
FROM public.dossier_paiements WHERE note LIKE 'Acompte Cosium AV %';
CREATE OR REPLACE FUNCTION public.preserve_credit_only_update() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.avoir_commercial IS DISTINCT FROM OLD.avoir_commercial
 AND (to_jsonb(NEW) - ARRAY['avoir_commercial','reste_a_charge','updated_at','status','last_status_change_at','paiement_recu','paiement_recu_at','paiement_client_recu','paiement_client_recu_at','paiement_mutuelle_recu','paiement_mutuelle_recu_at'])
 = (to_jsonb(OLD) - ARRAY['avoir_commercial','reste_a_charge','updated_at','status','last_status_change_at','paiement_recu','paiement_recu_at','paiement_client_recu','paiement_client_recu_at','paiement_mutuelle_recu','paiement_mutuelle_recu_at']) THEN
 NEW.status:=OLD.status; NEW.last_status_change_at:=OLD.last_status_change_at;
 NEW.paiement_recu:=OLD.paiement_recu; NEW.paiement_recu_at:=OLD.paiement_recu_at;
 NEW.paiement_client_recu:=OLD.paiement_client_recu; NEW.paiement_client_recu_at:=OLD.paiement_client_recu_at;
 NEW.paiement_mutuelle_recu:=OLD.paiement_mutuelle_recu; NEW.paiement_mutuelle_recu_at:=OLD.paiement_mutuelle_recu_at;
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER zzz_preserve_credit_only_update BEFORE UPDATE ON public.dossiers FOR EACH ROW EXECUTE FUNCTION public.preserve_credit_only_update();
CREATE OR REPLACE FUNCTION public.reject_credit_as_payment() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.methode='avoir_commercial' OR NEW.note LIKE 'Acompte Cosium AV %' THEN RAISE EXCEPTION 'Un avoir doit être enregistré séparément, jamais comme paiement.'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER reject_credit_as_payment BEFORE INSERT OR UPDATE ON public.dossier_paiements FOR EACH ROW EXECUTE FUNCTION public.reject_credit_as_payment();