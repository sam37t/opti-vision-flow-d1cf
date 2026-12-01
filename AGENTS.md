# Architecture rules

- Load the dossier distribution view lazily and derive its aggregates from the filtered dossier list; this keeps the default Kanban lightweight and avoids duplicate data requests.
- Persist distribution drill-down and display mode in search parameters, and select matching rows from the existing filtered results; dossier return links retain the selection without another data request.
- Use the shared dossier-priority comparator for filtered results: quote and unpaid transmission delays use their stage dates, other statuses use the last status change; display one matching delay counter across list and Kanban to avoid contradictory ages.
- Database writes go through public.can_edit (gérante role or Rémi); other staff are read-only, per owner's rule.
- Dossiers carry `concentrateur` (PEC/reimbursement portal) separate from `mutuelle`; "no TP" is decided by src/lib/concentrateurs.ts `isSansTp` everywhere amounts are computed, so mutuelle/client due stay consistent.
- isSansTp also treats Dynalis + lentilles as no-TP (owner rule: Dynalis never pays TP for lenses).
