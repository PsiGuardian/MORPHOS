# ARCHITECTURA I · GRAMMATICA — alpha.45

## Scope and audit

GRAMMATICA is a pure, bounded declarative orthogonal scope partition, not a physical fabrication operation. It emits the existing GENESIS design schema for `compileShape` (no separate mesh generator). Existing FORM operations remain the authority for candidate shape transformations, `architectura.js` for observed native structures, and the registry for materials. COMPOSITIO/CAVITAS are potential future providers of boundary and free-space queries; they are not silently invoked. Le-Cartel CODEX XVII COMPOSITIO and XIX DISSYMMETRIA were inspected: the former concerns independent equivariant systems and the latter a normed symmetry defect under orthogonal group actions. Neither constitutes an arbitrary building subdivision theorem. The present partition invariant follows directly by telescoping common axis intervals; no claim of general symmetry reduction or physical conservation.

## Public contract

`generateMorphologicalDesign({designId,revision,seed,bounds,grammar,budget?})`.
`bounds={min:[x,y,z],max:[x,y,z]}` in metres, local orthogonal axes, each coordinate in [-100,100], each extent in [1e-5,100]. Use a separate external rigid placement in the adapter; Y is vertical in the shell example but not semantically imposed by the grammar.
`grammar={version:1,entry:string,rules:[...]}`. IDs obey the native validation contract.

| kind | fields (in addition to id, kind) |
|---|---|
| solid | materialRef:{id,revision}, optional role |
| void | optional role |
| split | axis:'x'/'y'/'z', parts:[{label,rule,sizeM} or {label,rule,weight}] |
| repeat | axis,targetM,maxCount,rule |
| ifExtent | axis,atLeastM,then,otherwise |
| choose | options:[{label,rule,weight}] |

All references and rules, including unreachable rules, are validated. Fixed lengths are not silently rescaled; remaining extent is allocated proportionally to weighted parts, final shared boundary at the parent end (Float64 roundoff). Incompatible lengths and thin partitions are refused. `repeat` uses max(1,floor(extent/targetM)) equal parts; if the count exceeds maxCount, refusal, not truncation. `choose` uses the existing FNV fingerprint on seed, design ID, path and rule ID. This is a deterministic variant selector, not a cryptographic or statistically qualified PRNG. Rule declaration order does not affect output except the grammar fingerprint; option order is part of the rule. The input is not mutated. IDs are derived from design ID and named path; hash collisions within the expansion are refused. They do not prove durable identity across structural grammar edits; COUPLING must manage migration.

`budget` may lower visits (1024), depth (24), solid leaves (127), never increase the defaults. 128 rules; 64 parts per split/choice/repeat; native JSON and design limits remain applicable. Cycles are allowed only as bounded expansion; budget exhaustion aborts the whole call. No scheduler, worker, I/O, DOM or Three.js in the module.

Output: native `design` with candidate status, a root group and flat box leaves; `lineage` is the authoritative derivation tree for this candidate (bounds, parent, rule, branch or count, terminal role); `partition` reports root/solid/void volumes and counts; `physicalEvaluation:'not-performed'`. The partition fills the parent interval by construction; open interiors of scope leaves are disjoint. Volume closure checked in Float64, not an exact rational certificate. Compiled primitive projection can introduce roundoff at shared faces. `compileShape` handles material lookup and mesh compilation and does not infer a material when absent. Shared internal box faces are not removed here; a conformal union surface, physical welds and collision clearance are not claimed. A void is a geometrically unoccupied scope, not necessarily accessible.

Two selective capabilities `form.generateMorphologicalDesign` and existing `geometry.compileShape` are exposed via plugin ABI v1. The latter requires an explicit native `MaterialRegistry` or compatible registry; no game-specific material mapping in MORPHOS. Source base: ec6612a9a0156ecb2ad7d0dd31e60d21d6e4d938.

## Example and qualification

`examples/grammatica-shell.mjs`: illustrative one-storey rectilinear shell, thickness 0.2 m, flat roof, one room, conditional front openings and repeat bays, two synthetic appearances (no physicalRef). It is not a regional style or inferred real interior. `npm run benchmark:grammatica` generates and compiles 866 **synthetic** shells sequentially; no GPU/worker benchmark.

Tests: 14 new unit tests, including 128 varied partitions with independent pairwise disjointness and volume sums, native compilation, seed/reorder replay, refusal budgets and selective ABI. 102 targeted passed, one native test skipped in the first run; the same native ARCHITECTURA test passed separately against HYDROS 1.5.19. No exhaustive/browser/Android qualification.

ARC-01 audited; ARC-02/03/04 qualified for orthogonal scopes; ARC-05 limited to native box volumes; ARC-07/08/09 demonstrated in synthetic shell; ARC-10 one empty room only; ARC-18/19/20 not integrated. ARC-06/11/12/13/14/15/16/17/22 remain open. ARC-21 synthetic CPU/memory benchmark only.

Next: polygonal scope with exact planar partition and holes (preserve footprint), wall corners and union boundary, roof constraints, shared facade/room interfaces, regional grammar in Origins and LUMEN worker integration. No physical world state mutation, no new material laws.
