# MORPHOS 1.0.0 — INTEGRATION / SDK V1

Paquet ES modules privé et indépendant, sans dépendance npm externe. Le compilateur géométrique reste 0.4.0, les contrats de description restent V1 : les journaux FORM, formes et caches historiques ne sont pas invalidés. `SDK_VERSION` désigne la distribution et `PROTOCOL_VERSION` le transport. Le référentiel R2 est conservé dans `docs/R2` (documents de proposition, non preuves d'acceptation). Les exports historiques restent disponibles.

## Transport et API

`new MorphosSession({cacheBytes})` accepte `handle({protocolVersion:1,id,command,args})`. Une réponse comporte `{protocolVersion:1,id,ok:true,result}` ou `{protocolVersion:1,id,ok:false,error:{code,message}}`; ID null si enveloppe illisible. `MorphosClient(send)` exige une fonction de transport de confiance. `localMorphos()` crée une session isolée. `nodeMorphos()` et `browserMorphos()` fournissent `{client,close}` et utilisent de vrais Workers avec transfert de buffers RGBA8. Les commandes sont séquentielles, une requête en vol par client/worker ; concurrence rejetée, pas de retry automatique, timeout fermé avec résultat incertain. Aucun réseau ni authentification fournis. Le protocole est structuré clone, les résultats géométriques peuvent dépasser la limite de requête ; les sprites contiennent un `Uint8Array`, pas un tableau JSON. Les schemas SDK décrivent l'enveloppe et le snapshot, la validation des arguments est effectuée à l'exécution.

| Commande | args | Résultat |
|---|---|---|
| capabilities | {} | versions, capacités et limites |
| registerMaterial | record | révision immuable, répétition identique acceptée |
| material | ref | description détachée |
| snapshot / restore | {} / snapshot | registre visuel V1 portable |
| validateMaterial | record | ok/errors |
| validateDesign | design | ok/errors |
| validateBodyProfile | profile | ok/errors |
| compile | design | maillage, repères, hash, volumes analytiques |
| applyForm | design, operation | transformation candidate |
| runForm | design, operations | journal FORM |
| replayForm | journal | vérification du journal |
| pose | profile, designs, pose, world? | matrices et repères |
| compose | profile, designs, pose, equipment?, world? | scène complète |
| renderShape | design, view | RGBA8 et métadonnées |
| renderAppearance | profile, designs, pose, view, equipment? | RGBA8 et métadonnées, cache quantifié |
| prepareFabrication | request | proposition FABRICA historique V1, **pas** transaction HYDROS 1.0 |
| cacheStats / clearCache | {} | statistiques, libération des entrées |

Les arguments inconnus sont refusés ; 256 Kio par enveloppe, 240 Kio par snapshot, 512 révisions matérielles au maximum (la limite de taille peut s'appliquer avant). Le snapshot ne conserve que le registre visuel ; les profils et designs restent sous la responsabilité de l'hôte. Le cache ne fait pas partie du snapshot. L'entrée préparée unique (dernière apparence) est invalidée après changement de registre ou clearCache. Le cache de sprites LRU garde son budget en octets, sans inclure les allocations temporaires, la géométrie préparée ou les copies de l'hôte. Aucun débit physique, commande ZETA ou mutation de gameplay dans cette session. Un statut transmis par l'hôte n'est pas une preuve de possession.

## Adaptateurs

Le workspace W10 conserve W4–W9. W5 est la passerelle native HYDROS 1.0 (grammes entiers, découpe idéale, aucun perçage natif). W6/W7 sont les adaptateurs historiques HUM-001, sans GLB d'être vivant ; W8 porte la politique expérimentale externe et W9 la sauvegarde de civilisation. Ils restent externes à MORPHOS. Le client FABRICA ancien n'est pas un adaptateur automatique du nouveau SDK HYDROS. Dans la distribution autonome, les adaptateurs historiques 0.6.0 restent présents pour compatibilité mais leurs hôtes externes ne sont pas embarqués. Le port universel ne décide pas qui porte quoi, ni si une fabrication est autorisée.

## Recette et limites

102 tests MORPHOS (90 historiques, 12 SDK) ; tests Node Worker réellement exécutés. 64 designs comparés exactement, 8 poses et compositions comparées, journaux FORM et buffers RGBA identiques. Le laboratoire navigateur est fourni, pas de validation interactive/mobile annoncée. Le benchmark mesure des appels séquentiels répétés sur quatre vues, non des FPS ou 500 personnages différents. Les cibles GPU, silhouettes débordantes historiques, vêtements déformables et profils animaux d'ARKHÉ restent ouvertes. Pas de certification Lean ou de calibration physique. Les protocoles V1 et sauvegardes visuelles sont stabilisés dans le périmètre documenté ; les schémas R2 de provenance proposés ne constituent pas une API universelle de fabrication générale.
