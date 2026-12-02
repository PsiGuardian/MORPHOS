# MORPHOS — Référentiel fondateur R1

**Objet de cette livraison : instructions de création du framework, pas code exécutable.**

MORPHOS rend visible la forme issue des expérimentations du vivant. Il ne remplace ni ZETA, ni HYDROS, ni le moteur de jeu ARKHÉ. Son premier objectif est de rendre une nouvelle matière ou un nouvel assemblage compatible avec un habitant existant sans que le développeur doive dessiner chaque objet.

## Démarrer le projet
Créer un répertoire `MORPHOS/` à côté de `ARKHE/` et `ZETA/` dans le Workspace. Déposer le contenu de ce référentiel dedans. Ne pas écraser les autres projets.

```text
ARKHE-Workspace/
  ARKHE/
  ZETA/
    src/hydros/       # HYDROS 0.1.0 est actuellement embarqué ici
  MORPHOS/
    AGENTS.md
    README.md
    docs/
    src/             # à développer
    tests/           # à développer
    examples/        # à développer
  Art/               # références, masters archivés
  MakeHuman/         # bibliothèque archivée, non requise
```

La référence de départ est ARKHÉ 0.0.6 + instructions R5, ZETA 1.0.0 et HYDROS 0.1.0. Les lots W2 restent archivés. Les contrats MORPHOS proposés sont version 1 ; ils ne sont pas encore implémentés. Les autres moteurs n'ont pas été modifiés.

## Définition de la première livraison exécutable
MORPHOS 0.1.0 — GENESIS : noyau déterministe et sans dépendance de rendu, validateur des données, formes élémentaires et assemblages, matériaux extensibles, points d'attache, projection de démonstration et tests automatisés. Un exemple avec une matière définie seulement après compilation et une forme inédite doit fonctionner sans changement de code. Laboratoire indépendant. Pas de prétention à une civilisation inventant déjà librement des vêtements dans ZETA : cela exige des extensions de fabrication, de cognition et d'évaluation physique.

## Lancer le développement
Consulter AGENTS.md et docs/00_INDEX.md ; suivre le plan de docs/09_ROADMAP.md. Les futures commandes `npm test`, `npm run lab`, `npm run benchmark` sont des exigences à implémenter et non des commandes disponibles dans cette archive.
