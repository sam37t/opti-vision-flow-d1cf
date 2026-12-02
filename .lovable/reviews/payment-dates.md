# Dates de paiement — contrôle du 2 décembre 2026

Règle : une date saisie doit être enregistrée entièrement et rester après rechargement ; confirmer un paiement doit actualiser le statut sans écraser les autres dates. Un changement de date seul ne change pas les confirmations, montants ou statuts des dossiers déjà réglés.

## Surfaces examinées
- Fiche dossier / suivi : code lu, enregistrement explicite des dates, données relues et caches fiche/historique/liste/accueil/factures/comptabilité actualisés. Dates client, mutuelle et règlement global distinctes. Parcours connecté exécuté.
- Fiche dossier / registre de paiements : code lu ; date modifiable, validation calendrier et jour France, date-only update sans recalcul des confirmations. Ajout et correction exécutés sur dossier temporaire.
- Factures : code lu ; remplacement de l'enregistrement au blur par sauvegarde explicite, pas de date du jour affichée à la place d'une date confirmée inconnue. Correction connectée exécutée et relue dans la fiche.
- Import / création et fusion : code lu ; les dates d'achat ne sont plus inventées comme dates de paiement à la création. Les confirmations existantes ne sont pas écrasées par ce correctif. Fusion ne saisit pas de date de paiement. Aucun import exécuté sur les données réelles.
- Nouveau dossier : code lu ; aucune confirmation ou date de paiement à la création.
- Liste/Kanban/Appeler mutuelle : code de requête et agrégations lu ; statut lu des dossiers, aucun éditeur de date de paiement. Caches invalidés après sauvegarde.
- Accueil : requête et agrégations lues ; statut et confirmations lus des dossiers, caches actualisés.
- Archives : code lu ; statut et clôture lus, aucun éditeur de paiement.
- Récapitulatif : code lu ; journal des paiements enregistrés selon created_at (date d'action, non date d'encaissement), date_paiement conservée ; cache invalidé pour les reçus.
- Comptabilité / Équilibrage : fonction de lecture privée, helper dossier-balances et onglet lus ; SS filtrée selon les dates d'encaissement, cache invalidé. Autres onglets restent des instantanés Cosium/banque, sans écriture de dates.
- Base : sync_paiement_recu, sync_dossier_from_paiements, auto_advance_dossier_status, sync_facture_transmis, enforce_pec_status_consistency et ordre des déclencheurs lus. Corrections des dates agrégées et protection des modifications de date seules. Pas de nouveau traitement périodique.

## Résultats
- 50 tests métier passent, dont 4 tests de date.
- Régressions SQL exécutées dans sous-transactions annulées : confirmation/date globale, corrections avancées et rétroactives, conservation des autres champs d'un dossier réglé.
- Session gérante : saisie sans écriture préalable, sauvegarde client/mutuelle, statut Réglé, rechargement, correction indépendante, correction depuis Factures, ajout d'un reçu et correction de sa date, date de règlement global et rechargement.
- Desktop et téléphone 375×812 : contrôles visibles, aucun débordement global après correction ; aucune erreur d'exécution.
- Tous les dossiers temporaires ont été supprimés (compte final : 0). Aucun dossier métier existant corrigé automatiquement.
- Contrôle automatique : build OK. Publication non effectuée.
