# MORPHOS — Instructions impératives aux développeurs et agents IA

Référentiel R1 · Projet à créer · Cible initiale MORPHOS 0.1.0 — GENESIS

## Mission
Développer un framework indépendant de représentation et de morphogenèse procédurale. Transformer une description de matière, de forme, d'assemblage et de pose en représentation observable, notamment en sprites animés cohérents avec ARKHÉ. La civilisation doit pouvoir concevoir et utiliser des objets que le développeur n'a jamais dessinés ni nommés. La fermeture du langage de primitives de la première version est une limite explicite, non une liste fermée d'objets.

## Invariants
- ZETA possède l'identité, les décisions, la mémoire et l'évolution des agents ; HYDROS possède les matières, les stocks et les évaluations physiques ; MORPHOS représente les artefacts et les corps ; ARKHÉ possède les commandes du joueur, l'expérience de jeu et la projection spatiale. Un orchestrateur transactionnel coordonne les mutations ; aucune double autorité.
- MORPHOS ne décide pas de l'invention, de son utilité, de son nom, de sa diffusion ou de sa fabrication effective. Il ne crée ni matière ni énergie. Une forme candidate peut être géométriquement valide et physiquement irréalisable.
- Aucun catalogue obligatoire de tuniques, outils, armes, métiers, époques ou recettes. Aucune condition spéciale `if material === 'wood'` ou `if object === 'shirt'` dans le noyau de représentation. Des presets de démonstration sont autorisés hors noyau, jamais comme passage obligatoire.
- Toute matière inconnue mais décrite par des propriétés visuelles valides doit pouvoir être affichée sans nouveau code ou asset. Ne pas inventer les propriétés physiques absentes. Une apparence ne constitue pas un certificat physique.
- Préserver les anciens personnages expressifs d'ARKHÉ. Aucun retour imposé au GLB réaliste. Les géométries auxiliaires sont autorisées pour produire les sprites ; le rendu final des êtres vivants reste en sprites, y compris au zoom rapproché. Arche, terrain et caméra restent 3D.
- Les vêtements et objets doivent suivre les mêmes articulations, repères, échelle et profondeur que le corps ; les accessoires ne sont pas un personnage complet pré-dessiné. Aucune multiplication combinatoire d'atlas préfabriqués.
- Le rendu est en lecture seule vis-à-vis de l'état scientifique et du gameplay. Le cache, les FPS, le niveau de détail, la caméra et les échecs graphiques ne changent aucune trajectoire logique. Toute génération aléatoire visuelle utilise une graine isolée.
- Séparer simulation, représentation, adaptateurs et laboratoire ; dépendances orientées vers les contrats et non vers des internes privés. Node >=20, ES modules, navigateur ; Three.js uniquement dans l'adaptateur graphique si nécessaire, version épinglée. Aucun serveur requis pour le noyau. Pas d'appel obligatoire à un service IA externe pendant le jeu.
- Ne pas modifier ZETA, HYDROS ou ARKHÉ sans lot d'intégration explicitement identifié, tests et migration. Ne pas bloquer le gameplay en attendant la fabrication générale ou une perfection graphique.
- Toute version : consulter les fichiers de docs, préserver les tests, documenter les décisions, versionner contrats et sauvegardes, distinguer testé / non testé / hypothétique, fournir fichiers finaux et archive vérifiée. Aucune fausse certification, notamment Lean ou physique.

## Ordre de lecture
README.md puis docs/00_INDEX.md. Respecter les décisions explicites les plus récentes du responsable (R5 sprites). Toute contradiction avec une ancienne exigence de photoréalisme ou d'atlas d'objets exhaustif doit être résolue en faveur de cette orientation.
