# MORPHOS 0.5.1 / HYDROS 0.6.4+fabrica.1

Le contrat FABRICA V1 et le compilateur FORM 0.4.0 sont conservés. Le nouveau fichier `adapters/hydros/geometry-port.js` prépare une fonction synchrone de validation injectée par l'orchestrateur dans HYDROS, sans dépendance de paquet ni import croisé dans les noyaux. Il copie le registre visuel pour figer ses révisions, vérifie le plan complet via `prepareFabrication`, refuse les opérations non supportées, compile avant/après, calcule les volumes géométriques et fournit la référence physique et les dimensions à HYDROS. HYDROS utilise son propre registre, sa densité, son modèle de procédé et son inventaire. Les stocks du laboratoire historique MORPHOS ne sont pas utilisés par ce domaine.

Le domaine physique raccordé est fermé, un propriétaire et un stock initial explicite. Une transaction = un objet source, une découpe ou un perçage polygonal de bloc homogène sans échelle. Les sorties peuvent être réutilisées si elles contiennent un bloc encore admissible. Aucun composite ou assemblage multi-stock, ni confirmation de pliage/tressage. Les propriétés physiques ne proviennent jamais de l'apparence. Un manque de données de procédé provoque un refus. Le mode `laboratory` reste candidat, même après commit ; `production` requiert une densité déclarée mesurée et une calibration déclarée, et la confirmation obtenue n'est qu'une autorisation dans le modèle de simulation. Ces déclarations doivent être vérifiées et contrôlées par l'hôte de confiance, non par l'utilisateur non authentifié.

Le code suivant illustre le raccordement externe ; les imports sont relatifs aux deux répertoires livrés côte à côte dans l'archive de couplage. `physicalRegistry`, `initial`, `visualRegistry` et `request` sont fournis par l'hôte et ne sont pas des valeurs implicites :

```js
import {HydrosFabrication} from '../HYDROS-Physics-Framework-0.6.4-FABRICA/index.js';
import {FabricationClient} from '../MORPHOS-0.5.1/src/index.js';
import {createFabricationGeometryPort} from '../MORPHOS-0.5.1/adapters/hydros/geometry-port.js';
const validateGeometry = createFabricationGeometryPort(visualRegistry);
const hydros = new HydrosFabrication(physicalRegistry, initial, {
  scope: 'laboratory', validateGeometry
});
const client = new FabricationClient(visualRegistry, {
  scope: 'laboratory', port: message => hydros.handle(message)
});
const reservation = await client.reserve(request);
if (reservation.status === 'reserved') {
  const evaluation = await client.evaluate(request.operationId);
  if (evaluation.status === 'evaluated') await client.commit(request.operationId);
}
const result = await client.resolve(request);
```

Un adaptateur de persistance locale Node est fourni dans HYDROS, à employer à la place du domaine en mémoire lorsque la durabilité est nécessaire. Le port ne change pas. L'hôte garde les révisions visuelles disponibles pour la restauration. La seule source de vérité est le domaine physique. Un échec du rendu n'a aucun effet sur le reçu ; une réponse de commit perdue se résout par status avec le même ID.

## Tests et limitations

90/90 tests MORPHOS, 152/152 HYDROS et 19/19 tests croisés exécutés. Les tests incluent 64 découpes, 24 perçages décentrés, indépendance du calcul de volume, bilans entiers, erreurs de budget, verrouillage, replay, défaut de persistance, reprise après fermeture et vérification de la branche production avec déclarations de test fictives. Le benchmark de 184 transactions a été restauré à l'identique ; les paramètres sont synthétiques. Le domaine ne fournit pas de loi empirique générale de travail mécanique ni de certificat de faisabilité réelle. Le raccordement n'est pas encore intégré à ZETA ou ARKHÉ. Pas de données réelles de calibration, de validation interactive navigateur/mobile, de test de coupure électrique ou de Lean. Voir les sources et journaux du banc externe et `docs/FABRICATION.md` de HYDROS.
