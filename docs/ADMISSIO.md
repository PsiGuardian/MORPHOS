# ADMISSIO — 1.2.0-alpha.38 (candidat expérimental)

**ANGLE — ÉNERGIE — SYMÉTRIE — PERTE — TEMPS**

Source de recherche : [ORIGO VI.8 TRANSMISSIO, d4c33a16](https://github.com/PsiGuardian/Le-Cartel/commit/d4c33a162be6124a0cd0f5c886fb2e3827fe980a).
Base MORPHOS : 00afd7843044e88c183777bbc80056aa48d7e789.
Premier transfert sélectif des prédicats homogènes, de l'intersection
par demi-espaces et du volume orienté d'INTERSECTIO. Le code de
recherche reste un témoin historique autonome, pas une dépendance
de MORPHOS. Aucun chargement de Le-Cartel à l'exécution.

## PRI-55 — Audit et autorité

Le compilateur 0.4.0, les primitives et leurs journaux sont conservés.
core/math.js fournit les opérations vectorielles compatibles, y compris
cross, add, sub, mul et point. Le produit scalaire BigInt requiert un
accumulateur entier distinct. FORM convex-cells.js fournit déjà les
opérations Float64 de découpe, soustraction, triangulation et attaches ;
ne pas les remplacer ni dupliquer leurs opérations de transformation.
ADMISSIO ajoute un mode de mesure/certification rationnelle, sans
tolérance de classification et sans modification des appels existants.
Le module thermique form/transmissio.js est distinct et inchangé.

## PRI-52/54/55 — Contrat public

Toutes les coordonnées sont métriques. Les fractions exactes sont
{n:BigInt,d:BigInt}, avec d>0, PGCD=1 ; elles ne sont pas directement
sérialisables en JSON. Les clés des sommets sont des chaînes de quatre
entiers décimaux canoniques Nx,Ny,Nz,D, avec D>0, dans le repère mondial.
Les handles d'admission sont des objets gelés associés à des données
privées par WeakMap ; ils doivent provenir de la même instance de
module et ne sont ni des reçus persistants ni des preuves authentifiées.

admitCompiledBox(node,part,{maxErrorM}) exige une primitive déclarée box,
les dimensions finies positives, le même nodeId, un maillage local
positions/indices identique à primitive(node), une matrice affine finie
et un budget fini non négatif obligatoire. La matrice réalisée est
celle de part.matrix, non une nouvelle évaluation des quaternions
ou de la hiérarchie. Les huit coins locaux de la primitive sont
transformés par produits et sommes de rationnels binaires exacts.
Chaque coordonnée est comparée exactement à l'évaluation Float64
point(matrix,corner) du compilateur. L'erreur maximale par coordonnée
est exposée en maxCoordinateErrorM. Le déterminant exact doit être
non nul ; les orientations sont inversées pour un déterminant négatif.
Le solide mesuré est l'image affine exacte des coins locaux binaires
par la matrice binaire. Il n'est pas assimilé à l'enveloppe convexe
des triangles arrondis. Ce budget ne borne pas les erreurs antérieures
de calcul de la matrice ni celles du GPU, et ne garantit pas une
topologie identique de la projection. L'appelant fournit une pièce
réellement compilée ; ce contrôle n'authentifie pas le design source.

admitExactConvexCell(cell) accepte le schéma version:1, id, materialRef,
vertices et faces de FORM, pour le sous-ensemble des cellules pleines
exactement convexes et planaires relativement aux coordonnées Float64.
Aucune soudure de sommets ou projection approximative. Contrôles :
sommets uniques, indices et contours convexes, plans de support exacts
orientés vers l'extérieur, au moins un sommet strictement intérieur
au demi-espace par plan, incidence de chaque arête deux fois en sens
opposés, Euler=2, volume signé positif. La reconstruction des plans
doit donner un volume égal au volume signé et des sommets extrêmes
présents dans l'entrée. Le module refuse notamment une face
numériquement non planaire, même si FORM la tolère. Il ne prétend
pas certifier les maillages arbitraires ou importer automatiquement
les cellules produites par toutes les opérations Float64.

Chaque plan est normalisé par PGCD sans inversion du sens.
intersectExactConvex(handles) énumère les intersections de trois
plans indépendants, retient les sommets satisfaisant exactement tous
les demi-espaces, reconstruit les enveloppes planes orientées et
calcule le volume par somme des produits mixtes divisée par six.
L'intersection bornée convexe est déterminée par ses sommets ;
le contrat d'admission assure des solides convexes pleins fermés.
dimension vaut -1 (vide), 0 (point), 1 (segment), 2 (surface),
ou 3 (volume). Pour un contact surfacique les faces peuvent avoir
deux orientations opposées ; le volume est nul. Le résultat
n'est pas un maillage de rendu ni une surface de collision physique.
Chaque face porte sources, la liste des faces de support avec leur
cellId, indice de face et materialRef. Pour une facette subdivisée
en triangles coplanaires, la provenance est celle du plan, pas une
partition surfacique point par point.

measureExactUnion(handles) applique l'inclusion-exclusion aux mêmes
intersections pour un à quatre solides. exactVolumeM3 est un volume
occupé géométrique, pas une somme de volumes matériels. La liste
materials conserve les références distinctes ; materialM3 reste null.
Aucune attribution de masse, de densité, de friction ou de travail
n'est déduite. physicalEvaluation vaut not-performed.

Budgets : 64 sommets et 128 faces par cellule, 64 sommets par face,
32 plans distincts pour une intersection, 4 handles distincts par
requête. La vérification des triplets de plans est O(P^4) au pire
hors coût des BigInt et tris ; l'union par inclusion-exclusion est
exponentielle et volontairement bornée. Aucun engagement temps réel.
La limite de plans peut refuser une cellule ou composition valide.

## PRI-EXP-25 — Qualification ciblée

Node v22.16.0 :
node --test tests/exact-convex.test.js tests/exact-convex-plugin.test.js

8/8 tests réussis : sept tests géométriques et un test d'ABI.
Les cinq modules natifs du compilateur ont été contrôlés par SHA Git
contre la base MORPHOS. Les boîtes sont réellement compilées sous
un groupe ; la rotation, l'échelle non uniforme héritée, le budget
d'erreur et les matrices singulières sont testés. Deux boîtes de
8 m3 ont une intersection de 4 m3 et une union de 12 m3, puis une
union de 16 m3 lors du contact de face. Les références stone@1 et
fiber@1 sont conservées. Deux tétraèdres unitaires décalés de 1/2
selon x ont un volume commun 1/48 m3 et une union 5/16 m3.
125 placements dyadiques sont comparés à un oracle analytique
d'intervalles indépendant. Intersection d'épaisseur 2^-52,
contact par face, arête ou sommet, séparation, union de trois
et quatre boîtes, rejet des cellules ouvertes, inversées,
non planaires et des handles forgés. Une face non planaire
d'écart 2^-52 est explicitement refusée.
Le test d'ABI charge le plugin candidat complet dont le SHA
Git est identique au blob de publication, dans un répertoire
ne contenant que plugin.js et les quatre modules de la capacité.
Les anciens modules sont inchangés ; la suite historique complète
n'a pas été exécutée dans le conteneur (seul un sous-ensemble
natif vérifié est disponible). Pas de benchmark intégré, ni test
visuel, ni validation physique. Les cellules polyédriques testées
sont des fixtures du schéma FORM, pas des sorties qualifiées
de toutes les opérations de découpage ou de soustraction FORM.

## PRI-55 — Distribution et intégration

Quatre capacités de requête dans plugin.js :
geometry.admitCompiledBox, geometry.admitExactConvexCell,
geometry.intersectExactConvex, geometry.measureExactUnion.
Le chargeur existant est réutilisé ; le module ne dépend que
de core/math.js, core/validation.js et geometry/primitives.js.
Aucune boucle, aucun DOM, aucune dépendance interframework.
Les exports publics sont également ajoutés à src/index.js.
La version candidate autonome passe à 1.2.0-alpha.38 ; la
version du compilateur et les bases historiques du workspace
ne sont pas modifiées. L'identité de la distribution est le commit.
Ne pas mettre à jour un vendor ARKHÉ automatiquement.

## Registre

| ID | État |
|---|---|
| PRI-55 | Audit des primitives et premier transfert rationnel réalisé |
| PRI-55 | Admission affine et qualification ciblée réalisées |
| PRI-54 | Écart rationnel de l'évaluation affine contrôlé ; projection Float32 upstream ouverte |
| PRI-52 | Cellules convexes bornées, intersections et unions jusqu'à quatre qualifiées sur fixtures |
| PRI-53 | Références matérielles de source conservées ; partition des provenances de frontière ouverte |
| PRI-50 | Projection graphique différentielle par région à transférer |
| PRI-55 | Huit tests ciblés, plugin isolé vérifié ; campagne native intégrale ouverte |
| PRI-55 | Exploitation HYDROS/ARKHÉ préparée conceptuellement ; pas d'intégration ni vendor modifié |

Suite publiée : [ADMISSIO II — FINITIO](FINITIO.md). Généraliser la frontière d'union
d'EXTERIORA aux cellules convexes admises, partager les prédicats
rationnels de ce module au lieu de créer un second noyau, préserver
les partitions de provenance, puis porter la projection contrôlée
et les deltas de TRANSMISSIO. Qualifier les sorties réelles FORM,
les erreurs numériques et les budgets avant l'intégration physique
par HYDROS et la synchronisation COUPLING.
