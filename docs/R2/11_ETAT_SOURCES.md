# État constaté dans les sources de référence

Analyse locale des sources disponibles dans `/mnt/data/ARKHE-Workspace` et de la décision R5 contenue dans `ARKHE-R5-Sprites-Gameplay.zip`. Pas d'exécution de nouveau code ni de benchmark dans cette livraison documentaire.

## ARKHÉ 0.0.6
- `ARKHE/tools/create-human.py` : source procédurale humaine historique.
- `ARKHE/web/js/scene/humanoid.js` : poses, joints, animation et cargo indépendant. La démarche main-pied emploie un solveur de contact approximatif. Ne pas remplacer la logique existante par un simple changement de sprite.
- `ARKHE/web/js/scene/human-lod.js` : choix d'atlas selon heading, azimut, élévation et phase, seuils 80/65/45 px. `spriteAction` ne couvre qu'une partie des actions ; sélection et actions non supportées gardent un GLB en 0.0.6. R5 exige la migration progressive vers sprite à toutes distances.
- `ARKHE/tools/bake-human-sprites.py` : génération hors ligne ; ce n'est pas encore une génération de sprites à la volée avec vêtements libres.
- `ARKHE/web/js/renderer.js` : orchestration du rendu. Inspecter et adapter les interfaces réellement utilisées au moment du couplage.

## ZETA 1.0.0
- `ZETA/docs/INTEGRATION-1.0.md`, `src/sdk.js`, `src/session-worker.js`, `src/game-bridge.js`, `adapters/visual-host.js` : contrat public, identité des agents, observation, influence, rejeu et adaptation visuelle.
- `ZETA/docs/MATTER.md` : expériences de spécimens et transmission de designs. Pas d'objets fonctionnels arbitraires ni de construction générale ; le module est un sidecar à espace discret.
- `ZETA/src/hydros/matter.js` : quatre solides (stone, wood, fiber, clay), fractions de masse discrètes, porosités, ratios de forme, orientations série/parallèle. `evaluateDesign` produit des mesures pour une éprouvette de 120 g. Les valeurs sont illustratives, pas un catalogue calibré de matières universelles.
- `ZETA/src/hydros/index.js`, `README.md`, `ledger.js` : port physique V1, version 0.1.0, stocks et sondes. HYDROS est actuellement embarqué dans ZETA mais reste indépendant en conception. Aucun solveur général Navier–Stokes n'est implémenté dans cette interface ; champs fluides imposés.

## Conséquence
Le moteur graphique peut être créé dès maintenant à partir de descriptions génériques. En revanche, la fabrication spontanée de matières et d'objets nouveaux nécessite des extensions du domaine physique et des règles de proposition/apprentissage de ZETA. MORPHOS ne doit pas masquer ces lacunes par des recettes prédéfinies ou des objets graphiques déclarés physiques.
