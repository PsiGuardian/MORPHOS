# Corps, vêtements et objets portés

## Base artistique
Réutiliser le style et les sources procédurales historiques d'ARKHÉ (`tools/create-human.py`, `web/js/scene/humanoid.js`). Ne pas reprendre les masters réalistes W2 comme prérequis. Les planches générées de personnages et accessoires constituent des références facultatives, pas un catalogue limitant les inventions.

Conserver le squelette RIG-001 (16 articulations) pour le premier adaptateur. Inspecter les noms exacts et matrices du modèle avant de définir le mapping ; ne pas renommer les articulations existantes. Définir une base corporelle simple, un vêtement de pudeur graphique minimal indépendant des possessions logiques, et des variants de morphologie, cheveux, teinte et expression. Le vêtement minimal n'est pas une invention de ZETA.

## Points d'attache proposés
`head`, `neck`, `chest`, `back`, `pelvis`, `shoulder.L/R`, `forearm.L/R`, `hand.L/R`, `thigh.L/R`, `shin.L/R`, `foot.L/R`. Chaque point possède une transformée par rapport à une articulation, une échelle en mètres et un repère. Les IDs sont des conventions d'adaptateur, non les noms exacts du rig existant. Les artefacts peuvent exposer leurs propres sockets (prise, liaison, support). Aucun type d'objet prédéfini n'est requis.

Pour placer un objet : T_objet = T_corps × T_articulation × T_socketCorps × T_offset × inverse(T_socketObjet). Vérifier que les repères sont compatibles et les transformations rigides ; une prise à deux mains nécessite une contrainte supplémentaire, pas deux transformations indépendantes contradictoires. Gérer les deux mains, le dos, l'épaule, les objets déposés, les transferts de main et la disparition des objets non possédés. Pour les vêtements, permettre plusieurs sous-pièces reliées aux articulations ; les déformations complexes nécessitent un système de pondérations ultérieur. Ne pas simuler de tissu par un simple pivot tout en le déclarant physique.

## Animations
La source de pose doit être unique pour corps et équipements. La représentation ne change ni l'état `action`, ni les coordonnées, ni l'orientation logique. Utiliser phase déterminée par temps simulé, y compris pause et restauration. Couvrir les états réels du moteur, y compris marche, attaque, poule, démarche main-pied, imitation, rire, observation, inquiétude, conversation, pêche, cueillette, récolte/transport du bois, construction, repos, fuite et neutralisation. Définir un fallback sprite explicite avec avertissement pour les poses non supportées pendant le développement ; ne pas substituer silencieusement une action du gameplay.

## Occlusion et cohérence
Composer toutes les pièces dans la même scène auxiliaire avec profondeur réelle. Les objets derrière un bras, les sangles et les couches ne doivent pas apparaître systématiquement devant le corps. Aligner contact au sol, proportions, lumière, silhouettes et échelle des accessoires sur l'ensemble des vues. Une main qui porte un objet doit rester fermée sur son point de prise lors du mouvement. Détecter les intersections critiques, sans prétendre résoudre toutes les collisions de vêtements en V1.

## Généralisation
Après validation humaine, ajouter des profils de corps mammouth (troupeau, marche, pâture, alerte, fuite), Gardien (manteau, masque, gestes psychiques fictifs), oiseaux et poissons. Chaque profil déclare squelette, points d'attache, sources de poses et règles de projection. MORPHOS n'impose pas de squelette humanoïde à un animal. Les Gardiens ne causent aucun dégât direct.
