// Selective vendor ABI v1. Metadata only until a capability is requested.
// This entry point never starts a world, worker, scheduler or render loop.
const deepFreeze=value=>{if(value&&typeof value==='object'){for(const v of Object.values(value))deepFreeze(v);Object.freeze(value);}return value;};
export const manifest=deepFreeze({
  "abi": 1,
  "framework": "MORPHOS",
  "frameworkVersion": "1.2.0-alpha.59",
  "sourceBase": "00d3cd6083f3c212d9b48780d34208b3cebfb1b8",
  "modules": [
    "adapters/coupling/human-identity.js",
    "adapters/worker/browser.js",
    "adapters/worker/node.js",
    "adapters/worker/transport.js",
    "src/anatomy/adaptatio.js",
    "src/anatomy/anatomia.js",
    "src/anatomy/angiogenesis.js",
    "src/anatomy/animal-poses.js",
    "src/anatomy/attachment.js",
    "src/anatomy/circulation.js",
    "src/anatomy/compartimenta.js",
    "src/anatomy/consortium.js",
    "src/anatomy/continuitas.js",
    "src/anatomy/contractile.js",
    "src/anatomy/coordinated-pose.js",
    "src/anatomy/corpus.js",
    "src/anatomy/divergentia.js",
    "src/anatomy/gestus.js",
    "src/anatomy/graph-validation.js",
    "src/anatomy/hereditas.js",
    "src/anatomy/homeostasis.js",
    "src/anatomy/identitas.js",
    "src/anatomy/instrumentum.js",
    "src/anatomy/interiora.js",
    "src/anatomy/inventio.js",
    "src/anatomy/kinesis.js",
    "src/anatomy/manus.js",
    "src/anatomy/metamorphosis.js",
    "src/anatomy/mimesis.js",
    "src/anatomy/morphogenesis-search.js",
    "src/anatomy/morphogenesis.js",
    "src/anatomy/natura-morphology.js",
    "src/anatomy/natura.js",
    "src/anatomy/officina.js",
    "src/anatomy/ontogenesis.js",
    "src/anatomy/perfusio.js",
    "src/anatomy/physiognomia.js",
    "src/anatomy/plasticitas.js",
    "src/anatomy/radiatio.js",
    "src/anatomy/regeneratio.js",
    "src/anatomy/renovatio.js",
    "src/anatomy/rig-retarget.js",
    "src/anatomy/selectio.js",
    "src/anatomy/spatial-ik.js",
    "src/anatomy/speciatio.js",
    "src/anatomy/symbiosis.js",
    "src/anatomy/techne.js",
    "src/anatomy/textura.js",
    "src/anatomy/vascularia.js",
    "src/anatomy/vestis-clearance.js",
    "src/anatomy/vestis-correction.js",
    "src/anatomy/vestis-native.js",
    "src/anatomy/vestis-textile.js",
    "src/anatomy/vestis-triangles.js",
    "src/anatomy/vestis.js",
    "src/anatomy/visual-atlas.js",
    "src/core/math.js",
    "src/core/validation.js",
    "src/fabrica/client.js",
    "src/form/architectura.js",
    "src/form/automatis.js",
    "src/form/compositio.js",
    "src/form/conversio.js",
    "src/form/convex-cells.js",
    "src/form/energia.js",
    "src/form/fabricatio.js",
    "src/form/grammatica.js",
    "src/form/habitabilitas.js",
    "src/form/informatio.js",
    "src/form/infrastructura.js",
    "src/form/logistica.js",
    "src/form/machina.js",
    "src/form/material-form.js",
    "src/form/memoria.js",
    "src/form/native-structure.js",
    "src/form/operations.js",
    "src/form/polygonum.js",
    "src/form/regulatio.js",
    "src/form/structura.js",
    "src/form/structure-scene.js",
    "src/form/structure.js",
    "src/form/superficies.js",
    "src/form/tectum.js",
    "src/form/territorium.js",
    "src/form/transmissio.js",
    "src/form/vehiculum.js",
    "src/geometry/compiler.js",
    "src/geometry/exact-convex.js",
    "src/geometry/exact-planar.js",
    "src/geometry/exact-rational.js",
    "src/geometry/exact-surface-complex.js",
    "src/geometry/planar-alignment.js",
    "src/geometry/polygonal-connectivity.js",
    "src/geometry/polygonal-division.js",
    "src/geometry/polygonal-front.js",
    "src/geometry/primitives.js",
    "src/geometry/rectilinear-footprint.js",
    "src/geometry/terrain-strip.js",
    "src/materials/composite.js",
    "src/materials/registry.js",
    "src/projection/biological-events.js",
    "src/projection/cache.js",
    "src/projection/convergence-observation.js",
    "src/projection/convergence.js",
    "src/projection/human-population.js",
    "src/projection/imago.js",
    "src/projection/imago3d-packed.js",
    "src/projection/imago3d.js",
    "src/projection/mechanical-anatomy.js",
    "src/projection/observatorium.js",
    "src/projection/physical-observation.js",
    "src/projection/raster.js",
    "src/projection/representation-v1.js",
    "src/projection/scheduler.js",
    "src/projection/subjective-form.js",
    "src/release.js",
    "src/sdk/session.js",
    "src/geometry/panel.js",
    "src/geometry/surface-map.js"
  ],
  "vendorFiles": [
    "LICENSE",
    "plugin.js",
    "src/anatomy/kinesis.js",
    "src/anatomy/morphogenesis.js",
    "src/anatomy/rig-retarget.js",
    "src/anatomy/spatial-ik.js",
    "src/core/math.js",
    "src/core/validation.js",
    "src/form/grammatica.js",
    "src/form/polygonum.js",
    "src/form/structura.js",
    "src/form/superficies.js",
    "src/form/tectum.js",
    "src/geometry/compiler.js",
    "src/geometry/exact-convex.js",
    "src/geometry/exact-planar.js",
    "src/geometry/exact-rational.js",
    "src/geometry/exact-surface-complex.js",
    "src/geometry/planar-alignment.js",
    "src/geometry/polygonal-connectivity.js",
    "src/geometry/polygonal-division.js",
    "src/geometry/polygonal-front.js",
    "src/geometry/primitives.js",
    "src/geometry/rectilinear-footprint.js",
    "src/geometry/terrain-strip.js",
    "src/materials/registry.js",
    "src/geometry/panel.js",
    "src/geometry/surface-map.js"
  ],
  "capabilities": [
    {
      "id": "geometry.compileShape",
      "module": "src/geometry/compiler.js",
      "symbol": "compileShape",
      "kind": "query",
      "dependencies": [
        "src/core/validation.js",
        "src/core/math.js",
        "src/geometry/primitives.js",
        "src/materials/registry.js"
      ]
    },
    {
      "id": "geometry.computeKineticFront",
      "module": "src/geometry/polygonal-connectivity.js",
      "symbol": "computeKineticFront",
      "kind": "query",
      "dependencies": [
        "src/geometry/polygonal-division.js",
        "src/form/polygonum.js",
        "src/geometry/exact-planar.js",
        "src/geometry/exact-rational.js",
        "src/core/validation.js"
      ]
    },
    {
      "id": "geometry.computeFirstFrontEvent",
      "module": "src/geometry/polygonal-division.js",
      "symbol": "computeFirstFrontEvent",
      "kind": "query",
      "dependencies": [
        "src/form/polygonum.js",
        "src/geometry/exact-planar.js",
        "src/geometry/exact-rational.js",
        "src/core/validation.js"
      ]
    },
    {
      "id": "geometry.computeOrthogonalInset",
      "module": "src/geometry/polygonal-division.js",
      "symbol": "computeOrthogonalInset",
      "kind": "query",
      "dependencies": [
        "src/form/polygonum.js",
        "src/geometry/exact-planar.js",
        "src/geometry/exact-rational.js",
        "src/core/validation.js"
      ]
    },
    {
      "id": "geometry.computeConvexFront",
      "module": "src/geometry/polygonal-front.js",
      "symbol": "computeConvexFront",
      "kind": "query",
      "dependencies": [
        "src/geometry/exact-planar.js",
        "src/geometry/exact-rational.js",
        "src/core/validation.js"
      ]
    },
    {
      "id": "form.generateKineticRoof",
      "module": "src/form/superficies.js",
      "symbol": "generateKineticRoof",
      "kind": "query",
      "dependencies": [
        "src/geometry/polygonal-connectivity.js",
        "src/geometry/polygonal-division.js",
        "src/form/polygonum.js",
        "src/geometry/exact-planar.js",
        "src/geometry/exact-rational.js",
        "src/core/validation.js"
      ]
    },
    {
      "id": "form.generatePitchedRoof",
      "module": "src/form/tectum.js",
      "symbol": "generatePitchedRoof",
      "kind": "query",
      "dependencies": [
        "src/form/polygonum.js",
        "src/geometry/exact-planar.js",
        "src/geometry/exact-rational.js",
        "src/core/validation.js"
      ]
    },
    {
      "id": "form.generateWallStructure",
      "module": "src/form/structura.js",
      "symbol": "generateWallStructure",
      "kind": "query",
      "dependencies": [
        "src/geometry/exact-planar.js",
        "src/geometry/exact-rational.js",
        "src/core/validation.js"
      ]
    },
    {
      "id": "form.generatePolygonalEnvelope",
      "module": "src/form/polygonum.js",
      "symbol": "generatePolygonalEnvelope",
      "kind": "query",
      "dependencies": [
        "src/geometry/exact-planar.js",
        "src/geometry/exact-rational.js",
        "src/core/validation.js"
      ]
    },
    {
      "id": "form.generateMorphologicalDesign",
      "module": "src/form/grammatica.js",
      "symbol": "generateMorphologicalDesign",
      "kind": "query",
      "dependencies": [
        "src/core/validation.js",
        "src/core/math.js"
      ]
    },
    {
      "id": "geometry.transformExactSurfaceComplex",
      "module": "src/geometry/exact-surface-complex.js",
      "symbol": "transformExactSurfaceComplex",
      "kind": "query",
      "dependencies": [
        "src/geometry/exact-rational.js",
        "src/geometry/exact-planar.js",
        "src/core/validation.js"
      ]
    },
    {
      "id": "geometry.integrateExactHeightDifference",
      "module": "src/geometry/exact-surface-complex.js",
      "symbol": "integrateExactHeightDifference",
      "kind": "query",
      "dependencies": [
        "src/geometry/exact-rational.js",
        "src/geometry/exact-planar.js",
        "src/core/validation.js"
      ]
    },
    {
      "id": "geometry.compileExactSurfaceAssembly",
      "module": "src/geometry/exact-surface-complex.js",
      "symbol": "compileExactSurfaceAssembly",
      "kind": "query",
      "dependencies": [
        "src/geometry/exact-rational.js",
        "src/geometry/exact-planar.js",
        "src/core/validation.js"
      ]
    },
    {
      "id": "geometry.classifyExactSheetAgainstSolids",
      "module": "src/geometry/exact-convex.js",
      "symbol": "classifyExactSheetAgainstSolids",
      "kind": "query",
      "dependencies": [
        "src/core/math.js",
        "src/core/validation.js",
        "src/geometry/primitives.js",
        "src/geometry/exact-rational.js"
      ]
    },
    {
      "id": "geometry.relateExactSurfaceComplex",
      "module": "src/geometry/exact-surface-complex.js",
      "symbol": "relateExactSurfaceComplex",
      "kind": "query",
      "dependencies": [
        "src/geometry/exact-rational.js",
        "src/geometry/exact-planar.js",
        "src/core/validation.js"
      ]
    },
    {
      "id": "geometry.projectExactSurfaceComplex",
      "module": "src/geometry/exact-surface-complex.js",
      "symbol": "projectExactSurfaceComplex",
      "kind": "query",
      "dependencies": [
        "src/geometry/exact-rational.js",
        "src/geometry/exact-planar.js",
        "src/core/validation.js"
      ]
    },
    {
      "id": "geometry.orient3dFiltered",
      "module": "src/geometry/exact-surface-complex.js",
      "symbol": "orient3dFiltered",
      "kind": "query",
      "dependencies": [
        "src/geometry/exact-rational.js",
        "src/geometry/exact-planar.js",
        "src/core/validation.js"
      ]
    },
    {
      "id": "geometry.intersectExactTriangles",
      "module": "src/geometry/exact-surface-complex.js",
      "symbol": "intersectExactTriangles",
      "kind": "query",
      "dependencies": [
        "src/geometry/exact-rational.js",
        "src/geometry/exact-planar.js",
        "src/core/validation.js"
      ]
    },
    {
      "id": "geometry.composeExactSurfaceComplex",
      "module": "src/geometry/exact-surface-complex.js",
      "symbol": "composeExactSurfaceComplex",
      "kind": "query",
      "dependencies": [
        "src/geometry/exact-rational.js",
        "src/geometry/exact-planar.js",
        "src/core/validation.js"
      ]
    },
    {
      "id": "geometry.triangulateExactPlanar",
      "module": "src/geometry/exact-planar.js",
      "symbol": "triangulateExactPlanar",
      "kind": "query",
      "dependencies": [
        "src/geometry/exact-rational.js",
        "src/core/validation.js"
      ]
    },
    {
      "id": "geometry.projectExactPlanar",
      "module": "src/geometry/exact-planar.js",
      "symbol": "projectExactPlanar",
      "kind": "query",
      "dependencies": [
        "src/geometry/exact-rational.js",
        "src/core/validation.js"
      ]
    },
    {
      "id": "geometry.diffExactPlanar",
      "module": "src/geometry/exact-planar.js",
      "symbol": "diffExactPlanar",
      "kind": "query",
      "dependencies": [
        "src/geometry/exact-rational.js",
        "src/core/validation.js"
      ]
    },
    {
      "id": "geometry.integrateExactPlanarField",
      "module": "src/geometry/exact-planar.js",
      "symbol": "integrateExactPlanarField",
      "kind": "query",
      "dependencies": [
        "src/geometry/exact-rational.js",
        "src/core/validation.js"
      ]
    },
    {
      "id": "geometry.admitCompiledBox",
      "module": "src/geometry/exact-convex.js",
      "symbol": "admitCompiledBox",
      "kind": "query",
      "dependencies": [
        "src/core/math.js",
        "src/core/validation.js",
        "src/geometry/primitives.js",
        "src/geometry/exact-rational.js"
      ]
    },
    {
      "id": "geometry.admitExactConvexCell",
      "module": "src/geometry/exact-convex.js",
      "symbol": "admitExactConvexCell",
      "kind": "query",
      "dependencies": [
        "src/core/math.js",
        "src/core/validation.js",
        "src/geometry/primitives.js",
        "src/geometry/exact-rational.js"
      ]
    },
    {
      "id": "geometry.intersectExactConvex",
      "module": "src/geometry/exact-convex.js",
      "symbol": "intersectExactConvex",
      "kind": "query",
      "dependencies": [
        "src/core/math.js",
        "src/core/validation.js",
        "src/geometry/primitives.js",
        "src/geometry/exact-rational.js"
      ]
    },
    {
      "id": "geometry.measureExactUnion",
      "module": "src/geometry/exact-convex.js",
      "symbol": "measureExactUnion",
      "kind": "query",
      "dependencies": [
        "src/core/math.js",
        "src/core/validation.js",
        "src/geometry/primitives.js",
        "src/geometry/exact-rational.js"
      ]
    },
    {
      "id": "geometry.diagnoseExactConvexCell",
      "module": "src/geometry/exact-convex.js",
      "symbol": "diagnoseExactConvexCell",
      "kind": "query",
      "dependencies": [
        "src/core/math.js",
        "src/core/validation.js",
        "src/geometry/primitives.js",
        "src/geometry/exact-rational.js"
      ]
    },
    {
      "id": "geometry.splitExactConvexCell",
      "module": "src/geometry/exact-convex.js",
      "symbol": "splitExactConvexCell",
      "kind": "query",
      "dependencies": [
        "src/core/math.js",
        "src/core/validation.js",
        "src/geometry/primitives.js",
        "src/geometry/exact-rational.js"
      ]
    },
    {
      "id": "geometry.projectExactConvexCell",
      "module": "src/geometry/exact-convex.js",
      "symbol": "projectExactConvexCell",
      "kind": "query",
      "dependencies": [
        "src/core/math.js",
        "src/core/validation.js",
        "src/geometry/primitives.js",
        "src/geometry/exact-rational.js"
      ]
    },
    {
      "id": "geometry.admitDecodedConvexMesh",
      "module": "src/geometry/exact-convex.js",
      "symbol": "admitDecodedConvexMesh",
      "kind": "query",
      "dependencies": [
        "src/core/math.js",
        "src/core/validation.js",
        "src/geometry/primitives.js",
        "src/geometry/exact-rational.js"
      ]
    },
    {
      "id": "geometry.observeExactSegment",
      "module": "src/geometry/exact-convex.js",
      "symbol": "observeExactSegment",
      "kind": "query",
      "dependencies": [
        "src/core/math.js",
        "src/core/validation.js",
        "src/geometry/primitives.js",
        "src/geometry/exact-rational.js"
      ]
    },
    {
      "id": "geometry.buildExactBoundary",
      "module": "src/geometry/exact-convex.js",
      "symbol": "buildExactBoundary",
      "kind": "query",
      "dependencies": [
        "src/core/math.js",
        "src/core/validation.js",
        "src/geometry/primitives.js",
        "src/geometry/exact-rational.js"
      ]
    },
    {
      "id": "geometry.projectExactBoundary",
      "module": "src/geometry/exact-convex.js",
      "symbol": "projectExactBoundary",
      "kind": "query",
      "dependencies": [
        "src/core/math.js",
        "src/core/validation.js",
        "src/geometry/primitives.js",
        "src/geometry/exact-rational.js"
      ]
    },
    {
      "id": "geometry.projectRectilinearFootprint",
      "module": "src/geometry/rectilinear-footprint.js",
      "symbol": "projectRectilinearFootprint",
      "kind": "query",
      "dependencies": []
    },
    {
      "id": "geometry.sampleRectilinearFootprint",
      "module": "src/geometry/rectilinear-footprint.js",
      "symbol": "sampleRectilinearFootprint",
      "kind": "query",
      "dependencies": []
    },
    {
      "id": "geometry.designPlanarAlignment",
      "module": "src/geometry/planar-alignment.js",
      "symbol": "designPlanarAlignment",
      "kind": "query",
      "dependencies": [
        "src/core/math.js",
        "src/core/validation.js"
      ]
    },
    {
      "id": "geometry.designAdaptivePlanarAlignment",
      "module": "src/geometry/planar-alignment.js",
      "symbol": "designAdaptivePlanarAlignment",
      "kind": "query",
      "dependencies": [
        "src/core/math.js",
        "src/core/validation.js"
      ]
    },
    {
      "id": "geometry.designVariableTerrainStrip",
      "module": "src/geometry/terrain-strip.js",
      "symbol": "designVariableTerrainStrip",
      "kind": "query",
      "dependencies": []
    },
    {
      "id": "geometry.samplePlanarAlignment",
      "module": "src/geometry/planar-alignment.js",
      "symbol": "samplePlanarAlignment",
      "kind": "query",
      "dependencies": [
        "src/core/math.js",
        "src/core/validation.js"
      ]
    },
    {
      "id": "geometry.designTerrainStrip",
      "module": "src/geometry/terrain-strip.js",
      "symbol": "designTerrainStrip",
      "kind": "query",
      "dependencies": []
    },
    {
      "id": "core.math.add",
      "module": "src/core/math.js",
      "symbol": "add",
      "kind": "geometry",
      "dependencies": [
        "src/core/validation.js"
      ]
    },
    {
      "id": "core.math.sub",
      "module": "src/core/math.js",
      "symbol": "sub",
      "kind": "geometry",
      "dependencies": [
        "src/core/validation.js"
      ]
    },
    {
      "id": "core.math.mul",
      "module": "src/core/math.js",
      "symbol": "mul",
      "kind": "geometry",
      "dependencies": [
        "src/core/validation.js"
      ]
    },
    {
      "id": "core.math.dot",
      "module": "src/core/math.js",
      "symbol": "dot",
      "kind": "geometry",
      "dependencies": [
        "src/core/validation.js"
      ]
    },
    {
      "id": "core.math.cross",
      "module": "src/core/math.js",
      "symbol": "cross",
      "kind": "geometry",
      "dependencies": [
        "src/core/validation.js"
      ]
    },
    {
      "id": "core.math.norm",
      "module": "src/core/math.js",
      "symbol": "norm",
      "kind": "geometry",
      "dependencies": [
        "src/core/validation.js"
      ]
    },
    {
      "id": "core.math.unit",
      "module": "src/core/math.js",
      "symbol": "unit",
      "kind": "geometry",
      "dependencies": [
        "src/core/validation.js"
      ]
    },
    {
      "id": "core.math.identity",
      "module": "src/core/math.js",
      "symbol": "identity",
      "kind": "geometry",
      "dependencies": [
        "src/core/validation.js"
      ]
    },
    {
      "id": "core.math.quaternion",
      "module": "src/core/math.js",
      "symbol": "quaternion",
      "kind": "geometry",
      "dependencies": [
        "src/core/validation.js"
      ]
    },
    {
      "id": "core.math.matrix",
      "module": "src/core/math.js",
      "symbol": "matrix",
      "kind": "geometry",
      "dependencies": [
        "src/core/validation.js"
      ]
    },
    {
      "id": "core.math.mm",
      "module": "src/core/math.js",
      "symbol": "mm",
      "kind": "geometry",
      "dependencies": [
        "src/core/validation.js"
      ]
    },
    {
      "id": "core.math.point",
      "module": "src/core/math.js",
      "symbol": "point",
      "kind": "geometry",
      "dependencies": [
        "src/core/validation.js"
      ]
    },
    {
      "id": "core.math.det",
      "module": "src/core/math.js",
      "symbol": "det",
      "kind": "geometry",
      "dependencies": [
        "src/core/validation.js"
      ]
    },
    {
      "id": "core.math.rigidInverse",
      "module": "src/core/math.js",
      "symbol": "rigidInverse",
      "kind": "geometry",
      "dependencies": [
        "src/core/validation.js"
      ]
    },
    {
      "id": "core.math.transform",
      "module": "src/core/math.js",
      "symbol": "transform",
      "kind": "geometry",
      "dependencies": [
        "src/core/validation.js"
      ]
    },
    {
      "id": "anatomy.spatial-ik.solveTwoBoneSpatial",
      "module": "src/anatomy/spatial-ik.js",
      "symbol": "solveTwoBoneSpatial",
      "kind": "geometry",
      "dependencies": [
        "src/core/math.js",
        "src/core/validation.js",
        "src/anatomy/kinesis.js",
        "src/anatomy/morphogenesis.js"
      ]
    },
    {
      "id": "anatomy.spatial-ik.humanSpatialPose",
      "module": "src/anatomy/spatial-ik.js",
      "symbol": "humanSpatialPose",
      "kind": "geometry",
      "dependencies": [
        "src/core/math.js",
        "src/core/validation.js",
        "src/anatomy/kinesis.js",
        "src/anatomy/morphogenesis.js"
      ]
    },
    {
      "id": "anatomy.morphogenesis.humanMorphology",
      "module": "src/anatomy/morphogenesis.js",
      "symbol": "humanMorphology",
      "kind": "geometry",
      "dependencies": []
    },
    {
      "id": "anatomy.morphogenesis.humanoidPose",
      "module": "src/anatomy/morphogenesis.js",
      "symbol": "humanoidPose",
      "kind": "geometry",
      "dependencies": []
    },
    {
      "id": "anatomy.rig-retarget.prepareRigidRigRetarget",
      "module": "src/anatomy/rig-retarget.js",
      "symbol": "prepareRigidRigRetarget",
      "kind": "geometry",
      "dependencies": [
        "src/core/math.js",
        "src/core/validation.js"
      ]
    },
    {
      "id": "geometry.panel.samplePanel",
      "module": "src/geometry/panel.js",
      "symbol": "samplePanel",
      "kind": "geometry",
      "dependencies": []
    },
    {
      "id": "geometry.panel.refinePanel",
      "module": "src/geometry/panel.js",
      "symbol": "refinePanel",
      "kind": "geometry",
      "dependencies": []
    },
    {
      "id": "geometry.surfaceMap",
      "module": "src/geometry/surface-map.js",
      "symbol": "surfaceMap",
      "kind": "geometry",
      "dependencies": []
    },
    {
      "id": "geometry.panel.remeshPanel",
      "module": "src/geometry/panel.js",
      "symbol": "remeshPanel",
      "kind": "geometry",
      "dependencies": []
    }
  ]
});
const loaders=Object.freeze({
  "src/geometry/surface-map.js":()=>import("./src/geometry/surface-map.js"),
  "src/geometry/compiler.js":()=>import("./src/geometry/compiler.js"),
  "src/geometry/polygonal-connectivity.js":()=>import("./src/geometry/polygonal-connectivity.js"),
  "src/geometry/polygonal-division.js":()=>import("./src/geometry/polygonal-division.js"),
  "src/geometry/polygonal-front.js":()=>import("./src/geometry/polygonal-front.js"),
  "src/form/superficies.js":()=>import("./src/form/superficies.js"),
  "src/form/tectum.js":()=>import("./src/form/tectum.js"),
  "src/form/structura.js":()=>import("./src/form/structura.js"),
  "src/form/polygonum.js":()=>import("./src/form/polygonum.js"),
  "src/form/grammatica.js":()=>import("./src/form/grammatica.js"),
  "src/geometry/exact-surface-complex.js":()=>import("./src/geometry/exact-surface-complex.js"),
  "src/geometry/exact-planar.js":()=>import("./src/geometry/exact-planar.js"),
  "src/geometry/exact-convex.js":()=>import("./src/geometry/exact-convex.js"),
  "src/geometry/rectilinear-footprint.js":()=>import("./src/geometry/rectilinear-footprint.js"),
  "src/geometry/planar-alignment.js":()=>import("./src/geometry/planar-alignment.js"),
  "src/geometry/terrain-strip.js":()=>import("./src/geometry/terrain-strip.js"),
  "src/core/math.js":()=>import("./src/core/math.js"),
  "src/anatomy/spatial-ik.js":()=>import("./src/anatomy/spatial-ik.js"),
  "src/anatomy/morphogenesis.js":()=>import("./src/anatomy/morphogenesis.js"),
  "src/geometry/panel.js":()=>import("./src/geometry/panel.js"),
  "src/anatomy/rig-retarget.js":()=>import("./src/anatomy/rig-retarget.js")
});
const modules=new Map();
const capabilities=new Map(manifest.capabilities.map(row=>[row.id,row]));
export function listCapabilities(){return manifest.capabilities;}
export function listModules(){return manifest.modules;}
export async function loadCapability(id){
  const row=capabilities.get(id);
  if(!row)throw new RangeError('Unqualified capability: '+id);
  if(!modules.has(row.module)){
    const pending=loaders[row.module]();
    modules.set(row.module,pending);
    pending.catch(()=>{if(modules.get(row.module)===pending)modules.delete(row.module);});
  }
  const value=(await modules.get(row.module))[row.symbol];
  if(typeof value!=='function')throw new TypeError('Invalid callable export: '+id);
  return value;
}
