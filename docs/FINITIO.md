# FINITIO — 1.2.0-alpha.39 (candidat expérimental)

**ANGLE — ÉNERGIE — SYMÉTRIE — PERTE — TEMPS**

Suite de [ADMISSIO](ADMISSIO.md). Base MORPHOS :
30ef4317028661d9a1b8554a292af1cc8151fd6e.
Transfert sélectif des recherches EXTERIORA, LOCALITAS et
TRANSMISSIO d'ORIGO, sans dépendance d'exécution à Le-Cartel.
Un seul noyau rationnel, src/geometry/exact-convex.js. Les
opérations Float64 de FORM, le compilateur et les primitives
restent inchangés.

## PRI-53 — Frontière de l'union et provenance surfacique

L'admission conserve désormais les polygones de faces sources
et les sommets rationnels en plus de leurs plans de support.
Les résultats publics historiques d'ADMISSIO sont inchangés.

Pour chaque face convexe, découper son polygone par les plans
des cellules voisines. Pour une face voisine coplanaire de
même orientation, ajouter les plans passant par ses arêtes
et orthogonaux au plan commun. Ils partitionnent les régions
selon les véritables polygones sources, y compris les faces
triangulées. La coupe utilise les signes exacts des coordonnées
homogènes (N,D), D positif : s=n·N-hD. Pour deux sommets
A,B de signes opposés, le point de coupe est le quadruplet
réduit (s_A N_B-s_B N_A, s_A D_B-s_B D_A).
Chaque fragment convexe conserve son orientation.

Le point de contrôle (sum N)/(sum D) appartient à l'intérieur
relatif du fragment. Après découpage les signes de tous les
plans et des contours coplanaires sont constants sur cet
intérieur. Une cellule contenant strictement ce point rend le
fragment interne. Une face opposée le rend également interne.
Si plusieurs cellules ont une face concordante couvrant le
point, le propriétaire d'identifiant lexicographique minimal
représente seul la géométrie et conserve toutes les références
de faces effectivement couvrantes. Une couverture ambiguë
par plusieurs faces d'une même cellule est rejetée.
Les faces sources d'une cellule admise sont supposées former
un pavage de sa frontière convexe sans double couverture.
Aucun matériau effectif n'est choisi à la place de HYDROS.
Les provenances d'une frontière décrivent les intérieurs
relatifs des fragments ; elles ne constituent pas une
classification des contacts ponctuels et linéiques.

Pour une union finie de solides convexes pleins fermés, la
frontière est incluse dans l'union de leurs frontières.
Dans l'intérieur relatif d'une cellule plane de l'arrangement,
l'occupation d'un seul côté du plan caractérise l'exposition ;
l'occupation des deux côtés caractérise une interface interne.
Les fragments retenus et leur fermeture représentent donc la
frontière, sous les hypothèses d'admission et de budget.
Ce raisonnement ne couvre pas les surfaces isolées, les cellules
non convexes non décomposées, les maillages ouverts ou les
géométries importées arbitraires.

## PRI-51 — Présélection conservatrice

Les AABB sont calculées par comparaisons rationnelles exactes
des sommets admis, sans conversion Float64. Un balayage des
intervalles x triés s'arrête lorsque la prochaine borne
inférieure dépasse strictement la borne supérieure courante ;
les intervalles y,z sont ensuite testés inclusivement.
Les contacts aux frontières restent candidats. Cette méthode
ne peut écarter une intersection de cellules admises.
Coût au pire quadratique en nombre de cellules ; pas de BVH
persistant dans cette version. Le balayage est reconstruit
à chaque observation.

## PRI-50/54 — Raccordement, audits et deltas

buildExactBoundary(handles,previous=null,{reference=false}={})
admet 1..64 handles de cellules pleines distinctes provenant
de la même instance du module ADMISSIO. Une observation
retournée par ce module peut être fournie comme previous.
Les identifiants doivent alors rester les mêmes. Une cellule
modifiée doit être réadmise ; les handles inchangés doivent
être conservés pour permettre leur réutilisation.
Les données internes sont détenues par WeakMap et ne sont
pas mutées. Le résultat public est une copie détachée ; le
modifier ne modifie pas les données géométriques privées.
Un rejet ne modifie pas le cache antérieur.

Les fragments des cellules modifiées et de leurs anciens et
nouveaux voisins sont recalculés. Les contours des cellules
de cet ensemble et de leurs anciens et nouveaux voisins sont
raccordés à nouveau. Tout sommet brut pouvant subdiviser une
arête appartient aux AABB fermées des deux propriétaires :
le raccordement ne requiert donc que les fragments des
propriétaires voisins. Insérer les sommets intermédiaires
colinéaires dans leur ordre exact évite les jonctions en T.
reference=true utilise tous les fragments pour le raccordement ;
c'est un oracle du filtrage local, pas un solveur indépendant.

Le résultat contient faces ({owner,sourceFace,vertexKeys,sources}),
exactVolumeM3 sous forme {n:BigInt,d:BigInt}, revision,
topology, delta, work, physicalEvaluation:'not-performed'.
Les clés Nx,Ny,Nz,D sont les quadruplets homogènes mondiaux
canoniques de la géométrie rationnelle.
Les sources contiennent cellId, face et materialRef.
Le volume est la somme orientée des produits mixtes des
triangles de la frontière, divisée par six. Les contours
des cavités sont orientés en sens approprié et leurs parois
sont conservées. Toute arête doit avoir un bilan d'incidence
orientée nul ; les arêtes non-manifold (nombre d'incidences
différent de deux) et les sommets non-manifold (lien non
cyclique ou non connexe) sont comptés séparément. Euler
est fourni à titre descriptif. Ces audits ne certifient pas
toutes les propriétés de maillages arbitraires et ne
réparent pas les singularités.

delta est JSON-compatible : {baseRevision,revision,owners}.
baseRevision=null désigne un état complet. Sinon, le
consommateur vérifie la continuité de la révision dans une
même lignée externe. Chaque {id,faces} remplace les anciennes
faces de ce propriétaire, une liste vide les efface.
Les propriétaires dont les faces raccordées et provenances
ne changent pas ne sont pas transmis. Les clés géométriques
sont stables à coordonnées inchangées. Ce delta ne comporte
pas de filiation temporelle des fragments ou régions,
ni de récepteur authentifié. La fraction de volume n'est
pas dans le message delta et exige une sérialisation distincte.

L'index de voisinage, les copies de Map, l'audit et la somme
volumique, la comparaison des enregistrements et la copie
de la frontière complète restent globaux. Le raccordement
et le découpage seuls sont incrémentaux. L'admission et
l'intersection historique conservent leurs limites :
64 sommets, 128 faces, 32 plans distincts ; inclusion-exclusion
limitée à quatre solides. La frontière admet 64 cellules,
avec budget de 4096 fragments par face après chaque coupe
et de 10 millions de produits arêtes × sommets candidats
par raccordement d'un propriétaire. Ces budgets peuvent
rejeter des unions valides ; pas de garantie temps réel.

## PRI-54 — Projection contrôlée

projectExactBoundary(boundary,{origin=[0,0,0],maxErrorM})
consomme une observation issue du module. Chaque fragment
convexe raccordé est triangulé en éventail depuis son
premier sommet lorsque tous les triangles sont non dégénérés.
Sinon, un point rationnel intérieur est introduit afin de
conserver tous les sommets de contour. Chaque triangle
conserve les références des faces sources.

La translation de référence est soustraite exactement.
Arrondir directement le rationnel vers binary32 au plus
proche, égalité vers l'entier pair, en déterminant l'exposant
par comparaison de BigInt et en arrondissant sur le pas
2^max(-149,e-23). Aucun double arrondi par une approximation
Float64 du rationnel. Le budget maxErrorM est obligatoire,
fini, non négatif ; chaque erreur absolue par coordonnée
est comparée exactement à ce budget dyadique. Rejeter
débordements, collisions entre sommets rationnels distincts,
triangles dont les normales avant/après ont un produit
scalaire non strictement positif. Limite de 100000 triangles.
Sortie : origin, positions Float32Array, indices Uint32Array,
vertexKeys, triangleSources, maxCoordinateErrorM rationnel.
La projection entière est recalculée ; la projection
différentielle des régions et son cache sont encore ouverts.
Ce contrôle local ne certifie pas l'absence de nouvelles
intersections entre triangles, la topologie globale après
conversion, le volume projeté ou l'addition GPU de l'origine.

## PRI-EXP-26 — Qualification native ciblée

Node v22.16.0 :
node --test tests/exact-convex.test.js tests/exact-convex-plugin.test.js tests/exact-boundary.test.js tests/exact-boundary-plugin.test.js

18/18 tests réussis : huit ADMISSIO inchangés, dix FINITIO.
Les six modules natifs utilisés ont été récupérés et contrôlés
par empreinte Git contre la base MORPHOS :
src/core/math.js 57d8680f8317efff7ec7b2f42a5763f58b86b848
src/core/validation.js 150c2a31c1d085a3b5e1909fa0186cc9412ce348
src/geometry/primitives.js 04d4c94524bd2810a018090ee730aeb4c6743d8f
src/geometry/compiler.js 93debca72496bf9562e3d5c28a1a33c05a6c6d1d
src/materials/registry.js 4e9b723d262e2466c5c548f4cda391318c014740
src/form/convex-cells.js b2ae19d858608979d420a534f2b5776dad740995

Tests : volumes d'union de cubes (coïncidence, recouvrement,
contact, inclusion et séparation), provenance exacte de
quadrilatères recouverts par des triangles, splitConvexCell
et fragmentConvexCell (8 m3 conservés), cavité fermée de
1 m3 dans une enveloppe de 27 m3 (26 m3 occupés, Euler=4),
détection des contacts par arête et sommet non-manifold,
24 unions triples cisaillées comparées à l'inclusion-exclusion
et au raccordement de référence, deux tétraèdres (5/16 m3),
rejeu JSON des deltas et invalidation des anciens/nouveaux
voisins, copie détachée, refus des changements d'identifiants,
projection Float32, rejet d'une collision de sommets à 2^40
et projection locale sans erreur, arrondi à égalité et budget
de 2^-24 m. Compilation réelle d'une boîte 3x3x3,
convexCellFromPart (12 faces), subtractConvexRegion avec
six demi-espaces d'une cavité (six cellules restantes,
volume exact 26 m3) et projection admise. Test plugin dans
un dossier isolé de cinq fichiers JavaScript.

Les sorties FORM testées utilisent des coupes orthogonales
et des coordonnées dyadiques compatibles avec l'admission.
Les sorties Float64 obliques arbitraires ne sont pas
certifiées ; leurs défauts de planéité peuvent être refusés.
La campagne historique entière, le rendu WebGL, les tests
physiques natifs et les ressources GLB ne sont pas qualifiés
dans ce lot. Le conteneur ne dispose que du sous-ensemble
natif vérifié ; accès réseau brut indisponible. Les premières
copies locales de FORM présentaient des différences de
mise en forme, corrigées jusqu'à l'empreinte Git exacte
avant la campagne finale. Aucun test de production assoupli.

## PRI-EXP-27 — Benchmark

node examples/benchmark-exact-boundary.js

Chaînes de cubes unitaires, dernière cellule déplacée de
0,25 selon y. Handles et cache initial préparés avant
chronométrage, deux échauffements puis médiane de sept
mesures en ordre tournant. Les trois chemins produisent
exactement les mêmes faces et le même volume ; projections
locale et complète comparées à l'identique. La colonne
projection mesure séparément la projection complète avec
budget 1e-6 m. Temps en ms.

| Cellules | Actualisation | Complet optimisé | Raccordement de référence | Projection complète |
|---:|---:|---:|---:|---:|
|16|1.682128|5.104109|8.703635|1.746674|
|32|1.291901|5.210727|13.854254|1.772702|
|64|2.229348|10.580226|33.581193|3.879800|

| Cellules | Fragments propriétaires recalculés | Contours propriétaires raccordés | Paires candidates | Comparaisons balayage | Delta JSON (octets) | Message complet (octets) |
|---:|---:|---:|---:|---:|---:|---:|
|16|2|3|15|29|3533|12597|
|32|2|3|31|61|3567|23879|
|64|2|3|63|125|3567|46375|

Trois propriétaires transmis dans chaque cas. 148, 276 et
532 triangles respectivement. Sur 64 cellules, accélération
de la frontière d'environ 4,75 par rapport au complet optimisé
et réduction de 92,31 % des octets JSON non compressés.
Les gains concernent une chaîne favorable et une modification
locale. Pas de mesure mémoire ou énergétique, de transport,
d'admission chronométrée, de GPU ou de comparaison à une CSG
industrielle. Les temps ne sont pas des garanties de latence.

## PRI-55 — Contrat candidat HYDROS

MORPHOS est l'autorité géométrique : identités de cellules,
faces sources, références matérielles, frontière orientée,
volume occupé et qualité topologique. Un adaptateur explicite
devra fournir l'identifiant de composition, la révision,
le repère métrique et les références aux constituants.
Les fractions exactes et clés rationnelles constituent le
témoin géométrique ; aucune masse, rigidité, friction,
densité, contrainte, conductivité ou perméabilité n'est
déduite de l'aire, du volume ou des seules références
matérielles. Le volume libre d'une enveloppe connue peut
être déduit par différence lorsque la containment est
établie ; aucune navigabilité ni accessibilité de cavité
n'est inférée de ce volume.

HYDROS décide des représentations physiques acceptables,
des contacts unilatéraux, des épaisseurs, des singularités,
des propriétés et des bilans physiques. Une frontière non
manifold doit être explicitement refusée ou traitée par
un modèle adapté, pas réparée arbitrairement par le rendu.
Le maillage Float32 n'est pas l'autorité des collisions.
Le prochain adaptateur devra qualifier la perte de conversion
vers le repère du solveur, le sens des normales, les cavités,
les enveloppes et les contacts. COUPLING coordonne révisions
et transactions ; aucune boucle physique cachée.
ARKHÉ Origins consomme les projections et les commandes,
ne duplique pas les algorithmes géométriques.
Aucun changement d'HYDROS, COUPLING, ZETA, Le-Cartel ou
ARKHÉ Origins n'est effectué ici. Pas de vendor mis à jour.

## Publication et registre

Deux capacités supplémentaires dans plugin.js :
geometry.buildExactBoundary et geometry.projectExactBoundary.
Mêmes trois dépendances qu'ADMISSIO, aucun nouveau fichier
vendor nécessaire. L'export src/index.js existant expose
les fonctions. Version autonome candidate 1.2.0-alpha.39,
compilateur et ABI historique conservés.

| ID | État |
|---|---|
| PRI-53 | Frontières convexes, élimination des interfaces, provenance par fragment : qualifiées sur cas ciblés |
| PRI-55 | Sorties réelles FORM orthogonales qualifiées ; sorties obliques arbitraires ouvertes |
| PRI-54 | Cavité fermée et projection Float32 qualifiées sur cas ciblés ; certification globale de projection ouverte |
| PRI-51 | Balayage exact conservateur implémenté ; BVH persistant ouvert |
| PRI-50 | Fragments et contours incrémentaux, deltas propriétaires ; audits/volume/projection encore globaux |
| PRI-55 | 18 tests ciblés et benchmarks 64 cellules ; qualification intégrale ouverte |
| PRI-55 | Contrat candidat HYDROS documenté, non intégré |

Suite publiée : [ADMISSIO III — PORTUS](PORTUS.md). Qualifier les sorties
FORM obliques, la gestion explicite des erreurs d'admission
et les géométries GLB convexes certifiables. Étendre l'index
spatial et les audits différentiels, puis développer et
qualifier le contrat physique avec HYDROS et le port
transactionnel COUPLING avant tout vendoring.
