CREATE OR REPLACE FUNCTION public.can_edit(_user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(_user_id, 'gerante'::public.app_role) OR _user_id = '28ad308e-8dff-45a2-b1b2-159a7fc7ef34'::uuid
$$;

DROP POLICY IF EXISTS "Staff can insert dossiers" ON public.dossiers;
DROP POLICY IF EXISTS "Staff can update dossiers" ON public.dossiers;
DROP POLICY IF EXISTS "Creator or gerante can delete dossiers" ON public.dossiers;
CREATE POLICY "Editors can insert dossiers" ON public.dossiers FOR INSERT TO authenticated WITH CHECK (public.can_edit(auth.uid()) AND created_by = auth.uid());
CREATE POLICY "Editors can update dossiers" ON public.dossiers FOR UPDATE TO authenticated USING (public.can_edit(auth.uid())) WITH CHECK (public.can_edit(auth.uid()));
CREATE POLICY "Editors can delete dossiers" ON public.dossiers FOR DELETE TO authenticated USING (public.can_edit(auth.uid()));

DROP POLICY IF EXISTS "Staff can insert history" ON public.dossier_history;
CREATE POLICY "Editors can insert history" ON public.dossier_history FOR INSERT TO authenticated WITH CHECK (public.can_edit(auth.uid()));

DROP POLICY IF EXISTS "Staff can insert notes" ON public.dossier_notes;
DROP POLICY IF EXISTS "Authors can update their own dossier notes" ON public.dossier_notes;
DROP POLICY IF EXISTS "Authors can delete own notes" ON public.dossier_notes;
CREATE POLICY "Editors can insert notes" ON public.dossier_notes FOR INSERT TO authenticated WITH CHECK (public.can_edit(auth.uid()) AND author_id = auth.uid());
CREATE POLICY "Editor authors can update notes" ON public.dossier_notes FOR UPDATE TO authenticated USING (public.can_edit(auth.uid()) AND auth.uid() = author_id) WITH CHECK (public.can_edit(auth.uid()) AND auth.uid() = author_id);
CREATE POLICY "Editor authors can delete notes" ON public.dossier_notes FOR DELETE TO authenticated USING (public.can_edit(auth.uid()) AND auth.uid() = author_id);

DROP POLICY IF EXISTS "Staff can insert dossier paiements" ON public.dossier_paiements;
DROP POLICY IF EXISTS "Staff can update dossier paiements" ON public.dossier_paiements;
DROP POLICY IF EXISTS "Staff can delete dossier paiements" ON public.dossier_paiements;
CREATE POLICY "Editors can insert paiements" ON public.dossier_paiements FOR INSERT TO authenticated WITH CHECK (public.can_edit(auth.uid()));
CREATE POLICY "Editors can update paiements" ON public.dossier_paiements FOR UPDATE TO authenticated USING (public.can_edit(auth.uid())) WITH CHECK (public.can_edit(auth.uid()));
CREATE POLICY "Editors can delete paiements" ON public.dossier_paiements FOR DELETE TO authenticated USING (public.can_edit(auth.uid()));

DROP POLICY IF EXISTS "Staff can manage import staging" ON public.dossiers_import_staging;
CREATE POLICY "Editors can manage import staging" ON public.dossiers_import_staging FOR ALL TO authenticated USING (public.can_edit(auth.uid())) WITH CHECK (public.can_edit(auth.uid()));

DROP POLICY IF EXISTS "Staff can insert mutuelle credentials" ON public.mutuelle_credentials;
DROP POLICY IF EXISTS "Staff can update mutuelle credentials" ON public.mutuelle_credentials;
DROP POLICY IF EXISTS "Staff can delete mutuelle credentials" ON public.mutuelle_credentials;
CREATE POLICY "Editors can insert credentials" ON public.mutuelle_credentials FOR INSERT TO authenticated WITH CHECK (public.can_edit(auth.uid()));
CREATE POLICY "Editors can update credentials" ON public.mutuelle_credentials FOR UPDATE TO authenticated USING (public.can_edit(auth.uid())) WITH CHECK (public.can_edit(auth.uid()));
CREATE POLICY "Editors can delete credentials" ON public.mutuelle_credentials FOR DELETE TO authenticated USING (public.can_edit(auth.uid()));

DROP POLICY IF EXISTS "Auth can insert mutuelles" ON public.mutuelles;
CREATE POLICY "Editors can insert mutuelles" ON public.mutuelles FOR INSERT TO authenticated WITH CHECK (public.can_edit(auth.uid()));

DROP POLICY IF EXISTS "Staff can insert types_verres" ON public.types_verres;
DROP POLICY IF EXISTS "Staff can delete types_verres" ON public.types_verres;
CREATE POLICY "Editors can insert types_verres" ON public.types_verres FOR INSERT TO authenticated WITH CHECK (public.can_edit(auth.uid()));
CREATE POLICY "Editors can delete types_verres" ON public.types_verres FOR DELETE TO authenticated USING (public.can_edit(auth.uid()));

DROP POLICY IF EXISTS "Users send messages as themselves" ON public.messages;
CREATE POLICY "Editors send messages as themselves" ON public.messages FOR INSERT TO authenticated WITH CHECK (public.can_edit(auth.uid()) AND auth.uid() = sender_id);