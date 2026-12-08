# PORTUS — 1.2.0-alpha.40 (candidat expérimental)

**ANGLE — ÉNERGIE — SYMÉTRIE — PERTE — TEMPS**

Suite de [FINITIO](FINITIO.md). Base MORPHOS :
eee0a420fdfdfb95af7f35f45f8b9f784372c8a7.
Lot ciblé : diagnostic des sorties FORM, découpage oblique rationnel
et première projection convexe qualifiée contre HYDROS. Aucun solveur
physique ni modification de FORM Float64. Le noyau exact existant
reste l'autorité géométrique de ces opérations.

## PRI-54/55 — Diagnostic sans réparation implicite

diagnoseExactConvexCell(cell) examine les coordonnées binaires
réalisées du schéma FORM. Pour chaque face, le premier triangle
non colinéaire fixe le plan de référence orienté. Pour un point
homogène (N,D), D>0, le carré de la distance vaut
(n·N-hD)^2/(D^2(n·n)). Les calculs et maxima sont rationnels.
planaritySquaredM2 mesure les sommets de la face ;
outsideSquaredM2 mesure les violations positives du demi-espace
par les sommets de la cellule. Le plan de référence n'est pas
un plan ajusté optimal. Les faces dégénérées sont explicitement
signalées et ne contribuent pas aux maxima métriques.
La fonction rapporte aussi le résultat et le motif éventuel
de l'admission stricte existante. Les maxima nuls ne suffisent
pas à établir l'admissibilité topologique.
Une entrée hors schéma ou hors budget peut être rejetée.
Aucune coordonnée n'est modifiée, aucune tolérance n'est ajoutée.

Le découpage Float64 de FORM normalise le plan, calcule les
intersections puis les projette et soude des sommets avec une
tolérance. Ce comportement est légitime dans son contrat, mais
les points réalisés ne sont pas nécessairement coplanaires
au sens rationnel exact. Sur une coupe native du cube unitaire
par [1,2,3], offset 2.1 m, les deux cellules sont refusées,
défaut maximal de planéité d'environ 1.1312434e-16 m.
Le scénario initial offset 2 m était exactement admissible ;
il a été remplacé par le cas reproduisant réellement le défaut.
Ce constat ne signifie pas que les opérations historiques
doivent être abandonnées.

## PRI-52/54 — Découpage oblique rationnel

splitExactConvexCell(handle,{normal,offsetM}) prend un handle
opaque déjà admis et un plan de coefficients Float64 finis.
La normale doit être non nulle ; elle n'est pas normalisée.
Les coefficients binaires sont convertis en rationnels puis
en quatre entiers canoniques définissant le même demi-espace.
Le calcul réutilise cutPolygon, hull, stitchOwner et admit de
FINITIO/ADMISSIO. Il ne crée pas de nouveau solveur parallèle.
Une coupe tangente ou extérieure retourne le handle original
du côté approprié et null de l'autre côté.

Pour une coupe traversante, découper chaque facette par les
signes homogènes exacts. Collecter les points du plan de coupe,
construire leur enveloppe plane orientée avec la normale
sortante appropriée, puis raccorder les sommets intermédiaires
issus des facettes triangulées. Les deux bouchons partagent
les mêmes coordonnées rationnelles ; ils sont orientés en
sens opposés. Les deux cellules sont réadmises par le même
contrat convexe exact et le bilan de volume est contrôlé
rationnellement. Le résultat contient negative, positive,
negativeFaces, positiveFaces, beforeM3, afterM3 et
physicalEvaluation:not-performed. Les tableaux de faces
associent chaque face enfant à son indice de face parent,
ou null pour la surface de coupe. Ils doivent être conservés
et composés par l'appelant pour suivre des coupes successives.
Les identifiants enfants ajoutent :n et :p ; l'appelant
reste responsable de l'unicité dans sa composition.
Les limites d'ADMISSIO, notamment les identifiants, 64 sommets,
128 faces et 32 plans distincts, restent applicables.
Les références matérielles sont recopiées, aucune quantité
de matière n'est calculée. Les enfants sont exacts relativement
à la géométrie rationnelle du parent et au plan binaire donné ;
maxCoordinateErrorM=0 pour leur construction ne certifie pas
une absence d'erreur historique du parent ni une conversion
Float64 exacte. Pas de modification de splitConvexCell,
fragmentConvexCell ou subtractConvexRegion historiques.

Pour x+2y+3z=1 dans le cube unité, volumes 1/36 et 35/36 m3,
intersection de dimension 2 et union exacte 1 m3. La
reconstruction FINITIO élimine les deux faces de coupe.
24 coupes obliques sur un cube aux faces triangulées, puis
une coupe successive, préservent les volumes d'union.

## PRI-54/ARK-008 — Projection convexe métrique

La projection Float32 historique demeure inchangée dans son
contrat public. Le calcul d'arrondi rationnel et de triangulation
est factorisé dans projectFaces et binaryRound, avec paramètres
binary32 ou binary64, arrondi au plus proche et égalité vers
l'entier pair. Pour binary64, pas 2^max(-1074,e-52).
Rejet des dépassements, collisions de sommets, triangles
dégénérés ou dont la normale perd son orientation.
Le contrôle d'erreur par coordonnée reste rationnel.

projectExactConvexCell(handle,{origin,maxErrorM}) projette
les facettes de la cellule seule en Float64, pas la frontière
d'une union arbitraire. Le maillage numérique triangulé est
réadmis strictement par admitExactConvexCell ; une perte
de convexité exacte, même faible, peut donc être refusée.
Les limites d'admission s'appliquent aussi au maillage
triangulé (sommets auxiliaires éventuels inclus).
Résultat : cellId, materialRef, origin, vertices (tableau
de triplets Number), triangles (triplets d'indices),
vertexKeys, triangleSources, exactVolumeM3,
projectedVolumeM3, maxCoordinateErrorM et
physicalEvaluation:not-performed.
Le volume projeté est calculé exactement sur les coordonnées
binaires projetées ; il peut différer du volume source.
Le consommateur choisit le repère local et contrôle l'erreur
et les volumes pour son usage. Pas d'affirmation d'équivalence
physique ni de garantie sur les opérations ultérieures du GPU.
Les unions concaves, cavités et assemblages multi-matériaux
ne sont pas transmis comme un seul corps convexe.

## ARK-005/008 — Audit et essai natif HYDROS

HYDROS main 4eeada051eaf37fb076170613981987faf72d7e0 :
convex-world-geometry.js (prepareConvex) réutilise
convexMassProperties de convex-contact.js. Le backend de
corps convexes est limité à 32 sommets et 60 triangles,
avec des conditions de taille et d'inertie supplémentaires.
convexMassProperties est un calcul physique homogène ; il
reçoit la masse de l'appelant et la géométrie locale.
Le port de fabrication existant de MORPHOS
(adapters/hydros/geometry-port.js) traite des propositions
de fabrication et du stock homogène, et n'est pas un
adaptateur de frontière générale. Il reste inchangé.

Le test facultatif exact-portus-hydros.test.js charge réellement
prepareConvex depuis le dépôt HYDROS épinglé, en vérifiant
les SHA Git des trois fichiers suivants :
convex-contact.js eb2dc8c0561a3abc45213fa1bac8de1094ad5988
convex-world-geometry.js dd13e5d82107974ea6885b25745228009f50d783
numeric-kernel.js c2d545a7936e33734b6c9c9f2309a8efaceeecd3
Ces trois fichiers ont été extraits de l'archive HYDROS fournie
et comparés au dépôt main. Ils ne sont pas redistribués dans
MORPHOS. Deux géométries sont admises par prepareConvex :
cube unitaire (8 sommets, 12 triangles, volume 1 m3) et
tétraèdre négatif issu de la coupe (4 sommets, 4 triangles,
volume HYDROS 0.027777777777777776 m3). Le tenseur d'inertie
est fini ; la masse de 2 kg est uniquement une donnée de test.
La masse, le recentrage au centre de masse, l'inertie, les
admissions physiques et les contacts restent sous autorité
HYDROS. Le test ne crée pas de monde physique et ne simule
pas de collision. Aucune entrée dans un inventaire physique.

Le contrat candidat consiste à transmettre séparément un
identifiant de composition et révision, le repère métrique,
les cellules admises, leurs projections et leur provenance,
et les reçus de qualité. HYDROS doit refuser les configurations
non prises en charge (notamment la frontière concave entière
ou des cellules qui dépassent ses budgets), traiter le
recentrage et qualifier les résidus. Une composition de
cellules recouvrantes n'est pas un ensemble de masses
indépendantes. Les cavités ne peuvent pas être remplacées
par une enveloppe convexe pleine.

## ASY-08 — Audit COUPLING

COUPLING main f256c51b927fb4d037db32e0861dc9677569361e :
src/durable-physical-world.mjs fournit un propriétaire unique
de checkpoint, avec publication après commit synchrone et
blocage en cas de persistance incertaine. Ne pas introduire
une autre boucle ou autorité de transactions. Une future
transaction géométrique doit vérifier les révisions et
qualifier l'admission physique avant de publier les deux
états cohérents ; le mécanisme exact de coordination,
les échecs de commit, la restauration et l'idempotence
restent à développer. Aucun changement de COUPLING.

## PRI-EXP-28 — Qualification ciblée

Node v22.16.0. Sous-ensemble MORPHOS local épinglé : module
exact-convex, plugin et six dépendances natives précédemment
qualifiés par FINITIO. Le code exact-convex, plugin et FORM
de base ont été de nouveau comparés à leurs SHA Git.

HYDROS_ROOT=/chemin/vers/HYDROS node --test tests/exact-*.test.js

25/25 tests réussis, dont 18 antérieurs inchangés, cinq
nouveaux tests de géométrie, un chargement sélectif et
un essai natif HYDROS. Sans HYDROS_ROOT, cet essai est ignoré.
Tests : diagnostic FORM oblique sans mutation, calcul
analytique du tétraèdre, coupe et reconstruction sur
24 configurations triangulées, coupe successive, tangence,
rejet des plans et handles invalides, projection Float64
avec budget nul pour le cube et non nul pour le tétraèdre,
volume projeté distingué du volume source, provenance.
Le plugin candidat est testé en environnement isolé
contenant cinq fichiers JS. Les capacités historiques
de projection Float32 passent sans modification de tests.
Pas de campagne intégrale MORPHOS ou HYDROS, pas de test
WebGL ou modèle GLB d'ARKHÉ Origins.

## PRI-EXP-29 — Benchmark de découpage

node examples/benchmark-exact-portus.js

24 coupes d'un cube unitaire aux faces quadrilatérales.
Normales [1,2+i%4,3], offsets 0.5+(i%6)*0.25, i de 0 à 23.
Le handle initial exact est préparé avant chronométrage.
Trois échauffements et médiane de neuf mesures alternées
du lot de 24 coupes. Diagnostics des cellules natives et
bilans contrôlés en dehors du chronométrage.

| Chemin | Temps médian du lot | Cellules produites |
|---|---:|---:|
| FORM Float64 | 15.105827 ms | 48 |
| PORTUS rationnel | 17.184942 ms | 48 |

Sur les 48 cellules FORM, 30 sont strictement admissibles,
18 sont rejetées ; défaut maximal de planéité mesuré
4.711513598447785e-17 m dans ce lot. Les deux méthodes
préservent le volume selon leurs contrats respectifs.
PORTUS conserve exactement les 24 bilans et réadmet
les enfants. Surcoût observé d'environ 13.76 %, sans
généralisation à d'autres formes ou budgets. Les chemins
n'ont pas les mêmes garanties. Ni reconstruction de
frontière, ni projection, ni physique dans ce benchmark.
Pas de mesure de mémoire, d'énergie ni de latence temps réel.

## Publication et registre

Trois capacités supplémentaires dans plugin.js :
geometry.diagnoseExactConvexCell, geometry.splitExactConvexCell,
geometry.projectExactConvexCell. Même fichier et mêmes trois
dépendances que FINITIO. L'export public existant est conservé.
Version autonome candidate 1.2.0-alpha.40. Pas de distribution
vendor ni de changement de version du compilateur historique.

| ID | État |
|---|---|
| PRI-55 | Sorties FORM obliques diagnostiquées ; découpage exact alternatif qualifié |
| PRI-54 | Défauts de planéité mesurés ; projection convexe Float64 et volumes qualifiés sur cas ciblés |
| ARK-008 | Port métrique convexe candidat ; aucune admission GLB réelle |
| PRI-51 | BVH rationnel persistant non transféré |
| PRI-54 | Audits topologiques et volumiques différentiels ouverts |
| PRI-50 | Projection différentielle ouverte |
| ARK-005 | Audit et un essai du backend convexe HYDROS réussis ; collisions non qualifiées |
| ASY-08 | Contrat transactionnel à développer, audit ciblé effectué |
| QUAL-02 | Modèles réels Origins et WebGL ouverts |
| PRI-55 | 25 tests ciblés, benchmark ; qualification intégrale ouverte |

HYDROS, ZETA, COUPLING, Le-Cartel, ARKHÉ Origins et leurs
vendors restent inchangés. Aucun changement de GLB.

Suite publiée : [PORTUS II — CAVITAS](CAVITAS.md). Examiner les représentations
composées et concaves déjà présentes dans HYDROS ; établir un
contrat de volumes libres et de surfaces de contact qui ne
transforme pas une cavité en solide. Admettre les géométries
convexes issues des véritables modèles GLB via un adaptateur
explicite, qualifier les pertes et les transactions, et
poursuivre les optimisations de BVH, audits et projection
différentielle. Aucun transfert physique prématuré.
