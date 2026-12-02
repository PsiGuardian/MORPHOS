# FORM 0.4.0 — Transformation géométrique candidate

## Mission et autorité
FORM étend le langage de formes R1 sans ajouter de catalogue d'objets ou de recettes. Le noyau est indépendant de ZETA, HYDROS et ARKHÉ. Les opérations sont proposées par l'appelant, non choisies par le moteur. Une opération réussie valide uniquement une représentation. Ni stock, ni masse, ni énergie, ni liaison physique, ni connaissance d'agent ne sont créés. Toute sortie est `candidate`, même si l'entrée était `confirmed`; `physicalEvaluation` vaut `not-performed`. FABRICA devra réserver les intrants, évaluer, comptabiliser les déchets, puis confirmer via l'autorité physique. Une nouvelle révision n'est pas une transaction physique.

## Interface V1

```js
import {applyForm, runForm, replayForm, compileShape, rasterSprite} from './src/index.js';
// registry : registre MaterialRegistry fourni par l'appelant, design : description V1
const op = {kind:'cut',nodeId:'plate',axis:'x',atM:0,kerfM:0.005};
const result = applyForm(design,op,registry);
const journal = runForm(design,[op],registry);
replayForm(journal,registry);
const scene = compileShape(result.design,registry);
const sprite = rasterSprite(scene,{azimuth:35,elevation:45,resolution:256});
```

Les schémas `form-operation-v1.schema.json` et `form-plan-v1.schema.json` décrivent les données. Le validateur effectif est le code : il vérifie aussi références, invariants et géométrie. Les primitives et descriptions V1 ne changent pas. `applyForm` compile la source puis une nouvelle description isolée et compilable ; révision +1, identifiant du design conservé, statut candidate. `runForm` enchaîne 1–16 opérations de manière fonctionnelle ; aucune mutation partielle de l'entrée en cas d'erreur. Le journal inclut source canonique, opérations, diagnostics, bilans et empreintes avant/après, résultat et version de compilateur. `replayForm` réexécute et compare la totalité de la représentation canonique. Il exige le même compilateur et les mêmes révisions de matières. Les empreintes FNV historiques sont des clés informatives, pas des signatures cryptographiques, ni une autorisation ni une protection contre des entrées entièrement falsifiées. Le journal complet est limité à 256 Kio ; rejeter un plan qui dépasse le budget. Les clés des caches sont invalidées par la nouvelle version du compilateur.

## Domaine des dix opérations

| kind | Paramètres | Domaine et résultat |
|---|---|---|
| `cut` | nodeId, axis (x/y/z), atM, kerfM | Boîte, ou feuille convexe suivant x/z ; deux morceaux conservés, trait de coupe soustrait |
| `drill` | nodeId, centerM [x,z], radiusM, segments 8–32 | Boîte ou feuille rectangulaire alignée localement ; trou polygonal traversant Y |
| `fold` | nodeId, atM, angleDeg −150..150 | Feuille convexe, pli à x=atM autour de Z ; deux panneaux rigides |
| `wind` | nodeId, radiusM, turns 1–8 | Tube initial rectiligne, échelle locale unitaire ; hélice polygonale |
| `braid` | nodeIds (2–4), radiusM, turns 1–8 | Torsade hélicoïdale multibrin, brins de même longueur et même repère |
| `plait` | nodeIds (3), spacingM, clearanceM, cycles 1–4 | Tresse alternant croisements dessus-dessous ; 6 croisements/cycle |
| `assemble` | nodeIds, groupId | Regroupe des nœuds frères sous un groupe identité |
| `detach` | groupId | Dissout un groupe non racine identité, sans matériau propre ni socket |
| `place` | nodeId, position, rotation | Remplace translation et quaternion locaux, conserve échelle et descendants |
| `stack` | nodeIds, baseM, gapM | Couches rectangulaires de même parent, rotation identité et échelle locale unitaire, suivant +Y |

Toutes les dimensions sont en mètres, angles en degrés pour `fold`. Les opérations de découpe, perçage, pliage et routage des brins portent uniquement sur des feuilles du graphe sans socket direct ; une remappage explicite reste à développer. La racine géométrique peut être remplacée par un groupe du même ID. Les morceaux issus d'une découpe, perforation ou pli sont des enfants du groupe original, reprennent son matériau effectif (héritage du parent si nécessaire), et portent des ID dérivés vérifiés sans collision. Les groupes et couches ne sont pas soudés. Les paramètres locaux sont transformés par la hiérarchie. Une échelle anisotrope ancêtre peut modifier la métrique mondiale : le pli et les longueurs de brin sont définis dans le repère local, pas des contraintes de rigidité en coordonnées monde.

## Géométrie et bilans

### Découpe
Pour une boîte d'étendue L sur l'axe local, centre en 0, coupée en c avec trait k, les longueurs des deux morceaux sont L/2+c−k/2 et L/2−c−k/2. Les deux doivent rester admissibles. La quantité géométrique retirée est k fois l'aire transversale. Pour une plaque convexe, deux clips par demi-plans conservent les contours en deçà de c−k/2 et au-delà de c+k/2 ; les polygones dégénérés, concaves en entrée ou incompatibles avec le compilateur sont refusés. Le trait est un volume géométrique à retirer, pas un déchet matérialisé ni débité d'inventaire.

### Perçage
L'ouverture est un polygone inscrit dans le cercle, construit par les rayons uniformes et les rayons passant par les quatre coins du rectangle. Cela partitionne le reste en secteurs quadrilatéraux extrudés. L'aire effectivement retirée est celle du polygone, calculée par la formule du lacet ; l'aire du cercle idéal est indiquée séparément. La flèche radiale maximale est bornée par R(1−cos(pi/N)). Les parties gardent des faces internes coplanaires ; pas de maillage soudé ni de CSG générale. Les secteurs trop minces, dégénérés ou excédant les budgets sont refusés.

### Pliage
Le plan est divisé sans trait ; le panneau positif est transformé par q autour de Z et translation p−R(q)p, p=(c,0,0). Tous les points de la ligne d'articulation restent fixes. La matière des deux panneaux n'est ni étirée ni supprimée dans ce modèle géométrique ; le recouvrement, la déformation de l'épaisseur, la plasticité, le rayon de courbure et les contraintes restent inconnus. Le pli n'est pas une simulation mécanique.

### Enroulement, torsade et tresse
Le tube initial est une polyligne à deux points, de longueur locale L. L'enroulement utilise 16 segments par tour, N=16t, corde de longueur d=2R sin(pi/16), élévation par segment h=sqrt((L/N)^2−d^2). Longueur discrète conservée ; on refuse L/N<=d. La torsade utilise des phases décalées, un même repère et des longueurs égales. La tresse à trois brins fait alterner les permutations de voisins (0,1) et (1,2), avec déplacement cosinus et décalage sinusoïdal de profondeur opposé à chaque croisement. Six croisements rétablissent la permutation et équilibrent les longueurs transversales ; huit segments par croisement. Une bissection de 60 itérations résout la montée commune pour que chaque polyligne conserve L. Le compilateur GENESIS vérifie les segments, les angles et l'auto-intersection de chaque tube. Les espacements nominaux sont contrôlés, mais la collision entre brins à des abscisses différentes n'est pas certifiée. La longueur de l'axe polygonal n'est pas la longueur d'une fibre physique courbe, ni une preuve de conservation du volume. Les tubes gardent le volume inconnu (`null`) hérité de GENESIS.

### Bilan
Pour les pièces de volume analytique connu, somme par référence de matière `beforeKnownM3`, `afterKnownM3`. Les pièces inconnues sont dénombrées séparément. Le volume local retiré est multiplié par le déterminant du repère mondial de la pièce initiale. Découpe, perçage et opérations ne modifiant pas les volumes connus contrôlent V_avant = V_après + V_retiré par matériau, tolérance relative 1e-9 avec plancher 1e-12 m³ sur l'échelle de comparaison. Pour les routages de tubes, aucun retrait ni volume matériel n'est déduit de la longueur ; `removedWorldM3=null`. Le recouvrement et le volume occupé ne sont jamais estimés par addition des pièces ; `occupiedM3=null`, `physicalMassKg=null`. Aucun changement des propriétés matérielles, aucune densité inventée.

## Validation et mesures

71 tests Node, dont 18 nouveaux FORM : 64 découpes pseudo-aléatoires (graine 27), 24 perçages décentrés, quatre subdivisions de perçage centré, 31 angles de pli, tresses/torons, rejets, invariants, déterminisme et rejeu. Le centre du trou est transparent dans une vue orthographique de dessus IMAGO. Test d'égalité des géométries et métadonnées (hors empreintes versionnées) : 65 designs GENESIS et 50 poses CORPUS contre 0.3.0 ; huit vues raster historiques identiques pixel par pixel et métadonnées égales. Les 16 PNG avant/après (huit exemples) sont exportés, décodés et inspectés ; planche et descriptions dans `results/form/samples`. Les 8 opérations de démonstration sont conformes au schéma structurel (Python jsonschema). Tous les anciens tests sont conservés.

Benchmark Node v22.16.0, Intel Xeon Platinum 8573C, 30 applications par fixture après une chauffe, compilation avant/après incluse, une rasterisation supplémentaire à froid. Résultats bruts dans `results/form/benchmark.json`. Aucun débit multi-agents ni temps GPU ou mobile mesuré. Les résultats visuels sont des fixtures, non des inventions émergentes. La différence de cadrage avant/après est une mise à l'échelle pour l'aperçu ; consulter les métadonnées pour l'échelle métrique. Les profils et styles historiques ARKHÉ n'ont pas été ajoutés.

## Laboratoire et limites

`npm run lab`, http://127.0.0.1:8080/examples/form/index.html. FR/EN pour les contrôles principaux, éditeur JSON (registre de matières fixture), plan d'opérations, vues avant/après, rapport, export du journal et rejeu. HTTP et syntaxe JS vérifiés ; navigateur Playwright par défaut absent, Chromium système bloque l'accès local (`ERR_BLOCKED_BY_ADMINISTRATOR`) : interactions et export navigateur non vérifiés. Les PNG CPU sont indépendants de ce blocage. Pas de certification Lean. Les limites héritées (128 nœuds, profondeur 16, 50 000 triangles, 256 points, 256 Kio JSON, 100 m) s'appliquent. Pas de géométrie booléenne générale, soudures, perçage arbitraire 3D, collision inter-brins certifiée, simulation de tissus, ni de fabrication. Aucun autre moteur n'a été modifié.

## Prochaine étape FABRICA
Définir un contrat transactionnel et des entrées physiques explicitement supportées par HYDROS. FORM fournit une intention, un avant/après géométrique, un bilan non physique et des diagnostics ; une forme ne peut pas s'autoriser elle-même. Gérer les réservations, les intrants, déchets, énergie, propriétés manquantes, idempotence, validation de l'autorité et restauration. Si HYDROS ne supporte pas une transformation, la laisser candidate et retourner `unsupported`/`insufficient-data`. Ne pas prétendre avoir déjà réalisé l'intégration.
