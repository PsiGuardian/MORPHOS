# Matières : propriétés ouvertes et représentation cohérente

## Deux registres, aucune confusion
HYDROS possède les propriétés physiques et la disponibilité ; la projection graphique utilise un registre visuel indépendant lié aux révisions des matières. Couleur, opacité, indice optique, microrelief, motif et brillance sont des propriétés visuelles, jamais déduites uniquement de la densité ou de la dureté. Une matière inconnue physiquement peut être représentée en laboratoire mais ne peut pas être déclarée fabriquée.

## Vocabulaire visuel générique
- `uniform`: teinte, variation de luminosité, microrelief.
- `granular`: taille des grains, distribution de teintes, compacité visuelle.
- `fibrous`: direction, épaisseur, densité apparente des fibres.
- `layered`: orientation, épaisseur, alternance de couches.
- `cellular`: taille des cavités et contraste.
- `unknown`: proxy neutre marqué, stable et non trompeur.
Les motifs sont générés avec des graines visuelles isolées et des coordonnées locales (pas de motif qui glisse avec la caméra). Une structure composite reçoit les composants et leurs proportions/arrangements ; un mélange d'apparences n'est qu'une approximation déclarée, pas une loi optique de mélange. Extensibilité par schémas de propriétés et générateurs enregistrés ; l'ajout d'un matériau ne nécessite pas de nouveau générateur s'il utilise des structures déjà disponibles.

## Physique de fabrication à prévoir
Pour chaque transaction autorisée, vérifier les intrants identifiés, leur quantité, les outils/capacités, l'énergie, les conditions et les sorties. Le bilan par matière pour un domaine fermé comprend stocks, objets, déchets et flux externes enregistrés. Pour une transformation chimique future, conservation par constituants conservés plutôt que par nom de matériau ; aucun modèle chimique dans V1. Quantités physiques et approximation du volume sont explicitement distinguées. Les mesures d'objets composés doivent être effectuées par le moteur physique, pas par le shader.

Les propriétés suivantes peuvent être absentes : densité, rigidité, conductivité, chaleur spécifique, friction, rupture, porosité, perméabilité, élasticité, limites thermiques. Un modèle exige ses paramètres d'entrée ; s'ils manquent, renvoyer `unsupported` / `insufficient-data`, ne pas les inventer. Les paramètres HYDROS actuels sont illustratifs et non des données calibrées.

## Exemple sans recette
Une population peut proposer un assemblage de roche, fibres et matériau granulaire. Le générateur peut représenter un contenant, une plaque attachée ou un dépôt sur le corps selon le graphe reçu. Un sac de grains n'est pas une plaque rigide ; sans contenant, liaison ou modèle de cohésion validé, une masse de sable portée comme vêtement reste une proposition non confirmée. L'agent ne reçoit pas un savoir de fabrication juste parce que le rendu est réussi.
