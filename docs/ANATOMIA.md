# ANATOMIA 1.1.6

API `anatomicalCirculation(species, {appearance, scale, pose})` : descripteur géométrique des régions dérivées des pièces humanoïdes ou des repères des modèles animaux compilés. `aggregateAnatomicalStocks(graph, stocks, groups)` : partition exhaustive exacte, sans mutation. Aucune physique ni réserve indépendante. Les rayons et poids sont des conventions de conception, les enveloppes GLB ne sont pas des organes. Les poses restent les poses natives échantillonnées, pas une mesure d’un organisme ni un maillage vasculaire.

Régénérer les repères hors ligne avec `python tools/extract-animal-anatomy.py /chemin/vers/models src/anatomy/animal-anatomy-data.js`. Les quatre GLB historiques restent hors dépendances runtime. Les APIs CORPUS, MORPHOGENESIS, IMAGO et CIRCULATIO v1 sont conservées.
