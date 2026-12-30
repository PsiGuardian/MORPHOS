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
