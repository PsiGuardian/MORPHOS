# Cycle II — Audit initial et feuille de route

Date : 2026-12-02. Développeur 2. Baseline observée sur main : package 1.1.7 ; commit consulté efd39b12bbe5da0bb5fb3c44f11fef0595f8a327 (lecture par branche, non épinglée). Audit documentaire et statique partiel, pas une recette exécutée.

## Existant
- src/index.js exporte CORPUS, morphogenesis, animal-poses, circulation, anatomia et contractile ; préserver ces APIs.
- ANATOMIA v1 : 16 régions humaines, profils mammouth/loup/oiseau/poisson, positions issues du rig, géométrie des arêtes et agrégation entière exhaustive. Les enveloppes ne constituent pas une segmentation d'organes ; rayons et poids conventionnels.
- RHYTHMOS : contractileAnatomy dérive des attaches, poids et offsets de profondeur ; aucun solveur musculaire ni cycle physique certifié.
- package.json : Node >=20, ES modules, npm test = node --test, aucune dépendance externe déclarée.
- AGENTS.md R6.4 : humains proches en géométrie procédurale, sprites LOD distant ; animaux GLB autorisés. Préserver cette orientation plutôt que réintroduire un GLB humain.

## Autorités
MORPHOS possède la géométrie et les descripteurs anatomiques ; HYDROS possède stocks, énergie, transport et verdict physique ; ZETA possède décision et apprentissage ; COUPLING orchestre les transactions ; ARKHE présente. Aucun stock parallèle, aucune réparation gratuite, aucun vieillissement imposé par âge. Le rendu ne modifie pas la simulation.

## Jalons proposés (numéros à confirmer au moment de publier)
| Lot | Cible | Critère de passage |
|---|---|---|
| ANATOMIA consolidation | 1.1.x | Identifiants uniques, parentage cohérent, géométrie finie, rejet des cycles et graphes invalides ; compatibilité des profils existants |
| TEXTURA | 1.2.0 | Descripteurs tissulaires versionnés et états issus de l'autorité physique, sans duplication de stocks |
| CIRCULATIO | 1.3.0 | Géométrie des réseaux évolutive et échange HYDROS validé |
| RHYTHMOS | 1.4.0 | Déformation issue des états de cycle autoritaires, sans phase fictive présentée comme mesure |
| AETAS | 1.5.0 | Historique des lésions et réparations confirmées ; aucune limite d'âge intrinsèque |
| GENESIS VIVENS | 1.6.0 | Croissance et différenciation paramétriques, profils extensibles |
| IMAGO VIVENS | 1.7.0 | Projection cohérente rig/LOD/vêtements, budgets mesurés |
| OBSERVATORIUM | 1.8.0 | Inspection traçable des données effectives, provenance et unités |
| MORPHOGENESIS | 2.0.0 | Contrats, migration, persistance, tests croisés et recette graphique |

## Premier backlog
MOR-001 : audit statique partiel réalisé. MOR-002 : lire contrats HYDROS/COUPLING effectifs et tests existants. MOR-003 : valider invariants du graphe avant extension ; examiner notamment doublons, cycles, source et arêtes. MOR-004 : distinguer descripteurs candidats et états physiques confirmés. MOR-005 : tests de non-régression et fixtures invalides. MOR-006 : persistance et laboratoire après validation des contrats.

## Publication
Commits progressifs sur main, jamais de force push ni branche intermédiaire. Ne pas écraser les travaux concurrents. Ce commit est documentaire : aucune modification runtime, aucun bump de version, aucune certification. Tests Node, manifeste, recette navigateur/mobile et contrats voisins restent à vérifier avant livraison fonctionnelle. Le manifeste historique n'a pas été vérifié ni régénéré dans ce lot.
