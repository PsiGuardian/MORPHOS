# Pipeline de sprites générés à la demande

## Cible
Le monde d'ARKHÉ reste spatialement 3D. Le corps et les inventions sont assemblés dans une scène auxiliaire hors écran ; le résultat visible dans la vallée est un sprite, non un GLB par individu. Pas d'export GLB requis pour chaque invention. Les primitives sont des supports internes, non un retour au réalisme GLB.

## Projection V1
1. Lire un instantané immuable du corps, des équipements et de la pose.
2. Compiler les formes/materials manquants et composer l'ensemble dans un repère commun.
3. Choisir la vue relative caméra/orientation : 8 azimuts et 3 inclinaisons comme point de départ, conventions vérifiées avec l'atlas existant ; gérer les extrêmes de caméra explicitement.
4. Rendre avec une caméra orthographique auxiliaire, fond alpha réel, éclairage stylistique stable, profondeur commune et cadre suffisamment large pour l'objet. Ne pas rogner lance, cape ou charge.
5. Enregistrer image/texture, pivot (coordonnées normalisées et offset métrique), dimensions, phase, boîte englobante et version. L'ancrage au sol doit rester stable à travers les poses et cadres variables.
6. Afficher dans le monde, avec billboard orienté caméra, test alpha, profondeur, occlusion terrain, ombre de contact distincte et proxy de sélection indépendant. Ne pas projeter une ombre carrée opaque. Une future carte de profondeur peut améliorer les intersections, sans être une exigence GENESIS.

Utiliser un adaptateur Canvas/Three.js avec render target transparent selon possibilités du navigateur. Les shaders et textures sont locaux. Préférer un seul contexte WebGL et un budget de rendu auxiliaire ; rétablir viewport, cible, clear color et état du renderer après la passe. OffscreenCanvas/Worker graphique seulement après test de compatibilité ; le noyau pur est utilisable en Worker sans GL. Ne pas obliger un transfert GPU→CPU par frame ; conserver une texture GPU quand possible, réserver l'encodage WebP/PNG aux exports ou au cache disque contrôlé.

## Cache
Clé = version compilateur + version style + hash corps et équipement (révisions de matière/forme comprises) + pose et phase quantifiées + direction + inclinaison + résolution + éclairage. Exclure identifiant d'agent sauf variation visuelle réelle ; un objet identique doit partager les ressources. Aucun atlas de toutes les combinaisons. Les éléments statiques peuvent être mutualisés ; si une couche se compose mal en 2D, générer la pose composée plutôt que d'empiler des PNG incohérents.

Cache LRU par octets et références actives ; file d'attente bornée, annuler les requêtes obsolètes, prioriser l'agent sélectionné et les sprites visibles, dédupliquer les tâches, libérer textures/géométries, invalidation ciblée lors d'un changement d'équipement. Une tâche tardive ne remplace jamais l'apparence d'une révision plus récente. En attendant le rendu, conserver la dernière représentation compatible ou un sprite de secours explicite ; afficher le changement dès disponibilité. En cas de perte de contexte, régénérer depuis les descriptions. La persistance IndexedDB est facultative et dérivée, jamais une sauvegarde autoritaire.

## Budgets initiaux proposés (non mesurés)
- Résolutions 128 / 256 px, 512 px facultatif au zoom ; 8 directions, 3 inclinaisons, 4–12 phases par action selon besoin. Génération paresseuse, pas le produit cartésien complet.
- 32 Mio GPU cible pour cache mobile faible, 64 Mio moyen ; mesurer le budget réel. 256² RGBA8 sans mipmaps ≈ 256 Kio par image, 128 images ≈ 32 Mio ; un WebP compressé en fichier n'implique pas la même taille en VRAM.
- Budget auxiliaire cible 2 ms par frame sur appareil de référence ; temps réel à mesurer, réduire cadence/résolution sous charge. Ne pas suspendre la simulation à un rendu asynchrone.
- Benchmarks 12, 100, 500 agents, avec diversité de vêtements et modifications simultanées. Comparer à 0.0.6 à configuration identique ; relever p50/p95 du temps de frame, mémoire, latence première apparition et taux de cache. Aucun gain FPS présumé.
