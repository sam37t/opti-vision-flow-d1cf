# Vérification avoirs et encaissements — 1er décembre 2026

## Règle
Un avoir annule une somme due : ce n’est ni un acompte ni un encaissement. Ajouter un avoir ne change pas le statut. Pour les corrections/imports, une part mutuelle attendue sans paiement confirmé laisse le dossier Facturé.

## Résultat vérifié
- Les 807 dossiers et 365 anciens enregistrements de paiement ont été lus ; le périmètre de rapprochement importé identifié comprend 484 dossiers.
- 121 faux paiements AV (11 793,25 €) sont conservés séparément comme avoirs ; les 244 vrais paiements sont rigoureusement identiques avant/après.
- 113 statuts corrigés : 103 dossiers deviennent Facturés, 9 deviennent Réglés grâce aux paiements réels et au reste dû net d’avoir, 1 devient Réglé partiellement.
- Les statuts des 306 dossiers déjà Réglés avant l’import restent inchangés.
- 174 entrées d’avoirs conservées, dont 97 références de pièces Cosium ; 53 pièces sont affichées avec imputation à vérifier et sans seconde déduction.
- 176 pièces A sans association certaine restent non affectées ; 77 imputations AV attendent leur référence exacte. Aucun rapprochement incertain supplémentaire n’est appliqué.

## Contrôles des points concernés
- Fiche dossier, paiements et mode de paiement : code lu et corrigé ; avoirs exclus des encaissements, section dédiée.
- Liste/Kanban, tableau de bord et Factures : agrégations de paiements lues et filtrées avec la même règle.
- Récapitulatif du jour : requête et somme lues, exclusion des avoirs.
- Import nouveau dossier et fusion : code lu et corrigé ; un reste à charge nul ou un règlement par avoir ne confirme pas un paiement ; un montant TP seul ne prouve pas une transmission.
- Nouvelle fiche : création lue, pas de paiement déduit d’un avoir.
- Comptabilité : calculs, ventes, TVA, synthèse règlements et accès privé lus ; AV exclus du total encaissé (134 182,23 €), données source brutes conservées séparément.
- Trésorerie : code lu, agrégats bancaires distincts, aucun changement d’état de dossier.
- Alertes : code lu, affichage basé sur les états existants, pas d’avoir compté comme paiement.
- Fonctions de base sync_dossier_from_paiements, sync_paiement_recu, sync_reste_a_charge, auto_advance_dossier_status, sync_facture_transmis, enforce_pec_status_consistency et synchronisation des dates : lues. Séparation avoirs, garde sur les modifications d’avoir seul et règles de paiement corrigées.

## Vérifications exécutées
13 tests passent (paiements réels, AV, comptabilité, concentrateurs). Trois régressions de base ont été exécutées dans une sous-transaction annulée sans conserver de données de test. Vérification connectée d’un dossier Facturé avec avoirs séparés et de Comptabilité/Règlements : aucun problème d’exécution observé. Dernier contrôle automatique : build OK.
