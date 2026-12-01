CREATE OR REPLACE FUNCTION public.sync_dossier_from_paiements() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
 v_dossier_id uuid; v_client_sum numeric; v_mutuelle_sum numeric; v_client_last date; v_mutuelle_last date;
 v_client_due numeric; v_mutuelle_due numeric; v_client_ok boolean; v_mutuelle_ok boolean; d record;
BEGIN
 IF TG_OP='DELETE' THEN
  IF OLD.methode='avoir_commercial' OR OLD.note LIKE 'Acompte Cosium AV %' THEN RETURN NULL; END IF;
 ELSE
  IF NEW.methode='avoir_commercial' OR NEW.note LIKE 'Acompte Cosium AV %' THEN RETURN NULL; END IF;
 END IF;
 v_dossier_id:=COALESCE(NEW.dossier_id,OLD.dossier_id);
 SELECT * INTO d FROM public.dossiers WHERE id=v_dossier_id;
 IF NOT FOUND THEN RETURN NULL; END IF;
 SELECT COALESCE(SUM(montant) FILTER(WHERE part='client'),0),COALESCE(SUM(montant) FILTER(WHERE part='mutuelle'),0),MAX(date_paiement) FILTER(WHERE part='client'),MAX(date_paiement) FILTER(WHERE part='mutuelle')
 INTO v_client_sum,v_mutuelle_sum,v_client_last,v_mutuelle_last FROM public.dossier_paiements WHERE dossier_id=v_dossier_id AND methode<>'avoir_commercial' AND note NOT LIKE 'Acompte Cosium AV %';
 v_client_due:=GREATEST(0,COALESCE(d.reste_a_charge,0)); v_mutuelle_due:=GREATEST(0,COALESCE(d.montant_pec,0));
 v_client_ok:=v_client_sum>0 AND v_client_sum>=v_client_due-0.01;
 v_mutuelle_ok:=v_mutuelle_sum>0 AND v_mutuelle_sum>=v_mutuelle_due-0.01;
 UPDATE public.dossiers SET paiement_client_recu=v_client_ok,paiement_client_recu_at=CASE WHEN v_client_ok THEN v_client_last ELSE NULL END,
 paiement_mutuelle_recu=v_mutuelle_ok,paiement_mutuelle_recu_at=CASE WHEN v_mutuelle_ok THEN v_mutuelle_last ELSE NULL END,
 paiement_recu=(v_client_sum+v_mutuelle_sum>0 AND v_client_sum>=v_client_due-0.01 AND v_mutuelle_sum>=v_mutuelle_due-0.01),
 paiement_recu_at=CASE WHEN v_client_sum+v_mutuelle_sum>0 AND v_client_sum>=v_client_due-0.01 AND v_mutuelle_sum>=v_mutuelle_due-0.01 THEN GREATEST(v_client_last,v_mutuelle_last) ELSE NULL END,
 status=CASE WHEN d.status IN ('refuse','sans_suite_client') THEN d.status
 WHEN v_mutuelle_due>0 AND v_mutuelle_sum=0 THEN CASE WHEN d.facture_cosium OR d.facture_client THEN 'facture'::public.dossier_status ELSE d.status END
 WHEN v_client_sum+v_mutuelle_sum=0 THEN CASE WHEN d.facture_cosium OR d.facture_client THEN 'facture'::public.dossier_status ELSE d.status END
 WHEN v_client_sum>=v_client_due-0.01 AND v_mutuelle_sum>=v_mutuelle_due-0.01 THEN 'regle'::public.dossier_status
 ELSE 'regle_partiel'::public.dossier_status END WHERE id=v_dossier_id;
 RETURN NULL;
END; $$;
COMMENT ON FUNCTION public.sync_dossier_from_paiements() IS 'Credit notes are not cash. An unpaid expected mutual share keeps an imported/invoiced dossier invoiced.';