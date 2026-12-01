# Gestes commerciaux et encaissements Sécurité sociale

## Règles
Un avoir est un geste commercial, jamais une rentrée d’argent. Aucun avoir seulement envisagé ne réduit la TVA. Les encaissements TPSV, même de 9 ou 11 centimes, sont des paiements SS distincts, enregistrés aux montants et dates exacts, annulations comprises.

## Livré et contrôlé
- Comptabilité / Équilibrage : liste consultable/recherchable et exportable des 67 dossiers ayant un reste client sans avoir confirmé ; 34 dossiers avec avoir ou imputation à vérifier (année 2026, état contrôlé).
- Les pièces A présentes dans l’export Cosium mais non affectées pour le même client passent en vérification, pas en création aveugle ; aucune affectation d’équipement ni déduction automatique.
- 263 lignes TPSV rapprochées, 1 832,30 € nets. Chaque référence, dossier, date et montant a été comparé au fichier source, y compris 2 lignes négatives.
- 160 encaissements (163,65 €) restent dans la liste privée datée à rapprocher : aucune correspondance inventée.
- Les 244 anciens paiements et les 447 dossiers déjà Réglés sont entièrement identiques avant/après.
- Les encaissements SS liés aux anciennes fiches sans case facture apparaissent aussi ; les totaux encaissés utilisent les dates d’encaissement, pas les dates de facture.
- Les montants SS attendus manquants/différents sont signalés ; aucun montant moyen n’a remplacé les données.

## Points examinés
Fiche dossier : composant de paiements, sélection de part, reste client, saisie montants, section avoirs. Factures : requêtes, agrégation par part et calculs client/mutuelle/SS. Accueil : agrégations, totaux d’attente et clé de cache adaptée. Liste/Kanban : SS exclue des sommes client. Récapitulatif : libellé SS explicite. Comptabilité : fonction privée staff, onglet Équilibrage, TVA basée sur pièces émises et Trésorerie séparée. Fonctions sync_paiement_recu et sync_dossier_from_paiements : troisième part prise en compte au centime exact, Réglés préservés lors d’un ajout SS. Les permissions métier n’ont pas été changées.

## Tests
20 tests métier passent. Régression SQL exécutée puis annulée : 8 centimes ne soldent pas 9 centimes attendus ; 9 centimes exacts les soldent. Parcours connecté avec compte de test en lecture seule : ouvrir Équilibrage, rechercher une facture, exporter la sélection, ouvrir la fiche, constater 0,09 € de SS et le signalement du montant attendu manquant ; ouvrir les 160 lignes à rapprocher. Aucun problème d’exécution observé. Téléphone 375×812 : aucun débordement global. Contrôle automatique : build OK.
