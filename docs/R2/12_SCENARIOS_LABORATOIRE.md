# Laboratoire MORPHOS — expériences de référence

Chaque scénario est une fixture de test, non une recette proposée aux agents ni une observation d'évolution réelle.

## A — Matière inconnue
Créer à l'exécution `material:lab-27` violette, granulaire, avec les paramètres du contrat V1. La compiler sur une forme arbitraire sans nom. Vérifier qu'aucune modification de JS n'est nécessaire. Marquer le statut physique inconnu ; empêcher toute fabrication confirmée.

## B — Assemblage insolite
Combiner deux volumes et une plaque selon des transformations locales, définir un socket à la main droite. Tourner l'ensemble et changer sa pose. Le socket de prise reste fixe dans le repère de la main. Aucun type « outil » ou « arme » requis.

## C — Matières portées
Comparer une plaque rigide, un tissu seulement représenté, un contenant de grains et une matière composite. Décrire le graphe, non un catalogue de vêtements. Réutiliser la même base corporelle et changer uniquement le matériel et les attaches. Un assemblage non évalué reste une représentation de laboratoire ; une texture sable ne prouve pas sa cohésion.

## D — Changement d'équipement
Rendre un individu avec un objet, le remplacer pendant sa marche, retarder artificiellement la première tâche de génération. Le résultat tardif est rejeté ; même identité, pose continue, un seul objet visible correspondant à la révision courante. Vérifier la libération mémoire et le partage avec un autre individu identique.

## E — Comportements absurdes
Appliquer la pose de poule puis la démarche main-pied à une base équipée. Le corps et les objets suivent la même source d'animation. Si une contrainte n'est pas supportée, signaler une limite visuelle ; ne pas modifier la décision logique. Vérifier l'occlusion et le contact au sol en vues opposées.

## F — Évolution future
Uniquement après extension FABRICA : deux agents proposent des formes différentes à partir de matières locales, l'évaluateur accepte/rejette selon ressources et physique, un succès débite exactement les intrants, l'autre agent peut apprendre après interaction. Le rendu ne modifie aucune décision. Comparer les journaux avec et sans MORPHOS. Tester perte de savoir et persistance d'un objet après disparition de son inventeur.

## Interface de laboratoire proposée
Panneau des propriétés matière, éditeur déclaratif JSON du graphe, aperçu multi-angle, animation et attaches, inspecteur des erreurs et des mesures. Export du design JSON, du sprite transparent et de ses métadonnées. L'édition manuelle n'est qu'un outil de développement : dans ARKHÉ la source de ces données devient la simulation, non un opérateur humain obligatoire.
