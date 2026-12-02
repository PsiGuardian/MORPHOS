# Feuille de route proposée

| Version | Lot | Livrable |
|---|---|---|
| 0.1.0 GENESIS | Noyau | Validateurs, matière ouverte, primitives, graphe, compilateur, laboratoire et tests |
| 0.2.0 CORPUS | Anatomie | Adaptateur du rig historique ARKHÉ, poses et points d'attache, équipements modulaires |
| 0.3.0 IMAGO | Sprites | Projection à la demande, cache, sélection et intégration expérimentale ARKHÉ |
| 0.4.0 FORM | Transformations | Opérations de forme bornées : découpe, perçage, pliage, tressage, assemblages plus riches |
| 0.5.0 FABRICA | Fabrication | Couplage au domaine d'inventaire et à l'évaluation physique étendue, transactions et rejets |
| 0.6.0 EMERGENCE | Évolution | Propositions autonomes ZETA, observations, transmission, sélection culturelle sans recette |
| 1.0.0 INTEGRATION | Stabilisation | Contrats versionnés, sauvegardes, benchmarks, sécurité et documentation d'intégration |

Jalons non datés, ajustables. Les lots CORPUS et IMAGO peuvent être développés en parallèle d'une extension HYDROS. Aucun report du gameplay ARKHÉ n'est imposé par ce calendrier. L'intégration ZETA 1.0.0 peut commencer avec les sprites existants ; le module fabrication se branche ensuite.

## Arborescence cible
```text
MORPHOS/
  AGENTS.md
  README.md
  CHANGELOG.md
  UPDATE_RULES.md
  package.json
  src/
    index.js
    core/         # validation, canon, versions
    materials/    # propriétés visuelles
    geometry/     # primitives et graphe
    anatomy/      # profils et attaches
    projection/   # contrats, clés, cache abstrait
  adapters/
    three/        # seul adaptateur dépendant de Three.js
    arkhe/
    zeta/
    hydros/
  schemas/
  examples/
    lab/          # laboratoire autonome, fixtures
  tests/
  docs/
  results/
  tools/
```

## GENESIS : définition de terminé
Créer un paquet local privé ES modules avec scripts `test`, `lab`, `benchmark`. Noyau sans dépendances ; laboratoire de géométrie et matière réglable (aperçu simple acceptable, tant qu'il est déclaré). Écrire les schémas, fixtures, journal de tests et README. Au minimum : six primitives, groupe, matériau inconnu défini à l'exécution, assemblage rigide, attache générique, déterminisme et validation. Une démonstration affiche une forme inédite attachée à un repère de corps. Ne pas promettre un atlas complet animé, une physique générale ou le couplage ZETA dans GENESIS.

Critère d'arrêt : archive reproductible, tests exécutés et rapport explicite des limites. Pas de nouveau chantier de sculpture réaliste.
