# CAVITAS — 1.2.0-alpha.41 (candidat expérimental)

**ANGLE — ÉNERGIE — SYMÉTRIE — PERTE — TEMPS**

Suite de [PORTUS](PORTUS.md). Base MORPHOS :
b5c97c4c328882e905ecc10ac836b0e866ed3fc2.
Conservation des espaces libres, admission de triangles décodés,
BVH rationnel persistant et qualification de paires physiques.
Le noyau exact demeure l'autorité géométrique ; aucune mécanique
ou boucle de simulation supplémentaire.

## ARK-005 — Audit physique

HYDROS main 4eeada051eaf37fb076170613981987faf72d7e0 :
physical-world.js admet sphere, box et convex (selon version).
convex-world-geometry.js et convex-contact.js traitent les
polyèdres convexes homogènes ; le backend de monde impose
32 sommets et 60 triangles par maillage convexe.
terrain-support.js observe les faces supérieures de boîtes fixes
et ne certifie pas la clearance d'une trajectoire entière.
Aucun corps rigide concave composé identifié dans ce périmètre
audité. Ne pas remplacer un assemblage par un seul convexe.
Le port de fabrication MORPHOS existant reste inchangé.
Le propriétaire de checkpoint COUPLING
f256c51b927fb4d037db32e0861dc9677569361e conserve sa
responsabilité transactionnelle. Pas de nouvelle transaction
interframework dans ce lot.

## ARK-008 — Admission des triangles décodés

admitDecodedConvexMesh({id,materialRef,positions,indices}) reçoit
un maillage triangulé déjà décodé, en mètres, dans un repère
commun déclaré par l'appelant. positions est un tableau plat
de triplets Number, indices un tableau plat d'indices de
triangles, orientation sortante ; tableaux typés admis.
Budgets : 1152 scalaires de position et 384 indices au maximum,
puis budgets d'ADMISSIO (64 sommets distincts, 128 faces,
32 plans). Les coordonnées binaires sont converties exactement.
Seuls les sommets aux coordonnées strictement égales sont
identifiés, par clé rationnelle canonique ; aucune tolérance
de soudure. Chaque triangle conserve son indice de face source
dans l'admission. Une référence matérielle par cellule.
Le noyau admit existant assure les contrôles de convexité,
fermeture, planéité et cohérence volumique. Un maillage
concave ou ouvert est refusé, pas remplacé par son enveloppe.
Le maillage source n'est pas modifié.

C'est une interface de données décodées, pas un lecteur GLB :
pas de parsing des chunks, d'accessors glTF, de compression
Draco, de skinning, d'application des transformations nodales
ou de découpage convexe automatique. Le consommateur doit
établir ces données et leurs provenances ; l'admission ne
certifie pas l'identité de l'objet importé. Aucun GLB réel
Origins disponible dans les fichiers locaux examinés ;
la tentative d'accès au nom de dépôt ARKHE-Origins a renvoyé
404. Aucun GLB ou vendor modifié. Qualification sur fixtures
triangulées et maillage concave produit par FINITIO seulement.

## ARK-008 — Observation exacte de l'espace libre

observeExactSegment(boundary,startM,endM) utilise le cache
privé de buildExactBoundary, jamais les tableaux publics
potentiellement modifiés. Les deux extrémités sont des triplets
Number finis dans le même repère métrique que les cellules.
Pour p(t)=a+t(b-a), t dans [0,1], chaque demi-espace
n.p<=h fournit un intervalle. Si a=(Na,Da), b=(Nb,Db),
les valeurs entières U=(n.Na-hDa)Db et V=(n.Nb-hDb)Da
ont le même dénominateur positif. En cas de signes opposés
ou d'une extrémité nulle, la borne de franchissement est
U/(U-V). L'intersection de ces intervalles donne exactement
la partie du segment appartenant à la cellule fermée.
Le BVH présélectionne les boîtes englobantes susceptibles
de rencontrer la boîte du segment, sans écarter les tangences.

Le résultat contient revision, occupied (intervalles fermés
fusionnés, lo/hi fractions {n:BigInt,d:BigInt}), free
(complément relatif à [0,1], avec includeLo/includeHi),
cellIntervals (intervalles et identifiants de cellules sources),
work (candidates et bvhVisited) et physicalEvaluation.
Les intervalles adjacents ou superposés sont fusionnés,
sans double comptage. Un contact ponctuel est un intervalle
de longueur paramétrique nulle ; un trajet sur une paroi
est occupé. Un segment dégénéré correspond à une requête
ponctuelle dont le domaine paramétrique reste [0,1].
Les fractions ne sont pas directement sérialisables en JSON.
Le caractère libre est celui de l'union des cellules admises.
Il ne certifie ni la connexité générale de l'espace libre,
ni la navigabilité, ni la trajectoire balayée d'un objet
avec rayon non nul. Aucun calcul de forces.

Pont de 4 x 2 x 3 m, constitué de trois boîtes :
volume occupé exact 16 m3, volume de l'enveloppe 24 m3,
espace libre sous le tablier 8 m3. La coupe longitudinale
dans le passage est entièrement libre. La coupe transversale
à hauteur 1 m rencontre deux intervalles séparés par un
intervalle libre. Un trajet traversant les trois cellules
à hauteur 2,5 m possède un intervalle occupé continu.
Cavité fermée de FINITIO (six cellules) : volume 26 m3,
espace vide central 1 m3, trajectoire verticale traversant
deux parois distinctes. Tangences et points testés.

## PRI-51 — BVH rationnel persistant

Adaptation du refit de LOCALITAS : le balayage de FINITIO
est remplacé par un seul BVH commun aux voisinages et aux
requêtes de segments. Boîtes exactes par comparaison des
coordonnées homogènes, sans échelle dyadique commune.
Construire par médianes selon les axes cycliques ; enregistrer
le chemin de chaque feuille. À identifiants fixes, reconstruire
les chemins des handles modifiés et partager les autres branches.
Retirer les relations de voisinage incidentes aux cellules
modifiées puis les recalculer par requêtes inclusives.
Les autres relations sont conservées. Les anciens états restent
intacts. Une actualisation sans modification ne reconstruit
aucun nœud. Les chemins ne sont pas rééquilibrés.
Le calcul conserve les scans des handles et copies des
ensembles de voisinage ; coût total non strictement local.
work.comparisons désigne désormais les visites de nœuds BVH
(et non les comparaisons du balayage historique).
work.bvhRebuilt compte les nœuds reconstruits, y compris
les éventuelles copies répétées lors de plusieurs modifications.
Le benchmark renomme sweepComparisons en bvhVisited pour
éviter l'ambiguïté. La limite de 64 cellules reste en vigueur.
Aucun changement des audits volumiques/topologiques globaux
ni de projectExactBoundary (projection globale).

## ARK-005/008 — Qualification de contacts natifs

Le test facultatif exact-cavitas-hydros.test.js charge
convexCollision et convexMassProperties de HYDROS épinglé ;
convex-contact.js eb2dc8c0561a3abc45213fa1bac8de1094ad5988
numeric-kernel.js c2d545a7936e33734b6c9c9f2309a8efaceeecd3.
Ces fichiers locaux ont été vérifiés par SHA Git.
Les trois cellules du pont sont projetées en Float64 avec
maxErrorM=0 et réadmises par PORTUS. Les positions des
corps de test sont leurs centres de masse natifs, orientation
WXYZ identité. Les masses sont exclusivement des données
de test, non inférées des références matérielles.
Une sphère de rayon 0,25 m est échantillonnée en 17 positions
sous le pont (pas 0,25 m). Les 51 requêtes indépendantes
sphère/cellule sont séparées. Une requête sphère/pilier
et une sphère/tablier sont pénétrantes ; une enveloppe pleine
4 x 2 x 3 m fournit une pénétration artificielle au milieu
du passage. Ce résultat porte sur GJK/EPA par paires,
pas sur l'intégration temporelle, un balayage continu,
la fusion des manifolds, les forces ni un corps composé.
Le mot impact dans le nom du test désigne une configuration
de pénétration et non une simulation d'impact dynamique.

## Qualification ciblée

Node v22.16.0.
HYDROS_ROOT=/chemin/vers/HYDROS node --test tests/exact-*.test.js
32/32 réussis, dont 25 tests précédents inchangés et sept
nouveaux (cinq géométriques, un plugin isolé, un HYDROS).
Sans HYDROS_ROOT les deux essais HYDROS facultatifs sont ignorés.
Contrôles nouveaux : passage, cavité et contacts limites,
admission triangulée avec sommets dupliqués et provenance,
rejet de maillage ouvert et de la frontière concave du pont,
intersection d'intervalles de cellules superposées, update
sans mutation, refit 64 feuilles (7 nœuds sur 127),
comparaison de frontières avec reconstruction complète,
segment à coordonnée 2^40 m, chargement sélectif de cinq
fichiers JS, essai natif de contacts.
Le noyau et plugin PORTUS locaux ont été comparés aux
empreintes Git upstream. Les fichiers CAVITAS publiés
correspondent par SHA Git aux fichiers exécutés.
Campagne historique intégrale non exécutée, pas de test WebGL.

## Benchmark de frontière

node examples/benchmark-exact-boundary.js

Réutilise le scénario FINITIO : chaînes de 16,32,64 cellules
unitaires et déplacement de 0,25 m de la dernière cellule
selon y. Deux échauffements, médianes de sept mesures,
ordre cyclique ; frontière, topologie, volume et projection
comparés avant mesure. L'option reference force le
raccordement global, mais utilise elle aussi le BVH courant.
Temps en ms, projection complète mesurée séparément.

| Cellules | Local | Complet | Raccordement global | Projection | Nœuds refittés/total | Visites |
|---:|---:|---:|---:|---:|---:|---:|
|16|1.753975|6.035989|8.676555|2.009893|5/31|9|
|32|1.413531|5.793340|11.493572|1.865690|6/63|11|
|64|2.254895|9.739598|31.975061|3.363947|7/127|13|

Deux propriétaires redécoupés et trois raccordés dans chaque
cas. Sur 64 cellules, delta JSON de 3567 octets contre 46375
pour un état complet ; projection de 532 triangles.
Accélération locale/complet d'environ 4,32 sur ce cas.
Ce benchmark compare des chemins de la même version, pas
une mesure isolée du bénéfice du BVH contre l'ancien sweep.
Pas de mesure mémoire, énergie, transport ou simulation.

## Publication et registre

Deux capacités sélectives supplémentaires :
geometry.admitDecodedConvexMesh, geometry.observeExactSegment.
Même noyau et mêmes trois dépendances ; pas de nouveau vendor.
Version autonome candidate 1.2.0-alpha.41.

| ID | État |
|---|---|
| ARK-005 | Audit ciblé et contacts natifs par paires ; corps composé et dynamique ouverts |
| ARK-008 | Admission de triangles décodés ; GLB réels et décomposition concave ouverts |
| ARK-008 | Intervalles libres et cavité qualifiés sur cas ciblés |
| PRI-51 | BVH persistant implémenté et testé |
| PRI-54 | Audits volumiques/topologiques différentiels ouverts |
| PRI-50 | Projection différentielle ouverte |
| ARK-008 | Port géométrique physique qualifié sur deux expériences natives ; contrat général ouvert |
| ASY-08 | Transactions interframework ouvertes |
| QUAL-02 | Modèles réels Origins non qualifiés |

HYDROS, COUPLING, ZETA, Le-Cartel, ARKHÉ Origins et leurs
vendors restent inchangés. Aucun changement de GLB.

Suite proposée : CAVITAS II — COMPOSITA. Définir dans HYDROS
le contrat des corps composés, en réutilisant les contacts
convexes et le solveur natif, avec référentiel de centre de
masse, bilans matériels, élimination des contacts internes,
manifolds et qualification dynamique. En parallèle, achever
les audits et projections différentielles MORPHOS puis
qualifier les données convexes réelles de GLB. COUPLING
conserve l'autorité des transactions interframework.
