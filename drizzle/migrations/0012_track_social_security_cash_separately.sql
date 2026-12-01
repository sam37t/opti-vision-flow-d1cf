CREATE UNIQUE INDEX dossier_paiements_cosium_tpsv_note_unique ON public.dossier_paiements(note) WHERE note LIKE 'Cosium TPSV %';
CREATE OR REPLACE FUNCTION public.sync_paiement_recu() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE v_client_due numeric; v_mutuelle_due numeric; v_ss_due numeric; v_ss_sum numeric; v_ss_last date; v_client_ok boolean; v_mutuelle_ok boolean; v_ss_ok boolean;
BEGIN
 IF TG_OP='UPDATE' AND OLD.status='regle' AND NEW.status='regle' AND NEW.paiement_client_recu IS NOT DISTINCT FROM OLD.paiement_client_recu AND NEW.paiement_mutuelle_recu IS NOT DISTINCT FROM OLD.paiement_mutuelle_recu AND NEW.paiement_recu_at IS NOT DISTINCT FROM OLD.paiement_recu_at THEN RETURN NEW; END IF;
 v_client_due:=GREATEST(0,COALESCE(NEW.reste_a_charge,0)); v_mutuelle_due:=GREATEST(0,COALESCE(NEW.montant_pec,0)); v_ss_due:=GREATEST(0,ROUND(COALESCE(NEW.montant_ss,0)*100));
 SELECT COALESCE(SUM(ROUND(montant*100)),0),MAX(date_paiement) INTO v_ss_sum,v_ss_last FROM public.dossier_paiements WHERE dossier_id=NEW.id AND part='securite_sociale' AND methode<>'avoir_commercial' AND note NOT LIKE 'Acompte Cosium AV %';
 v_client_ok:=(v_client_due<=0) OR COALESCE(NEW.paiement_client_recu,false); v_mutuelle_ok:=(v_mutuelle_due<=0) OR COALESCE(NEW.paiement_mutuelle_recu,false); v_ss_ok:=v_ss_sum>=v_ss_due;
 IF v_client_ok AND v_mutuelle_ok AND v_ss_ok AND (v_client_due>0 OR v_mutuelle_due>0 OR v_ss_due>0 OR NEW.paiement_client_recu OR NEW.paiement_mutuelle_recu) THEN
 NEW.paiement_recu:=true; NEW.paiement_recu_at:=COALESCE(NEW.paiement_recu_at,GREATEST(NEW.paiement_client_recu_at,NEW.paiement_mutuelle_recu_at,v_ss_last));
 ELSIF NOT(v_client_ok AND v_mutuelle_ok AND v_ss_ok) THEN NEW.paiement_recu:=false; NEW.paiement_recu_at:=NULL; END IF;
 IF NOT COALESCE(NEW.paiement_client_recu,false) THEN NEW.paiement_client_recu_at:=NULL; END IF;
 IF NOT COALESCE(NEW.paiement_mutuelle_recu,false) THEN NEW.paiement_mutuelle_recu_at:=NULL; END IF;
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
DO $$ DECLARE did uuid:=gen_random_uuid(); state public.dossier_status;
BEGIN BEGIN
 INSERT INTO public.dossiers(id,client_nom,client_prenom,montant_devis,montant_pec,montant_ss,facture_cosium,status) VALUES(did,'REGRESSION','SS',100.09,100,0.09,true,'facture');
 INSERT INTO public.dossier_paiements(dossier_id,part,montant,methode) VALUES(did,'mutuelle',100,'virement');
 SELECT status INTO state FROM public.dossiers WHERE id=did; IF state='regle' THEN RAISE EXCEPTION 'Missing 9 cents must not be settled'; END IF;
 INSERT INTO public.dossier_paiements(dossier_id,part,montant,methode) VALUES(did,'securite_sociale',0.08,'virement');
 SELECT status INTO state FROM public.dossiers WHERE id=did; IF state='regle' THEN RAISE EXCEPTION '8 cents cannot settle an expected 9 cents'; END IF;
 INSERT INTO public.dossier_paiements(dossier_id,part,montant,methode) VALUES(did,'securite_sociale',0.01,'virement');
 SELECT status INTO state FROM public.dossiers WHERE id=did; IF state<>'regle' THEN RAISE EXCEPTION 'Exact social payment must settle the remaining 9 cents'; END IF;
 RAISE SQLSTATE 'Z0001' USING MESSAGE='rollback regression fixtures'; EXCEPTION WHEN SQLSTATE 'Z0001' THEN NULL; END; END; $$;