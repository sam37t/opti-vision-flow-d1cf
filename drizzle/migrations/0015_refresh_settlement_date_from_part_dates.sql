CREATE OR REPLACE FUNCTION public.sync_paiement_recu() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE v_client_due numeric; v_mutuelle_due numeric; v_ss_due numeric; v_ss_sum numeric; v_ss_last date; v_client_ok boolean; v_mutuelle_ok boolean; v_ss_ok boolean; v_part_dates_changed boolean:=false; v_explicit_total_date boolean:=false;
BEGIN
 IF TG_OP='UPDATE' THEN
  v_part_dates_changed:=NEW.paiement_client_recu_at IS DISTINCT FROM OLD.paiement_client_recu_at OR NEW.paiement_mutuelle_recu_at IS DISTINCT FROM OLD.paiement_mutuelle_recu_at;
  v_explicit_total_date:=NEW.paiement_recu_at IS DISTINCT FROM OLD.paiement_recu_at;
  IF OLD.status='regle' AND NEW.status='regle' AND NEW.paiement_client_recu IS NOT DISTINCT FROM OLD.paiement_client_recu AND NEW.paiement_mutuelle_recu IS NOT DISTINCT FROM OLD.paiement_mutuelle_recu AND NOT v_explicit_total_date AND NOT v_part_dates_changed THEN RETURN NEW; END IF;
 END IF;
 v_client_due:=GREATEST(0,COALESCE(NEW.reste_a_charge,0)); v_mutuelle_due:=GREATEST(0,COALESCE(NEW.montant_pec,0)); v_ss_due:=GREATEST(0,ROUND(COALESCE(NEW.montant_ss,0)*100));
 SELECT COALESCE(SUM(ROUND(montant*100)),0),MAX(date_paiement) INTO v_ss_sum,v_ss_last FROM public.dossier_paiements WHERE dossier_id=NEW.id AND part='securite_sociale' AND methode<>'avoir_commercial' AND note NOT LIKE 'Acompte Cosium AV %';
 v_client_ok:=(v_client_due<=0) OR COALESCE(NEW.paiement_client_recu,false); v_mutuelle_ok:=(v_mutuelle_due<=0) OR COALESCE(NEW.paiement_mutuelle_recu,false); v_ss_ok:=v_ss_sum>=v_ss_due;
 IF NOT COALESCE(NEW.paiement_client_recu,false) THEN NEW.paiement_client_recu_at:=NULL; END IF;
 IF NOT COALESCE(NEW.paiement_mutuelle_recu,false) THEN NEW.paiement_mutuelle_recu_at:=NULL; END IF;
 IF v_client_ok AND v_mutuelle_ok AND v_ss_ok AND (v_client_due>0 OR v_mutuelle_due>0 OR v_ss_due>0 OR NEW.paiement_client_recu OR NEW.paiement_mutuelle_recu) THEN
  NEW.paiement_recu:=true;
  IF v_part_dates_changed AND NOT v_explicit_total_date THEN
   NEW.paiement_recu_at:=GREATEST(NEW.paiement_client_recu_at,NEW.paiement_mutuelle_recu_at,v_ss_last);
  ELSE
   NEW.paiement_recu_at:=COALESCE(NEW.paiement_recu_at,GREATEST(NEW.paiement_client_recu_at,NEW.paiement_mutuelle_recu_at,v_ss_last));
  END IF;
 ELSIF NOT(v_client_ok AND v_mutuelle_ok AND v_ss_ok) THEN NEW.paiement_recu:=false; NEW.paiement_recu_at:=NULL; END IF;
 RETURN NEW;
END; $$;
DO $$ DECLARE did uuid:=gen_random_uuid(); d record;
BEGIN BEGIN
 INSERT INTO public.dossiers(id,client_nom,client_prenom,montant_devis,montant_pec,facture_cosium,facture_cosium_at,status) VALUES(did,'REGRESSION_DATE','TEMPORAIRE',150,100,true,'2026-10-01','facture');
 UPDATE public.dossiers SET paiement_client_recu=true,paiement_client_recu_at='2026-10-12',paiement_mutuelle_recu=true,paiement_mutuelle_recu_at='2026-11-28',paiement_recu=true,paiement_recu_at='2026-11-28' WHERE id=did;
 SELECT * INTO d FROM public.dossiers WHERE id=did;
 IF d.status<>'regle' OR d.paiement_recu_at<>'2026-11-28' THEN RAISE EXCEPTION 'Payment date must persist and settle the dossier'; END IF;
 UPDATE public.dossiers SET paiement_mutuelle_recu_at='2026-11-29' WHERE id=did;
 SELECT * INTO d FROM public.dossiers WHERE id=did;
 IF d.paiement_recu_at<>'2026-11-29' OR d.paiement_client_recu_at<>'2026-10-12' THEN RAISE EXCEPTION 'Mutual date correction must refresh aggregate without changing client date'; END IF;
 UPDATE public.dossiers SET paiement_mutuelle_recu_at='2026-11-27' WHERE id=did;
 SELECT * INTO d FROM public.dossiers WHERE id=did;
 IF d.paiement_recu_at<>'2026-11-27' THEN RAISE EXCEPTION 'Earlier correction must not leave the previous aggregate date'; END IF;
 RAISE SQLSTATE 'Z0001' USING MESSAGE='rollback regression fixtures';
 EXCEPTION WHEN SQLSTATE 'Z0001' THEN NULL; END;
END; $$;