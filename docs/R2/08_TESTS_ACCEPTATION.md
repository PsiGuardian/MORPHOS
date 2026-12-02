# Recette et invariants

Les ID suivants sont des exigences à implémenter, pas des tests déjà exécutés.

| ID | Critère |
|---|---|
| MOR-001 | Même description canonique et même graine → mêmes buffers dans le runtime testé ; permutation des champs JSON sans effet. |
| MOR-002 | Nouvelle matière définie après lancement, nouveau graphe sans nom ni recette : projection réussie sans changement de code. |
| MOR-003 | Rejet des NaN, dimensions invalides, références absentes, cycles, transformations incohérentes et budgets dépassés. |
| MOR-004 | Volumes analytiques des primitives comparés à leurs formules ; approximation et recouvrement explicitement déclarés. |
| MOR-005 | Repères : une prise reste attachée pendant rotation, déplacement, marche et changement de vue ; absence de glissement visible. |
| MOR-006 | Équipement nouveau : changement de seule révision visuelle, pas de changement d'identité, de comportement ou d'inventaire. |
| MOR-007 | Couche devant/derrière, transparence, pivot et objets débordants vérifiés dans plusieurs vues ; aucune ombre rectangulaire opaque. |
| MOR-008 | Cache borné, partage de clés, invalidation ciblée, abandon des tâches obsolètes, récupération après perte de contexte. |
| MOR-009 | Des simulations appariées avec rendu actif, inactif, cache chaud/froid et caméras différentes ont le même état logique et journal. |
| MOR-010 | Une proposition non évaluée reste candidate ; aucun stock ni savoir créé par le rendu. |
| MOR-011 | Après extension physique : conservation de matière, transaction atomique, idempotence, refus d'intrants insuffisants, sauvegarde/rejeu. |
| MOR-012 | ARKHÉ : aucune régression des pouvoirs, écologie, sélection, pause, langues, portrait/paysage. |
| MOR-013 | ZETA/HYDROS : suites historiques préservées, absence de mutation par observation graphique. |
| MOR-014 | Licences et provenance des ressources, vérification des empreintes des fichiers livrés. |
| MOR-015 | Mesures du temps de compilation, coût de projection, mémoire et débit à 12/100/500 agents ; documenter le matériel et les réglages. |

## Niveaux
GENESIS : 001–006, 010 et 014 côté noyau/laboratoire ; premiers tests de projection 007–008 et mesures 015 sur le périmètre disponible. Les autres deviennent obligatoires lors des lots correspondants ; ne jamais annoncer un succès complet avant exécution réelle.

Tests unitaires Node `node --test`, tests génératifs bornés à graines enregistrées, fixtures JSON, tests de régression visuelle avec tolérance documentée et capture PNG. En navigateur : tester les orientations, accessoires, transitions et pertes de contexte. Les captures CPU ne certifient pas Three.js. Distinguer égalité du JSON/maillage de l'égalité pixel à pixel inter-GPU, non garantie.

## Expériences futures
Comparer exploration libre et politique témoin à graines communes, budgets égaux, mêmes conditions initiales. Mesurer diversité des graphes, coût en matière, taux de faisabilité, diffusion et disparition des savoirs ; ne pas assimiler davantage de géométries à davantage d'intelligence. ENTROPY reste observation indépendante. Ne pas présenter un exemple de laboratoire fabriqué à la main comme une invention émergente.
