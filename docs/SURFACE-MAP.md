# Reference surface correspondence · 1.2.0-alpha.59

The geometry capability `geometry.surfaceMap` is implemented in `src/geometry/surface-map.js`. It builds a temporary median-split bounding volume hierarchy on a directed triangular surface and searches it once per sample. The returned correspondence can be reused with the same vertex and face ordering in other poses. It is local to the reference frame and does not guarantee proximity after deformation.

Pass an object with flat XYZ `positions`, integer triples `triangles`, XYZ `samples` and a positive `radius`, all in a common frame. Optional `normals` are one XYZ vector per sample. Reject faces below the given normal `cosine` (default zero) when a direction is supplied. Optional `neighbors` is 1–16, default 4. Degenerate triangles are skipped. The point-to-triangle distance is Euclidean, including edges and vertices. Ties use the original face index.

- `pairs` contains flat zero-based sample and face IDs, ordered by sample then distance.
- `nearest` uses -1 for no match. `distance` is infinite there. For matched samples, `weights` contains the three barycentric weights of the closest point on that triangle, while `signed` measures distance to its oriented plane. This sign does not establish membership in a closed solid.
- `tests`, `degenerate` and `truncated` expose work and coverage. The default `maxTests` is 2 million leaf face visits with a maximum of 16 million. On truncation the last query can be partial. At most 131072 vertices, 262144 faces and 65536 sample points. Use dense finite numeric arrays with absolute coordinates up to 1e6. Floating point predicates assume well-scaled geometry.

Node 24 ran 10 targeted tests including the isolated plugin profile and a 100-sheet comparison. Run `node --test tests/surface-map.test.js tests/panel.test.js tests/vendor-plugin.test.js`. One local `npm run benchmark:surface-map` returned a median of 86.8 ms to build and query 5000 faces for 3800 samples and four neighbors. Prepare the mapping on geometry changes, outside an animation loop.
