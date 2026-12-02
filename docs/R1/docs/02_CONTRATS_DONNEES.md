# Contrats de données — propositions V1

JSON sérialisable, UTF-8, identifiants opaques stables, références par ID + révision immuable. Tous les nombres finis, pas de fonctions, URL distantes ou code exécutable. Coordonnées locales en mètres, repère main droite Y haut, +Z avant, +X droite ; quaternion [x,y,z,w] normalisé, translations en mètres, échelles positives. Angles en radians, températures K, masses physiques en g entiers pour ledger de référence, propriétés SI documentées. Couleur sRGB dans les entrées, conversion linéaire au rendu. Tick entier par domaine, ne pas confondre ticks ZETA et frames.

## Registre matière (lecture seule)
```json
{
  "schemaVersion": 1,
  "id": "material:lab-27",
  "revision": 1,
  "visual": {
    "baseColor": [0.46, 0.31, 0.63],
    "roughness": 0.72, "metalness": 0.0, "opacity": 1.0,
    "structure": {"kind": "granular", "scaleM": 0.002, "contrast": 0.3},
    "seed": 27
  },
  "physicalRef": null,
  "provenance": {"kind": "lab-fiction", "source": "fixture-unknown"}
}
```
`physicalRef:null` signifie non évalué, non fabriqué dans la simulation. Les matières physiques sont fournies par l'autorité compétente ; `visual` est fourni ou dérivé par une politique versionnée. Paramètres de structure extensibles, fallback neutre explicite pour structure inconnue, jamais de branchement par nom de matériau. Si la description visuelle manque, utiliser un proxy marqué « apparence inconnue » ; ne pas prétendre avoir déduit la vraie couleur.

## Graphe de forme immuable
```json
{
  "schemaVersion": 1,
  "designId": "design:lab-27",
  "revision": 1,
  "status": "candidate",
  "nodes": [
    {"id":"n1", "kind":"ellipsoid", "sizeM":[0.12,0.07,0.09],
     "materialRef":{"id":"material:lab-27","revision":1},
     "transform":{"position":[0,0,0],"rotation":[0,0,0,1],"scale":[1,1,1]}}
  ],
  "joints": [],
  "sockets": [{"id":"grip", "nodeId":"n1", "position":[0,0,0], "rotation":[0,0,0,1]}],
  "rootNodeId": "n1"
}
```
La taille représente les diamètres complets de l'ellipsoïde. Les types de nœuds ont chacun un schéma strict. Les liens du graphe de représentation forment un arbre enraciné V1 ; joints entre nœuds référencés autorisés dans un lot ultérieur avec solveur et validation adaptés. Les cycles non pris en charge sont rejetés, jamais ignorés. Pas de nom d'objet obligatoire. `status` est transmis par l'hôte ; le noyau ne promeut jamais un candidat. Le statut d'un design ne prouve pas sa fabrication.

## Instance et inventaire (observations externes)
```json
{
  "worldId":"world:27", "agentId":12,
  "appearanceRevision":5,
  "bodyRef":{"id":"arkhe:rig001","revision":1},
  "equipment":[{
    "objectId":"object:123", "designRef":{"id":"design:lab-27","revision":1},
    "socket":"hand.R", "objectSocket":"grip", "mode":"rigid"
  }],
  "pose":{"action":"walk", "phase":0.25}
}
```
L'objet est une instance distincte du design. L'identité logique ne dépend pas du contenu du sprite. `equipment` ne constitue pas une preuve de possession : l'hôte publie uniquement les instances et attaches confirmées par le domaine inventaire. Les `agentId` ZETA sont conservés sans changement de type ; clé logique composée de `worldId` + ID natif. Aucun matériau non disponible n'est ajouté par MORPHOS.

## API proposée (ES modules)
```js
validateMaterial(record, limits);          // résultat structuré {ok, errors}
validateDesign(design, registry, limits); // références, bornes, topologie
canonicalizeDesign(design);               // ordre canonique et unités
compileShape(design, registry, options);   // géométrie locale + sockets + warnings
composeAppearance(body, equipment, pose); // scène auxiliaire, état source immuable
makeRenderKey(appearance, view, profile);  // clé stable, versionnée
renderFrame(scene, view, target);           // adaptateur graphique asynchrone
```
Les signatures sont des cibles, à figer après tests. Validation structurée et erreur explicite sur données non supportées. Un hash de forme exclut ID d'instance, tick et libellé mais inclut révisions, paramètres sémantiques, version du compilateur ; séparer hash de forme, hash d'apparence et clé de vue. Canonicalisation déterministe des flottants dans les limites documentées, rejet NaN/Inf, pas de collisions silencieuses : comparer le contenu canonique sur collision. Ne pas utiliser un hash graphique comme preuve de propriété ou d'authenticité.
