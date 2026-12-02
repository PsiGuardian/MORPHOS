# Sécurité, performances et livraison

Les descriptions d'artefacts sont des données non fiables, même si elles proviennent de la simulation. Ne jamais évaluer du JavaScript, GLSL, HTML ou des expressions fournies par les agents. Aucun chargement de fichier/URL arbitraire, aucun chemin relatif non contrôlé. Pas de prototype pollution par clés magiques ; utiliser Map/objets sans prototype et schémas stricts. Pas d'accès réseau dans le noyau.

Limites initiales proposées par design : 128 nœuds, profondeur 16, 256 points par contour/chemin, 50 000 triangles compilés, dimension maximale 100 m, budget de requête JSON 256 Kio, limites de registres et files d'attente documentées. Valider avant allocation ; borner également subdivisions, produits de tailles, buffers et temps de travail. Réduire ou rejeter explicitement, jamais bloquer la simulation. Les limites sont configurables dans des bornes sûres ; documenter les arbitrages et mesurer.

## Règles de livraison
- Repartir de la dernière archive validée ; ne pas écraser les autres frameworks. Ajouter CHANGELOG, registre de décisions et versions de schémas. Pas de patch destructif.
- Une seule source de vérité pour le code, génération de dérivés à partir des entrées versionnées. Tests et documentation hors frontend de production. Maintenir les dépendances épinglées ; licences documentées (y compris les images de référence, non redistribuées dans le jeu sans droits).
- Ne pas redistribuer le contenu MakeHuman ou W2 dans le jeu : archive de production séparée. Les modèles et sprites procéduraux originaux doivent avoir une provenance traçable.
- Livrer archive de fichiers finaux, SHA256SUMS, instructions de lancement Linux, tests réellement exécutés et ceux restant à réaliser. Préserver les langues FR/EN du laboratoire et d'ARKHÉ lors du couplage.
- Sur changement de contrat, migration versionnée ou refus clair ; sauvegarder descriptions, identités et révisions, jamais imposer une sauvegarde par textures dérivées. Les anciennes versions restent récupérables.
- Certification Lean ultérieure envisageable pour propriétés exactes des graphes et bilans. Tests numériques ≠ preuve Lean ; l'admissibilité géométrique ≠ validation physique.
