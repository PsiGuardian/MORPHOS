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

## État après GENESIS
Noyau livré, 19 tests Node réussis. Validation visuelle interactive bloquée dans l'environnement courant. CORPUS : adapter le rig réel lorsque les sources ARKHÉ sont disponibles. IMAGO : projection profondeur, animation, cache et style historique. Voir docs/ACCEPTANCE.md pour les exigences restant ouvertes.

## État après CORPUS
Noyau générique livré, 35 tests Node réussis ; deux profils de démonstration, attaches rigides et segmentées, clips et diagnostics. RIG-001 et mapping des actions réelles restent conditionnés par les sources ARKHÉ. IMAGO est la prochaine priorité, avec profondeur réelle, sprites, cache et validation visuelle ; ne pas présenter le rendu Canvas comme le style final.

## État après IMAGO
Projection CPU, PNG, métadonnées, cache borné et ordonnanceur livrés ; 53 tests Node réussis. Le prototype ne reproduit pas encore le style historique, ne dispose pas de Worker graphique, ni d'adaptateur ARKHÉ 3D. Validation navigateur/mobile et budgets à froid restent ouverts. FORM 0.4.0 : transformations géométriques bornées, diagnostics, propositions sans création de matière ; préparer les contrats de FABRICA.

## État après FORM
0.4.0 : dix opérations candidates bornées, journal/rejeu, bilans géométriques, 71 tests, laboratoire et 16 PNG. Découpe/perçage/pli/tresses ne valent pas validation mécanique ou fabrication. Prochaine priorité FABRICA : contrats d'inventaire, évaluation physique, transactions atomiques et idempotence ; les opérations non prises en charge par HYDROS restent candidates. Aucun couplage réel encore effectué.

## État après FABRICA
0.5.0 : client et domaine expérimental livrés, 90 tests ; véritable autorité HYDROS non connectée. EMERGENCE : propositions et apprentissage sur retours effectifs, jamais sur rendu ou verdict fictif.

## État après FABRICA 0.5.1
Raccordement logiciel HYDROS 0.6.4+fabrica.1 livré pour découpe/perçage homogènes. Persistance locale et 19 tests croisés. Calibration réelle, outils, composites, authentification et orchestration ZETA/ARKHÉ restent ouverts. Le prochain lot MORPHOS est EMERGENCE 0.6.0.

## État après EMERGENCE 0.6.0
Extension externe du domaine décisionnel ZETA ; propositions paramétriques, retours HYDROS, variations des succès, relais sur événement social CONFLUENCE. Laboratoire uniquement. INTEGRATION devra connecter le jeu, les droits d'accès, les équipements, la persistance globale et les mesures de performance, sans assimiler l'acceptation d'un procédé à l'utilité d'un objet.

## 1.0.0 INTEGRATION
SDK V1 et Workers livrés, contrats géométriques conservés. W10 fournit les adaptateurs externes natifs et la persistance du laboratoire. Restent : recette du jeu actif, mobile/GPU, anatomie animale historique, vêtements déformables, procédés physiques généraux et mesures scientifiques réelles. Voir docs/INTEGRATION.md.

## KINESIS — 1.1.4
HumanoidPose : gestes rythmiques stationnaires et cycle inversé, descripteurs sans dépendance de rendu. À poursuivre : contacts dynamiques, imitation apprise et animation de corps entier selon les responsabilités du moteur.
