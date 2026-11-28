CREATE OR REPLACE FUNCTION public.can_edit(_user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(_user_id, 'gerante'::public.app_role) OR _user_id IN ('28ad308e-8dff-45a2-b1b2-159a7fc7ef34'::uuid, '684da6b6-ab93-44b2-98fc-234b683512cf'::uuid)
$$;