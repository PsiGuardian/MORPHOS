# Cycle II — bilan autonome et critères de sortie
Date : 2026-12-02. Baseline package 1.1.7. Tous les jalons ont des briques natives candidates ; ce document ne déclare ni 2.0.0 ni la clôture des issues. La CI native du commit 7e16bb8635be8962a6d09dd25d859b17406d8864 a réussi : 173 tests, 0 échec, run 46833781468.

| Jalon cible | Réalisé | Critères encore ouverts |
|---|---|---|
| 1.2 IDENTITAS | Algorithmes visuels versionnés, profils 3D, gestation, données VITA observées | Recette artistique, distinction réelle en monochrome, nutrition/hydratation géométrique si modèle validé, migration client |
| 1.3 ANATOMIA/TEXTURA/AETAS | Graphe IDENTITAS, descripteurs cinq espèces, dommage régional exact, observation | Géométrie tissulaire plus fine, lésions natives, raccordement autoritaire AETAS et validations croisées ; les volumes ajoutés ne sont pas inclus dans le graphe régional |
| 1.4 KINESIS | Poses et cibles sagittales adaptées à la croissance, limites | IK 3D, contacts, contraintes de charge, calibration réelle et gestes complexes |
| 1.5 FORM II | Déformation, compression, extrusion, changement de référence, fragmentation, couches, rejeu | Mélange et déformation générale, extension du contrat physique FABRICA aux nouvelles opérations |
| 1.6 STRUCTURA | Projection de fabrication confirmée via client existant | Géométrie native terrain, excavation, dépôts et constructions complexes ; intégration HYDROS |
| 1.7 VESTIS | Acquisition confirmée, attaches, skinning explicite et diagnostics AABB | Adaptation textile, correction d'intersections, couture, validation acquisition native et esthétique |
| 1.8 NATURA | Identité et échelle stables, anatomie et pose historiques | Pelages/proportions contrôlés sur assets, croissance et variations morphologiques riches, repos et alimentation vérifiés en scène |
| 1.9 IMAGO 3D | Géométries partagées, LOD 3D, laboratoire WebGL2, cache borné, mises à jour par événements | Recette navigateur/mobile, FPS, budgets mémoire/GPU, vrais événements client et mouvements simultanés |
| 2.0 CONVERGENCE | Snapshot versionné, composition autonome et rejeu testés | Contrats acceptés D1/D3, intégration ARKHE, validation croisée, migration, archive/manifeste et décision de release |

## Publications
d3ad476 ANATOMIA/KINESIS ; 94cb568 FORM II/STRUCTURA ; 53ce5d8 VESTIS/NATURA ; 5a82f48 IMAGO 3D/OBSERVATORIUM ; 7cf8ca5 laboratoire et benchmark ; 9547011 fragmentation/recouvrement/rejeu (CI initialement rouge, identifiant + invalide) ; 1a0b17c correctif (CI verte) ; 9a8800c cache ; c3d95b4 skinning ; 7e16bb8 delta et CONVERGENCE (CI verte). Toutes sur main, sans force push ni autre dépôt modifié.

## Mesures CI
Run 46832956368 : génération complète CPU 100/1000/5000 individus 37.93/217.70/793.17 ms ; 1900/19000/95000 instances, deux clés de maillage en LOD distant. Run 46833781468 : 5000 individus, synchronisation complète froide 1780.77 ms, inchangée 51.77 ms, un changement 62.11 ms ; delta d'un événement 0.240084 ms. Mesures de scénarios distincts, pas FPS ni garantie de temps réel. Aucun navigateur/GPU/mobile exécuté dans cette session.

## Coordination
D3 : examiner les contrats documentés dans IDENTITAS.md, PHYSIOGNOMIA.md, KINESIS-V2.md, VESTIS-NATURA.md, IMAGO3D-OBSERVATORIUM.md. Persister visualAlgorithm et version du snapshot, ne pas appliquer deux fois la croissance, maintenir l'origine des données natives et les inconnues null. Le port d'acquisition est une proposition à authentifier côté hôte. D1 : extension FABRICA et géométrie autoritaire AETAS/construction. Aucune création de matière, de stock, de réparation ou de décision par MORPHOS. Ne pas clôturer #1/#2 avant validation des critères réels.
