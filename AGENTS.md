# Architecture rules

- Date editors keep a local draft until explicit save, use calendar-only payment dates in Europe/Paris, and refresh dossier/history/invoice caches after writes; this prevents keystroke writes and stale statuses.

- Concentrator fields allow free-text entry and suggest the shared staff-readable `concentrateurs` catalogue plus built-ins; keep manual and historical selections, with catalogue writes restricted to `can_edit` and query invalidation after additions, so direct insurer portals are not forced to another platform.

- Monthly accounting reminders use Europe/Paris calendar dates and per-user session dismissal; keep date eligibility in a tested browser-safe helper to avoid SSR hydration differences.

- Accounting reads a private, dated Cosium export snapshot through a staff-authenticated server function; never bundle company financial records into the public client or treat the snapshot as live synchronization.
- Accounting sums signed invoices and credit notes in integer cents, excludes quotes, and derives collected VAT from exported TTC minus HT; payable VAT and profit remain unavailable without purchase/expense data.
- Keep Cosium settlement summary separate from cash-bank confirmation and invoice balances; AV allocations and summary/detail differences must not be silently treated as new cash receipts.
- Store dossier credit notes in dossier_avoirs separately from dossier_paiements; use cash-payments guards in every receipt aggregate and preserve status/payment confirmations on credit-only edits, so credit cancellations never become cash evidence.
- Track social-security receipts as the distinct securite_sociale ledger part in integer cents and filter cash totals by receipt dates; use dossier-balances for live credit-review rows while keeping issued-document VAT separate, so small public-insurance receipts never reduce client or mutual balances.

- Load the dossier distribution view lazily and derive its aggregates from the filtered dossier list; this keeps the default Kanban lightweight and avoids duplicate data requests.
- Persist distribution drill-down and display mode in search parameters, and select matching rows from the existing filtered results; dossier return links retain the selection without another data request.
- Use the shared dossier-priority comparator for filtered results: quote and unpaid transmission delays use their stage dates, other statuses use the last status change; display one matching delay counter across list and Kanban to avoid contradictory ages.
- Database writes go through public.can_edit (gérante role or Rémi); other staff are read-only, per owner's rule.
- Dossiers carry `concentrateur` (PEC/reimbursement portal) separate from `mutuelle`; "no TP" is decided by src/lib/concentrateurs.ts `isSansTp` everywhere amounts are computed, so mutuelle/client due stay consistent.
- isSansTp also treats Dynalis + lentilles as no-TP (owner rule: Dynalis never pays TP for lenses).
- Bank statement data on the accounting page is stored as monthly/category aggregates only (accounting-bank.server.ts), never line-level transactions, to keep private banking detail out of payloads.
- Dossier renewal prefills /dossiers/new via ?renew=<id> and a tested note helper (src/lib/renewal.ts); the old dossier is never modified.
