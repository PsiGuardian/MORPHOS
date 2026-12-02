# EMERGENCE — 0.6.0

## Autorités et périmètre

MORPHOS conserve sa seule responsabilité de représentation. Le lot externe `adapters/zeta/emergence.js` est une politique expérimentale du domaine ZETA : aucune importation croisée des noyaux. `host.js` orchestre les ports publics de ZETA 1.7.0, de FABRICA V1 et de HYDROS 0.6.4+fabrica.1. Le noyau ZETA original et HYDROS original sont inchangés. Le couplage ne possède pas de stock concurrent. La seule source de vérité physique reste HYDROS. Le laboratoire fonctionne avec un propriétaire collectif unique, et ne modélise pas encore les droits des agents individuels. Il n'est pas ARKHÉ. La politique est externe au score de choix d'action ZETA ; aucun effet de la fabrication sur les scores de survie, reproduction, comportement, énergie biologique, ou l'apprentissage symbolique LOGOS. Les deux inventaires (éprouvettes historiques ZETA et fabrication) ne sont pas unifiés : le benchmark ne déclenche pas DISCOVERY. Il ne faut pas faire croire à une intégration complète de la civilisation.

## Boucle expérimentale

A chaque tick, lire les agents survivants et leur dernière action via `observe`/`step(1)` de Game Bridge. Parmi ceux dont l'action est `experiment`, choisir au plus un agent à l'aide d'un tirage déterministe séparé. Si aucun stock disponible compatible ou si le plafond est atteint, ne rien proposer. Le port d'offres expose les boîtes homogènes et non réservées, pas les coefficients de calibration. Le tirage indexé de la politique est indépendant de ZETA. Le stock, les dimensions et la révision sont fournis par HYDROS ; la géométrie est validée par FORM. Les paramètres suivants sont générés par une grammaire d'opérations, pas des recettes ou catégories d'objets :

- Découpage : axe parmi x/y/z, position dans ±30 % de la dimension, trait entre 0,5 % et 24,5 % de la dimension.
- Perçage : centre dans ±15 % des dimensions x/z, rayon de 1,5 % à 29,5 % du minimum de x/z, subdivisions 8/16/24/32.

Ces domaines de propositions sont des choix de conception. Ils ne constituent pas une garantie de faisabilité. L'autorité peut refuser une demande valide géométriquement. Les erreurs locales de compilation sont enregistrées séparément `geometry-rejected`, sans prétendre qu'un reçu HYDROS existe. Les résultats physiques sont `committed`, `rejected`, `unsupported`, `insufficient-data`, `cancelled`. Un échec de transport reste une incertitude, non un refus. Le mode de laboratoire reste candidat. Le succès mesure l'acceptabilité par le modèle synthétique de procédé ; il ne valide ni utilité, ni résistance mécanique, ni invention technologique.

## Apprentissage

Chaque individu suivi mémorise le nombre n de tentatives et s de succès par famille, et les références aux expériences réussies dont il dispose. Le score de sélection est `(s+h+1)/(n+h+2)` où h compte les références positives reçues de tiers de la même famille. Il s'agit d'une moyenne lissée de type Beta(1,1) lorsque h=0, et d'un biais de décision heuristique lorsque h>0, pas d'une inférence statistique indépendante sur les paramètres physiques. En mode `adaptive`, 25 % des décisions de famille explorent aléatoirement ; le reste choisit le score supérieur (égalité aléatoire). Dans 60 % des propositions ayant une référence réussie de la famille choisie, les quatre paramètres normalisés d'un précédent succès sont copiés puis mutés d'un écart uniforme borné ±0,12, avec écrêtage à [0,1]. Le journal conserve l'index de l'ancêtre. La politique `random` n'utilise ni ce score ni l'ascendance. Le générateur et les budgets restent identiques. Les familles et domaines sont fermés au niveau du solveur physique pris en charge ; les objets ne sont pas prédéfinis.

## Transmission culturelle

Utiliser seulement les acquisitions horizontales effectivement enregistrées dans `confluenceReport().history` au tick courant. Si source et destinataire sont encore vivants et qu'une référence de succès détenue au début de la phase de transmission manque au destinataire, copier une seule référence. Pas de cascade au même tick. Les références conservent le créateur initial et l'ascendance de l'expérience. Un relais peut porter la référence après le décès du créateur ; les mémoires individuelles des morts sont supprimées. Les résultats négatifs restent dans le journal ; ils ne sont pas copiés aux pairs par cette politique. Le destinataire ne reçoit pas de matière, et la transmission d'une référence ne signifie pas que son contenu a été exprimé dans le langage LINGUA : c'est une hypothèse de canal supplémentaire déclenchée par un événement social réel. Les éventuels événements horizontaux sortis de la fenêtre CONFLUENCE sont comptés dans `missedHorizontal`. Pas d'héritage vertical de ces références. Les succès sont des racines de transactions, pas nécessairement des formes distinctes ni des inventions utiles.

## Récupération et contrôles

Un monde de laboratoire neuf, dédié à EMERGENCE, possède au maximum 128 opérations HYDROS ; le plafond du pilote est de 48 propositions. Une seule proposition par tick, séquence `em:1` etc. Interdiction de réutiliser ce domaine pour d'autres opérations sans adapter les identifiants. Le port de fabrication prépare, réserve, évalue, commit ; une reprise commence par `status`, pas par un second commit aveugle. Tant qu'une opération est en attente, aucun nouveau tick ni nouvelle proposition. `snapshot` regroupe le checkpoint ZETA, le snapshot HYDROS et la politique. Les contrôles croisent horloge, mémoires vivantes, états et reçus avec le domaine HYDROS ; HYDROS rejoue son propre journal lors de restauration. Le checkpoint de politique est un état local de confiance, pas un journal complet ni une preuve cryptographique. Pas d'atomicité distribuée ni de garantie après panne électrique entre écritures : le laboratoire utilise un domaine en mémoire, et la démonstration écrit un fichier JSON à la fin. La persistance HYDROS précédente est préservée, mais pas raccordée à une transaction durable de l'ensemble des moteurs. Aucun import de rendu ni usage de FPS. Les limites de génération, de matériel et de sécurité de FORM/FABRICA restent valables.

## Protocole comparatif

3 ordonnanceurs ZETA × 4 graines × 2 politiques, 96 ticks, 64 agents au départ, grille 3×3, plafond 120. EVOLUTION, DYNAMICS, LINGUA active, DIVERGENCE et CONFLUENCE actifs ; pas d'émission Ψ, pas de DISCOVERY/LOGOS ni de COEVOLUTION/INSTITUTION dans ce pilote. Stock initial 32 blocs de 50 kg synthétiques ; énergie 100 J par monde, plafond 2 J par proposition ; paramètres de procédé synthétiques, aucune calibration réelle. Les trajectoires ZETA sont comparées exactement au sein de chaque paire, les stocks effectivement consommés peuvent diverger. Les graines sont réutilisées entre modes : résultats descriptifs, pas d'inférence indépendante. Le banc externe produit benchmark.json et benchmark.csv. Les tests de transfert posthume sont construits séparément du pilote ; aucune réussite culturelle n'est imposée au monde libre.

## Limites

Deux familles d'opérations, pas de fabrication générale. Les paramètres de procédé restent synthétiques ; ni utilisation des objets par agents, ni fonction d'utilité émergente, ni équipement automatique, ni évolution de la survie à partir des inventions. Pas de certification Lean, d'intégration ARKHÉ, de test mobile ou de nouveau laboratoire navigateur. Une démonstration CLI et les résultats bruts sont fournis dans le workspace. Pas de modification des noyaux ni de dépendance npm externe. INTEGRATION doit poursuivre ces contrats, les permissions et la persistance, la validation graphique et les budgets de performance.

## Résultats effectivement mesurés

| Indicateur cumulé (12 mondes par politique) | random | adaptive |
|---|---:|---:|
| Propositions | 273 | 273 |
| Commits de laboratoire | 120 | 122 |
| Non-commits (dont 2 rejets géométriques locaux par branche) | 153 | 151 |
| Références transférées | 7 | 7 |
| Échanges horizontaux manqués | 0 | 0 |
| Propositions issues d'un succès précédent | 0 | 5 |
| Références réussies distinctes détenues en fin (somme par monde) | 44 | 46 |
| Dont créateur décédé | 1 | 1 |
| Énergie du modèle (mJ) | 128184 | 130534 |
| Déchets (mg) | 68124744 | 69473949 |
| Découpes tentées / commises | 137 / 5 | 125 / 4 |
| Perçages tentés / commis | 136 / 115 | 148 / 118 |

Le taux d'acceptation descriptif vaut 43,956 % et 44,689 %, soit +0,733 point. Les 273 couples famille/paramètres par branche sont distincts dans chaque monde, cumulés sur les mondes ; cela ne démontre ni nouveauté géométrique mondiale ni utilité. Les cinq variations de paramètres hérités ne constituent pas une preuve de sélection culturelle : elles peuvent provenir d'une mémoire personnelle. Les sept transmissions par branche sont déclenchées par de vrais événements d'échange abstrait ZETA, conformément au mécanisme de couplage conçu. Aucun effet statistiquement établi. Les 12 paires de checkpoints ZETA sont égales et les 24 états combinés restaurés à l'identique. La mortalité et les occasions de transmission limitent les apprentissages.

## Validation logicielle

90 tests MORPHOS, 152 tests HYDROS autonome, 205 tests ZETA, 6 tests HYDROS embarqué dans ZETA (ancien MATTER distinct), 19 tests FABRICA/HYDROS rerun sur MORPHOS 0.6.0, et 11 tests EMERGENCE : 483 exécutions réussies. Les 11 nouveaux tests incluent le déclenchement expérimental, les échanges sans cascade, le relais posthume contrôlé, la non-interférence avec ZETA, le refus sans paramètres, la continuation, la perte de réponse de commit, le budget, l'altération du reçu, le témoin et la concurrence. Le benchmark et les journaux sont dans le workspace. Aucun test de certification physique réelle.
