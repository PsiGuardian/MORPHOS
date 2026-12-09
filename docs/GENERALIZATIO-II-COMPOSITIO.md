# GENERALIZATIO II · COMPOSITIO — contrat géométrique candidat

Les huit capacités publiques sont déclarées dans plugin.js, avec leurs dépendances sélectives. Les entrées rationnelles et Float64 sont interprétées exactement par le noyau commun. Les identifiants sources doivent être uniques; aucun rapprochement de points par distance ne crée une incidence.

- `orient3dFiltered`: intervalle Float64 extérieur; signe certain ou promotion rationnelle. Le signe exact porte sur les entrées, pas sur leur précision physique.
- `intersectExactTriangles`: dimensions -1, 0, 1, 2; triangles non dégénérés, résultats rationnels. La dimension 3 relève du noyau volumique existant.
- `composeExactSurfaceComplex`: chartes affines, union coplanaire, contraintes d'intersection, subdivision conforme aux jonctions; conservation de l'aire projetée de chaque charte; provenance multiple. Aucune fusion matérielle implicite.
- `projectExactSurfaceComplex`: budget d'erreur métrique par coordonnée, contrôle de collision de sommets et orientation; origine locale, alias courts propres au snapshot, correspondance avec clés exactes. Pas de certification exhaustive des intersections après arrondi.
- `relateExactSurfaceComplex`: recouvrements positifs sur chartes inchangées; filiation géométrique, non identité sémantique ou suivi du mouvement.
- `compileExactSurfaceAssembly`: composantes conservatrices par AABB exactes, signatures immuables, réemploi des composantes inchangées; phase large recalculée; delta et prédécesseurs selon identifiants sources.
- `integrateExactHeightDifference`: superposition de deux champs affines par morceaux monovalués; intégrale exacte de différence avec séparation déblai/remblai. Couverture égale par défaut, refus des champs discontinus ou multivalués; pas de masse ni énergie.
- `classifyExactSheetAgainstSolids`: réutilise le handle volumique FINITIO, distingue extérieur, intérieur et frontière exposée; les interfaces internes entre solides adjacents ne sont pas exposées. Aucune occupation déduite des seules feuilles.

Les budgets des API sont explicites, notamment pour le nombre de facettes et les tests de paires. Le dépassement est un refus, non une approximation cachée. Les complexes volumiques arbitraires, les transformations sémantiques et une indexation persistante de la phase large restent ouverts.

Qualification: 66 tests ciblés réussis; 1 000 déterminants comparés à BigInt; 12 paires réelles de Passa comparées à un oracle Fraction indépendant. Campagne générale 347 réussites, 47 ignorés, 2 échecs navigateur reproduits sur NUCLEUS. Voir preuves du lot.
