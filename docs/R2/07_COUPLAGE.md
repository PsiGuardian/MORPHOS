# Couplage avec les moteurs existants

## ZETA 1.0.0
Utiliser le SDK public `ZetaClient`, le protocole de session version 1 et `VisualHost` pour les observations. ZETA conserve agents, décisions, savoirs, cellules, cycle de vie ; l'hôte convertit les cellules en coordonnées de scène. Les commandes `observe`, `step`, `emitInfluence`, `exportSave` et `replaySave` existent. Le canal `psi` est une pression adaptative, non une instruction imposée. Préserver la distinction avec les pouvoirs actuels d'ARKHÉ.

La fabrication libre d'objets persistants et le port d'équipement exigent un nouveau contrat de domaine. Ne pas inventer une commande SDK existante `craft` ou `equip`. Pour le premier laboratoire, utiliser des fixtures explicitement indépendantes de la population ZETA. Pour la future intégration, proposer des extensions versionnées, par exemple `proposeFabrication`, `evaluateCandidate`, `commitFabrication`, `observeArtifacts`, en les déclarant nouvelles et en testant leur autorité.

## HYDROS 0.1.0
Les exports `HydrosMatter`, `evaluateDesign`, `designInputs`, `normalizeDesign`, `probeFluid` concernent des éprouvettes discrètes, pas des objets arbitraires. Développer une passerelle physique étendue avant d'autoriser des artefacts confirmés dans la civilisation. En GENESIS, visualiser les matières et éprouvettes existantes ou utiliser des fixtures sans débit de stock. Ne pas appeler `experiment` à chaque rendu : il consomme 120 g et 60 J par succès.

## Orchestrateur futur
- Réserver les stocks par identifiants, vérifier révisions et droits ; évaluer le design et les transformations avec les paramètres physiques requis.
- Au commit, enregistrer atomiquement intrants, sorties, déchets, énergie et événement. Une clé d'idempotence unique par opération évite le double débit ; un même ID avec contenu différent est un conflit. En cas de perte de réponse, consulter le résultat enregistré, ne pas réémettre aveuglément.
- Publier la révision confirmée à ZETA, puis le delta visuel à MORPHOS. Une erreur graphique ne déclenche jamais une nouvelle fabrication. La récupération doit préserver la cohérence du journal et des domaines autoritaires.
- Stocker l'état des artefacts, inventaires, matières, attaches et révisions avec la sauvegarde de session ZETA et le checkpoint physique au même point de cohérence. Les images et caches sont régénérables. Ne pas confondre rejeu déterministe local et preuve d'authenticité.
- Les événements de transfert et de décès doivent libérer ou déplacer les objets selon la politique du domaine inventaire ; pas de disparition implicite parce qu'un sprite est retiré.

## ARKHÉ
Créer un adaptateur distinct `morphos-arkhe` alimenté par l'état projeté. Garder identité, sélection, suivi caméra, collisions et logique d'assaut indépendants. Pendant la migration, conserver les tests de l'ancien rendu et isoler le nouveau derrière un mode expérimental ; la cible R5 reste exclusivement sprite pour les êtres vivants. Ne jamais embarquer MakeHuman ou les masters W2 dans le frontend.

Les horloges sont distinctes : ticks ZETA, ticks ARKHÉ, temps graphique et cadence de génération. Synchroniser via événements ordonnés et révisions ; l'échec d'une projection n'empêche pas un tick. L'intégration ZETA peut avancer sans attendre la totalité de MORPHOS : afficher les agents avec les sprites historiques et enrichir leur équipement progressivement.

## R2 — référence ZETA 1.7.0
La référence de version devient ZETA 1.7.0, toujours via SDK v1. CONFLUENCE et DIVERGENCE sont disponibles en opt-in ; les observations de provenance concernent les connaissances abstraites et ne constituent pas une fabrication. Lire 13_PROVENANCE_ARTIFACTS.md pour les contrats proposés. Aucun moteur MORPHOS livré à ce stade.
