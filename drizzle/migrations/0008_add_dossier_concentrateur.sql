ALTER TABLE public.dossiers ADD COLUMN IF NOT EXISTS concentrateur text NOT NULL DEFAULT '';

UPDATE public.dossiers SET concentrateur = CASE
  WHEN lower(trim(mutuelle)) IN ('papiers','papier') OR lower(mutuelle) LIKE 'henner%amis%' OR lower(mutuelle) LIKE 'henner et amis%' THEN 'Papier'
  WHEN lower(mutuelle) LIKE '%dynalis%' OR lower(mutuelle) LIKE '%apgis%' THEN 'APGIS'
  WHEN lower(mutuelle) LIKE 'aon%' OR lower(mutuelle) LIKE 'sp%sant%' OR lower(trim(mutuelle)) = 'sp' THEN 'SP Santé'
  WHEN lower(mutuelle) LIKE '%viamedis%' OR lower(mutuelle) LIKE 'g%n%ration%' THEN 'Viamedis'
  WHEN lower(mutuelle) LIKE '%almerys%' THEN 'Almerys'
  WHEN lower(mutuelle) LIKE '%harmonie%' OR lower(mutuelle) LIKE '%oxantis%' OR lower(trim(mutuelle)) = 'mnt' THEN 'Oxantis'
  WHEN lower(mutuelle) LIKE '%mercer%' THEN 'Mercer'
  WHEN lower(mutuelle) LIKE '%filhet%' THEN 'Filhet-Allard'
  WHEN lower(mutuelle) LIKE '%ociane%' THEN 'Ociane'
  WHEN lower(mutuelle) LIKE 'isant%' THEN 'Isanté'
  WHEN lower(mutuelle) LIKE 'kor%lio%' THEN 'Korélio'
  WHEN lower(trim(mutuelle)) IN ('cmu','css') THEN 'Ameli (CSS)'
  ELSE ''
END
WHERE concentrateur = '';