# Recette R1 — état réel de GENESIS

| Exigence | État |
|---|---|
| MOR-001 | Tests Node : canonicalisation, égalité déterministe, 64 graphes génératifs (graine 27) |
| MOR-002 | Nouvelle matière ID inconnu et maillage compilé ; laboratoire fourni, test navigateur bloqué |
| MOR-003 | Rejets testés : nombres, références, arbre, géométrie, budgets, clés et accesseurs |
| MOR-004 | Volumes analytiques des cinq primitives, tube inconnu, normales et orientation testées ; recouvrement non évalué |
| MOR-005 | Équation rigide vérifiée à 25 phases ; marche réelle, vues et glissement visuel non validés |
| MOR-006 | Sources non mutées lors de la composition ; intégration identité/inventaire future |
| MOR-007 | Deux tests de flux de commandes Canvas simulé : cadrage, clear, variation pose/vue ; pixels, occlusion et alpha navigateur non vérifiés |
| MOR-008 | LRU, collisions exactes, limite d'octets testés ; pas de GPU, d'invalidation de tâche ni de perte de contexte |
| MOR-009 | Non exécuté, moteurs externes absents |
| MOR-010 | Candidat non promu, confirmé sans physicalRef refusé ; pas de gestion de stock |
| MOR-011–013 | Lots d'intégration ultérieurs ; non exécutés |
| MOR-014 | Manifeste R1 vérifié, manifeste des sources et résultats livré ; aucun asset tiers ; licence à décider |
| MOR-015 | Mesures Node de 12, 100, 500 compilations séquentielles ; pas de mesure de pixels, VRAM, FPS ou agents ARKHÉ |

19 tests Node passent sous v22.16.0. Le contrôle Chromium via Playwright échoue avec `net::ERR_BLOCKED_BY_ADMINISTRATOR` dès la navigation ; le journal brut est conservé. Ne pas considérer les tests Canvas simulés comme un contrôle d'image. Aucun test appareil mobile ni preuve Lean. Le script `tools/browser-check.py` est facultatif (Python + Playwright + Chromium), non une dépendance du noyau ; les étapes après navigation restent non validées. Aucun autre moteur n'a été exécuté ou modifié.

Benchmark : un assemblage de quatre pièces / 592 triangles, compilation séquentielle de 12, 100, 500 variantes. Voir `results/benchmark.json` pour les mesures effectives, CPU et runtime. Le nombre d'octets numériques est une estimation brute sur les tableaux (8 octets par nombre), pas la mémoire réelle. Les variantes sont libérées entre itérations ; aucune population de 500 agents simultanés n'est simulée. La consommation réelle de cache, projection GPU et performances mobiles sont à mesurer plus tard.

## CORPUS 0.2.0

35 tests Node passent. MOR-005 : 101 phases, rotations et translations monde, main gauche/droite/dos, attache segmentée, deuxième prise en diagnostic ; glissement visuel réel non validé. MOR-006 : composition détachée, instances distinctes et révisions explicites, inventaire externe non intégré. MOR-007 : projection simulée des deux anatomies, pas de profondeur réelle ni de contrôle de pixels. MOR-015 : benchmark de compositions CPU séquentielles, pas de FPS, de VRAM ou de population simultanée. MOR-001/003 : profil, clips, limites et ordre testés ; 65 descriptions historiques conservent leurs géométries. MOR-014 : R1 intact et nouveau manifeste. Les autres exigences et limites GENESIS demeurent. Le rig RIG-001 et le style historique ne sont pas validés ; pas de sources ARKHÉ disponibles. Voir `docs/CORPUS.md` et `results/corpus/`.

## IMAGO 0.3.0
53 tests Node passent (18 nouveaux). MOR-001/002/003 : déterminisme de cache, matière inconnue à l'exécution et rejets de maillage/budgets ; 65 designs et 50 poses de 0.2.0 comparés hors empreintes versionnées. MOR-007 : tests CPU des pixels, alpha, occultation croisée, cadre/pivot et 48 vues des deux profils ; 16 PNG réels inspectés. Ombres de contact, billboard et terrain ARKHÉ non intégrés ; RIG-001 et style historique non validés. MOR-008 : LRU par octets comptabilisés, mutualisation, changement de clé, file bornée, annulation et reset de cache avec tâche tardive testés ; pas de GPU, pinning ni perte de contexte graphique réelle. MOR-006/010 : aucune mutation de l'état source ; pas d'inventaire physique. MOR-009/011/012/013 : moteurs externes non testés. MOR-014 : manifeste R1 et sources vérifiés ; pas d'assets tiers, licence à décider. MOR-015 : 12/100/500 requêtes séquentielles 128/256px, quatre apparences puis une nouvelle, cache froid/chaud et changements ; le premier scénario plus diversifié a dépassé le temps autorisé. Le budget 2ms n'est pas atteint à froid, aucune mesure FPS/VRAM/mobile ni comparaison ARKHÉ. Chromium bloqué avant initialisation. Voir docs/IMAGO.md, results/imago/.

## FORM 0.4.0
71 tests Node (53 historiques + 18 nouveaux). MOR-001/003 : plan déterministe, validation stricte, rejet et rejeu ; 65 designs, 50 poses et 8 vues IMAGO historiques compatibles hors clés versionnées. MOR-002 : matière inconnue héritée dans les secteurs ; pas de catalogue de recette. MOR-004 : bilan analytique de découpe, perçage, pliage et placement ; 64 découpes, 24 perçages décentrés, 31 angles de pli ; longueur polygonale des brins, volume inconnu ; aucune preuve de conservation matérielle. MOR-005 : ligne de pli invariante et groupage sans déplacement des sockets ; remappage de socket refusé lors des changements topologiques. MOR-007 : trou transparent en vue de dessus, 16 PNG décodés et inspectés. MOR-010 : sorties candidates seulement. MOR-014 : R1 intact et manifeste livré. MOR-015 : 240 applications séquentielles mesurées (8 fixtures × 30), 8 rasterisations supplémentaires, pas de mesure multi-agents. HTTP OK, Chromium bloqué ; MOR-009/011/012/013 non validés. Voir docs/FORM.md.

## FABRICA 0.5.0
90 tests Node (19 nouveaux). MOR-010 : absence d’autorité ou de données physiques → candidat ; domaine de laboratoire ne confirme jamais ; lecture/rendu sans mutation. MOR-011 : conservation entière, atomicité en mémoire, refus et idempotence, rejeu contrôlés uniquement sur domaine expérimental, pas d’autorité HYDROS ni de persistance distribuée. MOR-013 : moteurs externes non testés. 65 designs, 50 poses, 8 vues et 8 journaux FORM identiques. MOR-015 : 184 transactions séquentielles, pas de performance en jeu. Voir docs/FABRICA.md.

## FABRICA 0.5.1
90 tests MORPHOS, 152 HYDROS, 19 tests externes réussis. MOR-011 : raccordement de l'autorité HYDROS et stockage local mono-écrivain vérifiés pour découpe/perçage homogènes ; aucun droit par simple apparence. MOR-010 : absence de procédé admissible et mode laboratoire conservent le statut candidat. MOR-013 : couplage direct testé via orchestrateur de référence, non dans ZETA ou ARKHÉ. MOR-015 : 184 transactions/rejeux mesurés en mémoire, pas de débit en jeu. Les limites de calibration, sécurité réseau, matériaux composites et navigateur restent ouvertes.

## INTEGRATION 1.0.0 / W10
SDK : 102/102 tests (90 historiques, 12 nouveaux). Workspace : 698/698 exécutions réussies, dont 595 tests des autres moteurs/laboratoires et un test croisé SDK/W9. Voir IntegrationSDK/results/validation.json dans W10 et results/integration/ dans MORPHOS. MOR-009 : test apparié avec/sans génération graphique sur le laboratoire W9 et audit après reprise ; correction nécessaire de l'isolation des lectures W9. MOR-012 : suite historique ARKHÉ réussie, mais pas de recette interactive/jeu actif modifié. MOR-013 : tests ZETA et HYDROS rejoués. MOR-015 : benchmark SDK séquentiel 12/100/500 requêtes sur 4 vues d'une apparence, non FPS. R2 reste un référentiel d'objectifs : GPU, navigateur, mobile, physique réelle, provenance universelle et intégration du jeu actif ne sont pas déclarés intégralement validés. Licence de distribution publique à décider.
