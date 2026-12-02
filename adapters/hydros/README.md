# HYDROS port FABRICA V1 — adaptateur géométrique 0.5.1

Le port injecté dans `FabricationClient(registry,{port,scope:'production'})` doit être fourni par l'orchestrateur externe et authentifié. La fonction reçoit `{schemaVersion:1,command,args}` et renvoie une réponse JSON ou Promise. Aucune commande nouvelle n'est supposée exister dans HYDROS 0.1/0.2. Les stocks, réservations, droits, vérifications physiques, conditions, outils, énergie, déchets, objets, journal durable et idempotence doivent tous relever du même domaine autoritaire ou d'une transaction coordonnée réellement atomique.

| command | args |
|---|---|
| reserve | `{proposal}` (préparée par `prepareFabrication`, contient plan canonique et correspondances de matières) |
| evaluate | `{operationId}` |
| commit | `{operationId}` |
| cancel | `{operationId}` |
| status | `{operationId}` |

Réponse : `schemaVersion:1`, `scope:'production'`, `operationId`, `status`, `authority` (identité du domaine) et éventuellement `reason`. Les états sont `reserved`, `evaluated`, `committed`, `rejected`, `cancelled`, `unsupported`, `insufficient-data`, `not-found`. Un état terminal est immuable ; un même ID et une même proposition rendent le résultat déjà enregistré ; contenu différent : conflit explicite. Une réservation tient le stock et le budget, mais ne débite rien. Un rejet terminal ou une annulation libère les réservations. Un commit exige une évaluation encore valide et doit atomiquement vérifier/débiter les intrants, enregistrer produit et déchets, énergie et événement. Une réponse perdue doit être résolue par `status`, jamais par un nouvel ID aveugle.

Un reçu `committed` inclut la `proposal` complète exactement correspondante, `mass` (table par `physicalRef`, `inputMg`, `outputMg`, `wasteMg`), `energyUsedMilliJ` et `outputId` unique. Les entiers non négatifs sûrs sont en milligrammes et millijoules ; `inputMg = outputMg + wasteMg` par révision pour la transformation sans conversion de matériaux. En cas de propriétés, outils, capacité ou modèle manquant, ne pas confirmer. L'énergie est un débit de budget, non une preuve thermodynamique. Pas de flux externe, de réaction chimique ni de transfert entre propriétaires dans ce V1.

Le client contrôle la liaison du reçu au plan complet et les bilans, mais n'a aucun moyen de certifier la vérité du calcul physique ou l'authenticité d'une fonction JS fournie par l'hôte. La sécurité, l'identité, les autorisations, le transport, le verrouillage durable et l'intégration de sauvegardes avec ZETA sont à réaliser avant toute utilisation réelle. Le domaine `examples/fabrica/authority.js` est exclusivement `laboratory`, et ne peut pas produire de design confirmé via le client. Le statut graphique n'est jamais un certificat ou un droit de consommation.

## Mise en œuvre 0.5.1
`geometry-port.js` implémente le vérificateur de confiance pour le domaine HYDROS 0.6.4+fabrica.1. Le noyau MORPHOS n’importe pas HYDROS. Le domaine réel utilise le registre MATERIALS et recalcule indépendamment les volumes. Le seul domaine propriétaire du stock est HYDROS FABRICATION V1. Voir [HYDROS-COUPLING.md](../../docs/HYDROS-COUPLING.md). Les remarques historiques ci-dessus concernant l’absence d’adaptateur sont dépassées pour ce domaine limité ; authentification réseau, données calibrées et orchestration multi-moteur restent ouvertes.
