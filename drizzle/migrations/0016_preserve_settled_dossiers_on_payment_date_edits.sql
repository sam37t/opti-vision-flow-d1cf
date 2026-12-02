CREATE OR REPLACE FUNCTION public.sync_paiement_recu() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE v_client_due numeric; v_mutuelle_due numeric; v_ss_due numeric; v_ss_sum numeric; v_ss_last date; v_client_ok boolean; v_mutuelle_ok boolean; v_ss_ok boolean; v_part_dates_changed boolean:=false; v_explicit_total_date boolean:=false;
BEGIN
 IF TG_OP='UPDATE' THEN
  v_part_dates_changed:=NEW.paiement_client_recu_at IS DISTINCT FROM OLD.paiement_client_recu_at OR NEW.paiement_mutuelle_recu_at IS DISTINCT FROM OLD.paiement_mutuelle_recu_at;
  v_explicit_total_date:=NEW.paiement_recu_at IS DISTINCT FROM OLD.paiement_recu_at;
  IF OLD.status='regle' AND NEW.status='regle' AND NEW.paiement_client_recu IS NOT DISTINCT FROM OLD.paiement_client_recu AND NEW.paiement_mutuelle_recu IS NOT DISTINCT FROM OLD.paiement_mutuelle_recu THEN
   IF v_part_dates_changed AND NOT v_explicit_total_date AND NEW.paiement_recu THEN
    SELECT MAX(date_paiement) INTO v_ss_last FROM public.dossier_paiements WHERE dossier_id=NEW.id AND part='securite_sociale' AND methode<>'avoir_commercial' AND note NOT LIKE 'Acompte Cosium AV %';
    NEW.paiement_recu_at:=GREATEST(NEW.paiement_client_recu_at,NEW.paiement_mutuelle_recu_at,v_ss_last);
   END IF;
   RETURN NEW;
  END IF;
 END IF;
 v_client_due:=GREATEST(0,COALESCE(NEW.reste_a_charge,0)); v_mutuelle_due:=GREATEST(0,COALESCE(NEW.montant_pec,0)); v_ss_due:=GREATEST(0,ROUND(COALESCE(NEW.montant_ss,0)*100));
 SELECT COALESCE(SUM(ROUND(montant*100)),0),MAX(date_paiement) INTO v_ss_sum,v_ss_last FROM public.dossier_paiements WHERE dossier_id=NEW.id AND part='securite_sociale' AND methode<>'avoir_commercial' AND note NOT LIKE 'Acompte Cosium AV %';
 v_client_ok:=(v_client_due<=0) OR COALESCE(NEW.paiement_client_recu,false); v_mutuelle_ok:=(v_mutuelle_due<=0) OR COALESCE(NEW.paiement_mutuelle_recu,false); v_ss_ok:=v_ss_sum>=v_ss_due;
 IF NOT COALESCE(NEW.paiement_client_recu,false) THEN NEW.paiement_client_recu_at:=NULL; END IF;
 IF NOT COALESCE(NEW.paiement_mutuelle_recu,false) THEN NEW.paiement_mutuelle_recu_at:=NULL; END IF;
 IF v_client_ok AND v_mutuelle_ok AND v_ss_ok AND (v_client_due>0 OR v_mutuelle_due>0 OR v_ss_due>0 OR NEW.paiement_client_recu OR NEW.paiement_mutuelle_recu) THEN
  NEW.paiement_recu:=true;
  IF v_part_dates_changed AND NOT v_explicit_total_date THEN NEW.paiement_recu_at:=GREATEST(NEW.paiement_client_recu_at,NEW.paiement_mutuelle_recu_at,v_ss_last);
  ELSE NEW.paiement_recu_at:=COALESCE(NEW.paiement_recu_at,GREATEST(NEW.paiement_client_recu_at,NEW.paiement_mutuelle_recu_at,v_ss_last)); END IF;
 ELSIF NOT(v_client_ok AND v_mutuelle_ok AND v_ss_ok) THEN NEW.paiement_recu:=false; NEW.paiement_recu_at:=NULL; END IF;
 RETURN NEW;
END; $$;
CREATE OR REPLACE FUNCTION public.sync_dossier_from_paiements() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE did uuid; event_part text; cp numeric; mp numeric; ss numeric; cd date; md date; sd date; c_due numeric; m_due numeric; ss_due numeric; cok boolean; mok boolean; ssok boolean; full_paid boolean; d record;
BEGIN
 IF TG_OP='DELETE' THEN
 IF OLD.methode='avoir_commercial' OR OLD.note LIKE 'Acompte Cosium AV %' THEN RETURN NULL; END IF; event_part:=OLD.part;
 ELSE
 IF NEW.methode='avoir_commercial' OR NEW.note LIKE 'Acompte Cosium AV %' THEN RETURN NULL; END IF; event_part:=NEW.part;
 END IF;
 did:=COALESCE(NEW.dossier_id,OLD.dossier_id); SELECT * INTO d FROM public.dossiers WHERE id=did;
 IF NOT FOUND THEN RETURN NULL; END IF;
 IF TG_OP='UPDATE' AND NEW.date_paiement IS DISTINCT FROM OLD.date_paiement AND (to_jsonb(NEW)-ARRAY['date_paiement','updated_at'])=(to_jsonb(OLD)-ARRAY['date_paiement','updated_at']) THEN
  SELECT MAX(date_paiement) FILTER(WHERE part='client'),MAX(date_paiement) FILTER(WHERE part='mutuelle'),MAX(date_paiement) FILTER(WHERE part='securite_sociale') INTO cd,md,sd FROM public.dossier_paiements WHERE dossier_id=did AND methode<>'avoir_commercial' AND note NOT LIKE 'Acompte Cosium AV %';
  UPDATE public.dossiers SET
   paiement_client_recu_at=CASE WHEN d.paiement_client_recu AND event_part='client' THEN cd ELSE d.paiement_client_recu_at END,
   paiement_mutuelle_recu_at=CASE WHEN d.paiement_mutuelle_recu AND event_part='mutuelle' THEN md ELSE d.paiement_mutuelle_recu_at END,
   paiement_recu_at=CASE WHEN d.paiement_recu THEN GREATEST(CASE WHEN d.paiement_client_recu AND event_part='client' THEN cd ELSE d.paiement_client_recu_at END,CASE WHEN d.paiement_mutuelle_recu AND event_part='mutuelle' THEN md ELSE d.paiement_mutuelle_recu_at END,sd) ELSE d.paiement_recu_at END
   WHERE id=did;
  RETURN NULL;
 END IF;
 IF event_part='securite_sociale' AND d.status IN('regle','refuse','sans_suite_client') THEN RETURN NULL; END IF;
 SELECT COALESCE(SUM(ROUND(montant*100)) FILTER(WHERE part='client'),0),COALESCE(SUM(ROUND(montant*100)) FILTER(WHERE part='mutuelle'),0),COALESCE(SUM(ROUND(montant*100)) FILTER(WHERE part='securite_sociale'),0),MAX(date_paiement) FILTER(WHERE part='client'),MAX(date_paiement) FILTER(WHERE part='mutuelle'),MAX(date_paiement) FILTER(WHERE part='securite_sociale')
 INTO cp,mp,ss,cd,md,sd FROM public.dossier_paiements WHERE dossier_id=did AND methode<>'avoir_commercial' AND note NOT LIKE 'Acompte Cosium AV %';
 c_due:=GREATEST(0,ROUND(COALESCE(d.reste_a_charge,0)*100));m_due:=GREATEST(0,ROUND(COALESCE(d.montant_pec,0)*100));ss_due:=GREATEST(0,ROUND(COALESCE(d.montant_ss,0)*100));
 cok:=CASE WHEN cp>0 THEN cp>=c_due WHEN event_part='client' THEN false ELSE COALESCE(d.paiement_client_recu,false) END;
 mok:=CASE WHEN mp>0 THEN mp>=m_due WHEN event_part='mutuelle' THEN false ELSE COALESCE(d.paiement_mutuelle_recu,false) END;
 ssok:=ss>=ss_due;full_paid:=(c_due=0 OR cok) AND (m_due=0 OR mok) AND ssok AND (cp+mp+ss>0 OR cok OR mok);
 UPDATE public.dossiers SET paiement_client_recu=cok,paiement_client_recu_at=CASE WHEN cok THEN COALESCE(cd,d.paiement_client_recu_at) ELSE NULL END,
 paiement_mutuelle_recu=mok,paiement_mutuelle_recu_at=CASE WHEN mok THEN COALESCE(md,d.paiement_mutuelle_recu_at) ELSE NULL END,
 paiement_recu=full_paid,paiement_recu_at=CASE WHEN full_paid THEN GREATEST(cd,md,sd,d.paiement_client_recu_at,d.paiement_mutuelle_recu_at) ELSE NULL END,
 status=CASE WHEN d.status IN('refuse','sans_suite_client') THEN d.status WHEN m_due>0 AND mp=0 AND NOT mok THEN CASE WHEN d.facture_cosium OR d.facture_client THEN 'facture'::public.dossier_status ELSE d.status END
 WHEN full_paid THEN 'regle'::public.dossier_status WHEN cp+mp+ss>0 OR cok OR mok THEN 'regle_partiel'::public.dossier_status ELSE CASE WHEN d.facture_cosium OR d.facture_client THEN 'facture'::public.dossier_status ELSE d.status END END WHERE id=did;
 RETURN NULL;
END; $$;
DO $$ DECLARE did uuid:=gen_random_uuid(); pid uuid; before_row jsonb; after_row jsonb;
BEGIN BEGIN
 INSERT INTO public.dossiers(id,client_nom,client_prenom,montant_devis,montant_pec,facture_cosium,facture_cosium_at,status) VALUES(did,'REGRESSION_DATE','TEMPORAIRE',10,0,true,'2026-10-01','facture');
 INSERT INTO public.dossier_paiements(dossier_id,part,montant,methode,date_paiement) VALUES(did,'client',10,'carte_credit','2026-11-28') RETURNING id INTO pid;
 SELECT to_jsonb(d) INTO before_row FROM public.dossiers d WHERE id=did;
 IF before_row->>'status'<>'regle' THEN RAISE EXCEPTION 'Fixture must be settled'; END IF;
 UPDATE public.dossier_paiements SET date_paiement='2026-11-27' WHERE id=pid;
 SELECT to_jsonb(d) INTO after_row FROM public.dossiers d WHERE id=did;
 IF after_row->>'paiement_client_recu_at'<>'2026-11-27' OR after_row->>'paiement_recu_at'<>'2026-11-27' THEN RAISE EXCEPTION 'Date correction must propagate to dossier'; END IF;
 IF (before_row-ARRAY['paiement_client_recu_at','paiement_recu_at','updated_at']) IS DISTINCT FROM (after_row-ARRAY['paiement_client_recu_at','paiement_recu_at','updated_at']) THEN RAISE EXCEPTION 'Date-only edit changed settled state or other fields'; END IF;
 RAISE SQLSTATE 'Z0001' USING MESSAGE='rollback regression fixtures';
 EXCEPTION WHEN SQLSTATE 'Z0001' THEN NULL; END;
END; $$;