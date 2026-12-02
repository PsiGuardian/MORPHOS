# R2 — Provenance et transmission des inventions (proposition de contrat)

## Source et limites
ZETA 1.7.0 CONFLUENCE expose `confluenceReport(agentId?)` après DIVERGENCE. Les racines de connaissances abstraites contiennent `origin`, `knowledge`, `tick`, `kind`, `novel`. Le statut `baseline` représente un historique inconnu, non une invention attestée. Les rapports contiennent `totals`, `retention`, `cohorts`, `history`, et éventuellement `agent.knowledge`. La fenêtre d'événements est bornée ; elle n'est pas un journal matériel complet. Aucune API de fabrication physique arbitraire n'existe dans ce SDK.

## Distinctions obligatoires
- Forme/design immuable (`designId`, `revision`) : description géométrique et matériaux référencés.
- Artefact physique (`objectId`) : instance confirmée, masse et stocks par l'autorité physique, possesseur et état par le domaine inventaire.
- Méthode de fabrication (`methodId`, `revision`) : description des opérations apprises, pas une recette imposée par le moteur.
- Provenance culturelle (`worldId`, `agentId`, `knowledge`, `originTick`, `kind`) : référence à une observation ZETA vérifiée, facultative et non équivalente à une preuve d'invention matérielle.
- Événement de fabrication : identifiant idempotent, intrants/sorties/déchets, énergie, révisions et référence de commit physique ; aucun rendu ne crée cet événement.

## Exemple de description candidate (non fabriquée)
```json
{
  "schemaVersion": 1,
  "worldId": "world:27",
  "designRef": {"id":"design:27", "revision":1},
  "methodRef": null,
  "parentDesignRefs": [],
  "proposedBy": {"agentId":12, "zetaTick":64},
  "culturalRoots": [],
  "physicalCommitRef": null,
  "objectId": null,
  "status": "candidate"
}
```
Ce schéma proposé ne constitue pas un endpoint existant. Les identifiants sont opaques ; aucune catégorie de vêtement, outil, matériau ou usage ne conditionne la représentation. Une révision n'écrase jamais le contenu historique. La transmission d'une méthode ne crée pas une instance physique ; le transfert d'un objet ne prouve pas l'acquisition de sa méthode. Une redécouverte indépendante ne fusionne pas automatiquement les racines. Un objet peut subsister après le décès du créateur, et un savoir peut disparaître alors que l'objet subsiste. Les racines baseline restent identifiées comme telles.

## Tests futurs
Rejeter les références à des révisions inexistantes, les cycles de filiation de design, les commits dupliqués avec contenu différent et les claims de fabrication sans autorité physique. Vérifier la distinction entre oubli culturel et destruction matérielle, héritage d'objet et héritage de méthode, redécouverte indépendante et transmission documentée. Vérifier que le rendu et son cache sont indépendants des états culturels non visuels. Aucune implémentation de ces contrats n'est annoncée par R2.
