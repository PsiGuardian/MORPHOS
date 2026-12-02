# Grammaire de formes et de fabrication

## V1 — primitives géométriques bornées
- `box`: trois dimensions complètes positives ; `ellipsoid`: trois diamètres positifs ; `cylinder`: rayon, hauteur ; `capsule`: rayon, longueur totale au moins égale au diamètre ; `sheet`: contour plan simple fermé, épaisseur ; `tube`: polyligne ouverte et rayon. Toutes les valeurs en mètres.
- `group`: nœud sans géométrie, enfants ordonnés par ID canonique. Les nœuds non racines référencent un parent ; un nœud n'a qu'un parent. Un nœud possède une transformation locale et éventuellement un matériau. Le parent ne change pas l'identité des descendants.
- Le compilateur produit une représentation géométrique intermédiaire indépendante de Three.js : positions, normales, indices, matériaux, transformations, boîtes englobantes et attaches. Les maillages temporaires sont dérivés ; sauvegarder la description canonique, pas les buffers GPU.

## Opérations candidates
| Opération | Paramètres génériques | Priorité |
|---|---|---|
| Façonner | primitive, dimensions, matière | GENESIS : représentation seulement |
| Déplacer, orienter | transformation rigide | GENESIS |
| Assembler, détacher | IDs de pièces, attaches | GENESIS : assemblage rigide |
| Découper, percer | plan ou volume outil | lot FORM : opérations bornées |
| Enrouler, plier | axe, courbure, longueur | lot FORM |
| Entrelacer, tresser | chemins, pas, rayon | lot FORM |
| Superposer | couches et ordre | lot FORM |
| Mélanger, comprimer | composants, masses, pression | extension physique |
| Chauffer, refroidir | énergie, durée, conditions | extension physique |
| Fragmenter, dégrader | contraintes et modèle de rupture | extension physique |

Une opération de représentation n'est jamais un acte de fabrication. Le domaine fabrication doit sélectionner des paramètres admissibles, réserver les intrants, demander l'évaluation physique et confirmer le résultat. Un assemblage de formes libres peut créer un nouveau design ; la possibilité de produire un matériau ou de le déformer dépend des lois physiques, du savoir et des moyens disponibles.

## Règles géométriques
- Validation des contours, segments non nuls, indices, normales, transformées et volumes. Rejeter auto-intersections non prises en charge ; ne pas corriger silencieusement les entrées physiques.
- Le volume des primitives simples peut être calculé analytiquement (box = abc ; ellipsoid = πabc/6 ; cylinder = πr²h). Ne pas additionner naïvement des volumes qui se recouvrent. Pour les assemblages complexes publier volume occupé, volume de matière et incertitude séparément si calculés ; sinon `unknown`.
- Les unions visuelles ne constituent pas une fusion de matière. Les intersections volontaires sont permises en aperçu ; les collisions matérielles nécessitent un test distinct.
- Les attaches ont un repère local, une orientation, un type compatible et éventuellement des limites. En GENESIS, parentage rigide ; les contraintes articulées et le tissu ne sont pas simulés physiquement.
- Ne pas réduire les inventions à une classification d'objets connus. Le même graphe doit pouvoir être posé, porté, suspendu ou observé dans le monde suivant la configuration externe.

## Exploration future
ZETA ou un module de fabrication piloté par ZETA propose des mutations de graphe (ajout/retrait, variation de dimensions, substitution de matière, modification d'attache). Définir les budgets d'exploration, la reproductibilité, les observations disponibles et les coûts. Ne pas sélectionner sur une utilité que l'agent n'a jamais observée. Le moteur de forme ne choisit pas les mutations.
