# Addendum 0.5.1

Le lot de couplage HYDROS 0.6.4+fabrica.1 est livré. Les résultats et limites historiques 0.5.0 ci-dessous sont conservés comme historique. Voir [HYDROS-COUPLING.md](HYDROS-COUPLING.md) pour le raccordement, sa portée et ses nouvelles limites.

# FABRICA 0.5.0 — fabrication transactionnelle

## Périmètre et autorité

MORPHOS décrit une proposition géométrique et dialogue avec un domaine physique/inventaire unique. ZETA propose ; HYDROS devrait évaluer et détenir matière et énergie ; MORPHOS projette ; ARKHÉ observe. Le référentiel R1 original est préservé. Les sources HYDROS indépendantes n'ont pas été retrouvées dans le runtime ou la recherche de fichiers : R1 décrit son ancien port MATTER, et la conversation décrit MECHANICS comme solveur de treillis élastique. Aucun des deux ne constitue une API de fabrication générale vérifiée ici. Aucun appel fictif `craft` n'est ajouté. Aucun moteur externe modifié.

`src/fabrica/client.js` est le noyau livré. Il ne contient pas de stock ni de modèle physique. Sans port, réponse `unsupported`. Si une matière visuelle n'a pas de référence physique, `insufficient-data` avant réservation. Les dix opérations FORM restent utilisables pour préparer un candidat. Le port externe est indépendant du langage et du jeu, décrit dans `adapters/hydros/README.md`. **Aucun adaptateur HYDROS opérationnel n'est livré**. Le domaine expérimental dans `examples/fabrica/authority.js` ne représente pas HYDROS et ne confirme jamais un design. Un reçu production n'est acceptable que depuis un port d'autorité de confiance fourni par l'hôte ; ce prototype ne fournit ni signature, ni authentification, ni serveur multi-utilisateur.

## Transactions

Une proposition est liée à `operationId`, `ownerId`, `sourceId`, `sourceRevision`, budget énergétique, journal FORM complet et correspondances des révisions visuelles/physiques. Le domaine de laboratoire recompile et compare tout le plan canonique ; une empreinte FNV seule ne suffit pas. Le stock initial est déclaré par la fixture, sans création d'inventaire par le rendu. Chaque opération porte sur **un objet source entier**, dont la description initiale canonique doit correspondre. Plusieurs matériaux peuvent appartenir à cet objet. Il n'y a pas de combinaison de plusieurs objets indépendants ni de prélèvement partiel dans cette version. Réservations exclusives par objet, et retenue du budget énergétique maximum jusqu'au commit ou à l'annulation. Le domaine vérifie l'identifiant de propriétaire mais ne fournit pas d'authentification ; commandes locales synchrones à processus unique.

Machine d'états : absent → reserved → evaluated → committed. Rejet, unsupported, insufficient-data et cancelled sont terminaux ; les échecs de validation de message sont des exceptions avant mutation. Une opération non évaluée ne peut pas être débitée. Les états terminaux ne sont pas réouverts. Un même ID avec même proposition renvoie le résultat connu, différent déclenche un conflit. Une erreur de transport est propagée ; le client ne réessaie pas automatiquement. `status` et `resolve` récupèrent le résultat. `resolve` recalcule et compare la proposition intégrale avant d'utiliser un reçu, contrôle la couverture par matériau, les masses, le coût et le budget, puis peut projeter le statut confirmé seulement dans le scope production. Le port production, absent de cette livraison, doit lui-même garantir la légitimité de cette décision. Un objet confirmé graphiquement ne vaut pas stock ni certificat. Les opérations du domaine laboratoire ont une atomicité en mémoire par copie, assertion et remplacement unique de l'état. Aucune durabilité transactionnelle sur disque, réseau ou coordination multi-processus n'est revendiquée.

## Bilan et limites physiques

Masses en mg entiers, énergie en mJ entiers, valeurs par ligne JS sûres (0..2^53−1) ; sommes exactes BigInt pour l'invariant global. Pour chaque référence physique (ID et révision) : inputMg = outputMg + wasteMg. Sur le domaine fermé, masse initiale = masses des objets encore présents + déchets cumulés. Énergie initiale = budget restant + dépenses validées, réservations non débitées. Les déchets sont conservés dans le journal d'inventaire mais ne sont pas encore réutilisables. Pas de création à la disparition d'un sprite ou à la lecture du rapport.

Le modèle de référence **synthétique** ne supporte que `cut` et `drill` dont les volumes analytiques sont connus, avec une densité fournie dans la fixture. La masse de chaque matériau est obtenue par arrondi au mg de la somme des volumes analytiques de pièces fois sa densité. La différence entière est le déchet ; aucune densité universelle n'est inférée de la texture. Les recouvrements, la compressibilité, la structure interne et la faisabilité des découpes ne sont pas calculés. Le coût de 1500 mJ par opération est un paramètre arbitraire de test et non le travail réel de coupe ; la matière de référence a une densité fictive de 1000 kg/m³. Les deux valeurs sont réglables dans l'initialisation de la fixture. Les autres transformations restent candidates et renvoient `unsupported` dans le laboratoire ; un modèle non évalué ou données absentes ne doit jamais être promu. Assemblage de plusieurs stocks, séparation en plusieurs objets réutilisables, recyclage, fusion, composites avec conservation par constituants, coût d'outil, collisions, conditions thermiques et chimie : futurs lots. Le décompte mg ne prouve pas une conservation physique générale.

## Sauvegarde

Le laboratoire exporte initialisation, journal de mutations et état. La restauration rejoue chaque commande, compare l'état canonique complet et vérifie les bilans ; altération détectée si état et historique divergent. Les archives entièrement réécrites ne sont pas authentifiées. Limites : 128 objets initiaux, 128 IDs d'opération et 384 mutations, requête/réponse individuelle <=256 Kio (limites JSON existantes). Les snapshots agrégés peuvent dépasser cette limite ; ils sont destinés à un hôte de confiance et n'ont pas d'import public réseau. Pas d'éviction des IDs. Une nouvelle session de laboratoire est explicitement réinitialisée. Les versions du compilateur et des schémas FORM restent 0.4.0/V1 pour maintenir les journaux et clés de cache, tandis que le paquet et `FABRICA_VERSION` passent à 0.5.0. Les révisions physiques doivent rester immuables pour le rejeu.

## Exécution

```js
import { FabricationClient } from './src/index.js';
import { LaboratoryAuthority } from './examples/fabrica/authority.js';
import { fabricationFixture } from './examples/fabrica/fixtures.js';
const f = fabricationFixture();
const domain = new LaboratoryAuthority(f.registry, f.initial);
const fab = new FabricationClient(f.registry, { scope:'laboratory', port:r=>domain.handle(r) });
const request = f.request();
await fab.reserve(request);
await fab.evaluate(request.operationId);
await fab.commit(request.operationId);
const {receipt,design} = await fab.resolve(request);
// receipt.status === 'committed', design.status === 'candidate' (laboratoire)
```

La boîte de 1 × 0,1 × 0,5 m de référence représente 50 kg fictifs ; un trait de coupe de 0,02 m retire 1 kg, conserve 49 kg et débite 1,5 J synthétique. Le laboratoire HTML permet de modifier la proposition, afficher avant/après, réserver, évaluer, commettre dans la fixture, annuler, consulter, restaurer. `npm run lab`, `/examples/fabrica/index.html`. Schémas structurels : `fabrication-request-v1.schema.json`, `fabrication-mass-row-v1.schema.json`. Contrôles sémantiques dans le code.

## Validation

90 tests Node (71 historiques + 19 nouveaux). 64 découpes paramétrées, perçage multi-matière, fabrication successive à partir de la sortie, vérification des réservations concurrentes locales, du propriétaire, de la révision, de l'énergie, du refus des opérations non supportées, de la falsification du plan et du bilan, de la perte de réponse, du rejeu et de l'absence de mutation par rendu. 65 designs, 50 poses, 8 vues IMAGO et 8 anciens journaux FORM identiques. Clés historiques stables. Benchmarks séquentiels de 12, 64 et 100 transactions (184 au total), tous rejoués, voir `results/fabrica/benchmark.json`. Aucun débit multi-agents réel ni mesure réseau. Aucune certification Lean, validation mobile ou physique HYDROS. Validation navigateur interactive non effectuée dans ce lot ; syntaxe et serveur local contrôlés.

## Suite EMERGENCE

Propositions libres par un agent ZETA, apprentissage sur résultats effectifs, provenance et transmission, sans catalogue imposé. Préserver les échecs et l'indépendance du rendu ; le port physique reste une condition nécessaire. Le prototype de laboratoire ne doit jamais être utilisé comme substitut silencieux à HYDROS.
