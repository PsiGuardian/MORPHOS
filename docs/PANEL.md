# PANEL v1 · 1.2.0-alpha.57

COU-02–07. Geometric candidates for small planar sheets. No physical state,
material transfer, renderer or clock. Load geometry.panel.samplePanel and
geometry.panel.refinePanel from plugin.js or use src/geometry/panel.js.

samplePanel(points, steps=8) takes a simple ring of 3–64 chart points [x,y]
with optional outgoing quadratic controls [x,y,cx,cy]. Steps 1–32. Returns
an open array with the closing edge implicit. Index i*steps starts edge i.
panelPoint(points,i,t) evaluates one validated segment at t in [0,1].
Zero edges, folds and crossings are checked on the sampled polygon in
floating point, without certification of the continuous curve.

refinePanel(outline, indices, maxLength) requires a valid triangulation
of this disk, no holes or interior points, in the same units. The host
supplies that triangulation. The procedure retains chart indices and
appends shared midpoints. Interior edge lengths are limited by the larger
of maxLength and the longest locked boundary segment. Up to 2048 input
vertices and 8192 output vertices. Reject over-budget candidates.

Objective: close a common diagonal without changing boundary samples.
Run node --test tests/panel.test.js tests/vendor-plugin.test.js.
Three geometry tests and the isolated plugin test passed. The square
retained area 1 and 32 boundary segments, with 509 vertices after
refinement, about 2.2 ms per chart in one Node 24 run of 51 charts.
No guarantee of aspect ratio or correctness for invalid triangulations.

## PANEL v2 · 1.2.0-alpha.58

TEL-01 and TEL-02. Improve interior sampling of a triangulated disk while
retaining all boundary points, their exact input order and edge indices.
The original refinePanel contract remains available. The new public entry
point is geometry.panel.remeshPanel through the plugin, or remeshPanel from
src/geometry/panel.js or src/index.js.

    const {vertices,triangles}=remeshPanel(outline,indices,24,{maxVertices:4096})

Prerequisites: one simple ring of 3–2048 finite coordinate pairs and a valid
triangulation of this ring without interior vertices. Supply a flat list of
zero-based vertex indices, consistently oriented in either direction. Output
triangles preserve the input winding. Coordinates and target spacing are in
the same chart units. Spacing must be positive, default 24. The vertex budget
covers the entire output including locked samples and ranges from the input
count to 8192. A tight budget can coarsen the grid or stop insertion.

Internal diagonals may flip on convex quadrilaterals using the opposite-angle
criterion. Short constrained segments seed a finer row. The remaining area
receives a staggered lattice. Each insertion splits a face or both faces of
a shared edge and triggers local edge legalization. Count, incidence,
winding and work limits are checked. The valid simple polygon and its initial
triangulation are caller preconditions. Floating point predicates are
approximate and a narrow feature can force a poor triangle. Target spacing
is not a hard maximum edge length. No material model or physical update.

Run node --test tests/panel.test.js tests/vendor-plugin.test.js and
npm run benchmark:panel. Seven checks passed, covering orientation, concavity,
incidence, area, deterministic budgets and isolated loading. The benchmark
uses a fixed ellipse with 128 locked points, ten warmup calls and fifty timed
calls. One Node 24 run gave these results. Q = 4√3 × area / sum of squared edge
lengths, with 1 for an equilateral triangle.

| Method | Vertices | Triangles | Median Q | Q below 0.3 | Median ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| refinePanel 26 | 7547 | 14964 | 0.116 | 12330 | 4.35 |
| remeshPanel 24 | 582 | 1034 | 1.000 | 0 | 3.08 |

An external two-panel check used the COUTURA example, sixteen subdivisions
per edge and Three.js host triangulation. Vertex count fell from 4414 to
1103, triangle count from 8568 to 1946 and median Q rose from 0.123 to 0.9996.
Both methods gave a chart area of 461954.375 square millimetres within
1e-6 and 256 locked boundary samples. These measurements do not certify
surface quality in a deformed pose or establish frame-rate guarantees.
