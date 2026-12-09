# MORPHOS — Instructions impératives aux développeurs et agents IA

Référentiel R1 · Projet à créer · Cible initiale MORPHOS 0.1.0 — GENESIS

## Mission
Développer un framework indépendant de représentation et de morphogenèse procédurale. Transformer une description de matière, de forme, d'assemblage et de pose en représentation observable, notamment en sprites animés cohérents avec ARKHÉ. La civilisation doit pouvoir concevoir et utiliser des objets que le développeur n'a jamais dessinés ni nommés. La fermeture du langage de primitives de la première version est une limite explicite, non une liste fermée d'objets.

## Invariants
- ZETA possède l'identité, les décisions, la mémoire et l'évolution des agents ; HYDROS possède les matières, les stocks et les évaluations physiques ; MORPHOS représente les artefacts et les corps ; ARKHÉ possède les commandes du joueur, l'expérience de jeu et la projection spatiale. Un orchestrateur transactionnel coordonne les mutations ; aucune double autorité.
- MORPHOS ne décide pas de l'invention, de son utilité, de son nom, de sa diffusion ou de sa fabrication effective. Il ne crée ni matière ni énergie. Une forme candidate peut être géométriquement valide et physiquement irréalisable.
- Aucun catalogue obligatoire de tuniques, outils, armes, métiers, époques ou recettes. Aucune condition spéciale `if material === 'wood'` ou `if object === 'shirt'` dans le noyau de représentation. Des presets de démonstration sont autorisés hors noyau, jamais comme passage obligatoire.
- Toute matière inconnue mais décrite par des propriétés visuelles valides doit pouvoir être affichée sans nouveau code ou asset. Ne pas inventer les propriétés physiques absentes. Une apparence ne constitue pas un certificat physique.
- Préserver les anciens personnages expressifs d'ARKHÉ. Aucun retour imposé au GLB réaliste. R6.4 : les humains proches utilisent les géométries procédurales MORPHOS, les LOD humains d’ARKHÉ restent exclusivement tridimensionnels (aucun sprite humain distant) ; animaux GLB autorisés. Arche, terrain et caméra restent 3D.
- Les vêtements et objets doivent suivre les mêmes articulations, repères, échelle et profondeur que le corps ; les accessoires ne sont pas un personnage complet pré-dessiné. Aucune multiplication combinatoire d'atlas préfabriqués.
- Le rendu est en lecture seule vis-à-vis de l'état scientifique et du gameplay. Le cache, les FPS, le niveau de détail, la caméra et les échecs graphiques ne changent aucune trajectoire logique. Toute génération aléatoire visuelle utilise une graine isolée.
- Séparer simulation, représentation, adaptateurs et laboratoire ; dépendances orientées vers les contrats et non vers des internes privés. Node >=20, ES modules, navigateur ; Three.js uniquement dans l'adaptateur graphique si nécessaire, version épinglée. Aucun serveur requis pour le noyau. Pas d'appel obligatoire à un service IA externe pendant le jeu.
- Ne pas modifier ZETA, HYDROS ou ARKHÉ sans lot d'intégration explicitement identifié, tests et migration. Ne pas bloquer le gameplay en attendant la fabrication générale ou une perfection graphique.
- Toute version : consulter les fichiers de docs, préserver les tests, documenter les décisions, versionner contrats et sauvegardes, distinguer testé / non testé / hypothétique, fournir fichiers finaux et archive vérifiée. Aucune fausse certification, notamment Lean ou physique.

## Ordre de lecture
README.md puis docs/00_INDEX.md. Respecter les décisions explicites les plus récentes du responsable (R6.4 morphogenèse). Toute contradiction avec une ancienne exigence de photoréalisme ou d'atlas d'objets exhaustif doit être résolue en faveur de cette orientation.

## GENESIS — décisions implémentées
Lire docs/GENESIS.md et docs/ACCEPTANCE.md. Les fichiers R1 originaux sont dans docs/R1 et restent intacts. Conserver la séparation des autorités ; la fixture corporelle n'est pas RIG-001. Ne pas annoncer une validation Chromium, mobile, Lean ou un couplage réel. Les repères rigides, les limites géométriques et le cache CPU abstrait ne valent pas solveur physique ni cache GPU.

## CORPUS — décisions implémentées
Lire docs/CORPUS.md. Cinématique déclarative, aucun squelette universel imposé. Préserver les descriptions V1, repères rigides, poses externes, profils immuables, instances distinctes et diagnostics sans IK ni tissu. Les fixtures bipède/quadrupède ne sont pas RIG-001. Ne pas revendiquer le rendu artistique historique ni l'intégration ARKHÉ avant récupération des sources. IMAGO devra réduire le coût de composition, traiter profondeur, cache, sprites et budget mobile ; aucune influence sur le gameplay.

## IMAGO — décisions implémentées
Lire docs/IMAGO.md. Projection orthographique CPU RGBA8, profondeur interpolée opaque et tri des fragments translucides par pixel ; style facetté de laboratoire, non style historique ARKHÉ. Cache exact, pose/vue quantifiées uniquement pour le rendu, pivot et échelle métrique explicites. Le cache et la file de demandes n'influencent ni ZETA ni HYDROS. Aucun atlas combinatoire, aucun asset externe, aucune création de matière. Conserver les tests historiques, les échecs de navigateur et les limites de budget ; une tâche obsolète ne doit pas être publiée. Pas de Worker graphique, de garantie FPS, de validation mobile, ni de couplage réel. FORM doit préserver l'indépendance entre géométrie candidate, inventaire et autorité physique ; les opérations de forme ne constituent pas des fabrications confirmées.

## FORM — décisions implémentées
Lire docs/FORM.md. Dix opérations bornées, révisions candidates, compilateur GENESIS V1 intact, plan fonctionnel et rejeu canonique. Préserver les matières effectives et les repères ; refuser topologies/socket remapping non pris en charge. Sommes analytiques par pièce et par matière distinctes du volume occupé et de la masse ; tubes inconnus ; aucune validation physique. `braid` est une torsade, `plait` une tresse à trois brins ; longueurs locales polygonales, collisions inter-brins non certifiées. Les exemples ne sont pas des recettes. FABRICA ne peut confirmer que sur décision du domaine physique et de l'inventaire autoritaire, avec tests d'idempotence, de conservation et de rejet. Les 71 tests et les résultats négatifs navigateur sont conservés. Aucun autre framework modifié.

## FABRICA — décisions implémentées
Lire docs/FABRICA.md et adapters/hydros/README.md. Le client ne possède aucun stock. Le domaine de laboratoire est isolé et ne produit pas de confirmation physique. Préserver masses entières par référence physique, réserve exclusive, budget, déchets, atomicité locale, idempotence et récupération par status. Port production authentifié et transactions durables à développer ; aucune commande HYDROS existante inventée. Ne pas utiliser des coûts synthétiques comme modèles physiques. FORM compiler 0.4.0 et caches stables ; paquet 0.5.0.

## FABRICA 0.5.1 — raccordement HYDROS
Lire docs/HYDROS-COUPLING.md. Le lot externe utilise l'extension HYDROS 0.6.4+fabrica.1, sans modifier les solveurs historiques. Ne pas ajouter de stock au noyau MORPHOS ni transformer la projection candidate en droit de fabrication. Le vérificateur de confiance recompile et rejoue le plan ; le domaine HYDROS calcule et comptabilise. Préserver le statut candidat en laboratoire, les bilans et la persistance mono-écrivain ; ne pas assimiler les labels de calibration à une mesure réelle. Aucun autre framework modifié hors de ce lot explicite HYDROS. EMERGENCE devra exploiter les reçus et refus effectifs via un orchestrateur, pas inventer une validation physique.

## EMERGENCE 0.6.0
Lire docs/EMERGENCE.md. La politique externe appartient au domaine décisionnel ZETA, pas au noyau MORPHOS ; aucun flux du rendu vers les décisions. Déclenchement sur action experiment effectivement observée chez les survivants. Ne pas assimiler l'acceptation du modèle de laboratoire à une invention fonctionnelle. Les transmissions de paramètres sont une hypothèse de couplage déclenchée par un échange abstrait CONFLUENCE, pas un encodage linguistique prouvé. Préserver les témoins, les échecs, les budgets égaux, les résultats négatifs et la reprise avec le même ID. Pas de persistance atomique inter-domaines démontrée ni de modification d'ARKHÉ.

## INTEGRATION 1.0.0
Lire docs/INTEGRATION.md et docs/R2. Ne pas modifier le compilateur 0.4.0 sans migration des journaux. Le SDK est une autorité de représentation seulement. Le snapshot est le registre visuel, pas la civilisation. Les adaptateurs W10 restent externes. Aucun GLB humain, aucune décision logique par le rendu. Documenter les limites et ne pas annoncer une validation navigateur/mobile ou physique non exécutée.


## W15-C.1-B — CIRCULATIO (candidat partiel)
ZETA 1.16.0, HYDROS 1.0.11, MORPHOS 1.1.5, COUPLING 0.2.27, ARKHÉ 0.0.36. Profil `circulatio-v1` : quatre régions corporelles, transport passif conservatif, déficit local et signal physiologique. Pas de pompe, de dissipation SI, de réparation, de maîtrise apprise ni de longévité indéfinie démontrée. 980 tests distincts réussis par suites, six nouveaux. Pilotes libres 120 ticks : déficits avec réserve >=40 observés, déclin démographique persistant. Nouvelle partie pour le nouveau profil. Les 226 obligations historiques restent applicables. Voir `docs/architecture/W15-C.1-B-CIRCULATIO.md`, `Coupling/contracts/circulatio-v1.md`, `docs/reports/W15-C.1-B/VALIDATION.md`. Prochain lot RHYTHMOS.



## W15-C.1-C — RHYTHMOS (candidat partiel)
ZETA 1.17.0, HYDROS 1.0.13, MORPHOS 1.1.7, COUPLING 0.2.29, ARKHÉ 0.0.38. Profil `circulatio-v3` : oscillateurs attachés aux régions ANATOMIA, coût local conservatif VITALIS, résistance dynamique et gradient actif normalisé. 994 tests distincts réussis, sept nouveaux ; trois pilotes libres avec déficits/désynchronisations et déclin démographique. Pas de circuit fermé, de raccordement direct Ψ, de régénération ou de longévité démontrée. Nouvelle partie, v2 non migré. Les 226 obligations historiques et dix critères VITA demeurent applicables. Voir `docs/architecture/W15-C.1-C-RHYTHMOS.md`, `Coupling/contracts/circulatio-v3.md`, `docs/reports/W15-C.1-C/VALIDATION.md`.

## Direction du 2 décembre 2026 — IDENTITAS
Priorité #2 ; conserver ANATOMIA et AETAS #1. Voir ROADMAP.md, Cycle II. Les données natives ZETA/HYDROS transitent via COUPLING ; aucune hérédité ou acquisition inventée. Variations visuelles explicitement non biologiques. Aucun sprite humain dans ARKHÉ, même à distance ; les APIs génériques restent disponibles pour d'autres clients. Contrats renderer-neutral. Publication progressive directement sur main, sans nouvelle branche ni force push. Les anciennes indications de branche/PR sont supplantées par cette décision du responsable.

## FUNDAMENTA — protocole permanent de recherche

Les cinq maîtres mots sont **ANGLE — ÉNERGIE — SYMÉTRIE — PERTE — TEMPS**.
Au début de chaque conversation, reprise de chantier ou tentative, relire ces
fondements et les travaux précédents. Classer chaque concept, observation,
grandeur, hypothèse, équation, algorithme, action, résultat et décision sous un
ou plusieurs maîtres mots, en justifiant les liens pertinents. Appliquer la
classification aussi aux expériences infructueuses et aux optimisations.
- ANGLE : géométrie, direction, orientation, relations et configurations.
- ÉNERGIE : ressources, travail, transformations et budgets explicitement définis.
- SYMÉTRIE : invariants, équivalences, asymétries, ruptures et contraintes.
- PERTE : dissipation, transfert hors du périmètre, information perdue, erreurs et coûts.
- TEMPS : ordre causal, durée, évolution, fréquences et échéances.

Cette grille est méthodologique, non une réduction démontrée de toutes les lois.
Ne pas forcer une classification, confondre analogie et grandeur physique, ni
assimiler coût informatique et dissipation physique. Signaler les inconnues.
Pour chaque expérience, consigner dans le registre existant : identifiant stable,
objectif, maîtres mots et justification, hypothèse, état initial et contraintes,
action, prédiction, observation (ou absence de mesure), écart, explication
démontrée ou hypothétique, connaissance acquise, décision et suite. Conserver les
résultats négatifs, distinguer preuves, mesures et hypothèses, rechercher et
réutiliser les mécanismes existants. Respecter l'autorité native du framework ;
aucune nouvelle dépendance ou double autorité ne découle de FUNDAMENTA.

Application MORPHOS : classer géométrie, topologie, anatomie, invariances, approximations de représentation et croissance. Les coûts physiques et leur validation restent sous l'autorité HYDROS ; une symétrie visuelle n'est pas une loi physique.


## GENERALIZATIO III · DYNAMICA
Lire `docs/GENERALIZATIO-III-DYNAMICA.md` avant toute modification des nouvelles capacités. Préserver les refus, les budgets, la séparation entre observations géométriques, réponse mécanique candidate et autorité native. Ne pas annoncer l'admission dynamique intégrale, ni modifier les vendors sans lot qualifié.

## GRAMMATICA
Les règles de forme produisent des designs candidats GENESIS, sans créer de matière ni de solveur de maillage concurrent. Les grammaires régionales et historiques appartiennent au client Origins. Les limites de domaine, de filiation et de budget sont documentées dans docs/GRAMMATICA-v1.md.
