import test from 'node:test';
import assert from 'node:assert/strict';
import {orient3dFiltered as orient,intersectExactTriangles as intersect,composeExactSurfaceComplex as compose} from '../src/geometry/exact-surface-complex.js';
import {rational as q} from '../src/geometry/exact-rational.js';
import {loadCapability} from '../plugin.js';
const a=[[0,0,0],[4,0,0],[0,4,0]],b=[[1,-1,-1],[1,3,-1],[1,1,1]];
const point=p=>p.map(x=>Number(x.n)/Number(x.d));
const input=(id,vertices)=>({id,vertices});
test('orientation filter and exact fallback: coplanarity, underflow, overflow',()=>{
 assert.deepEqual(orient(...a,[0,0,1]),{sign:1,method:'Float64-enclosure'});
 assert.deepEqual(orient(...a,[1,1,0]),{sign:0,method:'exact-rational'});
 const s=Number.MIN_VALUE;
 assert.deepEqual(orient([0,0,0],[s,0,0],[0,s,0],[0,0,s]),{sign:1,method:'exact-rational'});
 const h=Number.MAX_VALUE;
 assert.deepEqual(orient([-h,0,0],[h,0,0],[0,h,0],[0,0,h]),{sign:1,method:'exact-rational'});
});
test('filter differential: integer determinants, exact and filtered, fixed seed',()=>{
 let seed=43;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%2001-1000;};
 const counts={};
 for(let i=0;i<1000;i++){
  const p=Array.from({length:4},()=>Array.from({length:3},rnd));
  if(i%5===0)p[3]=p[0].map((x,j)=>2*p[1][j]-x);
  const [u,v,w]=p.slice(1).map(a=>a.map((x,j)=>BigInt(x-p[0][j])));
  const d=u[0]*(v[1]*w[2]-v[2]*w[1])-u[1]*(v[0]*w[2]-v[2]*w[0])+u[2]*(v[0]*w[1]-v[1]*w[0]);
  const r=orient(...p);assert.equal(r.sign,d>0n?1:d<0n?-1:0);counts[r.method]=(counts[r.method]??0)+1;
 }
 assert.equal(counts['exact-rational'],200);assert.equal(counts['Float64-enclosure'],800);
});
test('noncoplanar crossing, exact interval, permutation and separation',()=>{
 const r=intersect(a,b);assert.equal(r.dimension,1);assert.deepEqual(r.vertices.map(point),[[1,0,0],[1,2,0]]);
 assert.deepEqual(intersect(b,a).vertices.map(point),r.vertices.map(point));
 assert.equal(intersect(a,b.map(([x,y,z])=>[x+20,y,z])).dimension,-1);
 assert.equal(intersect(a,a.map(([x,y,z])=>[x,y,z+1])).dimension,-1);
});
test('coplanar area, edge, point and disjoint with overlapping AABB',()=>{
 assert.equal(intersect(a,[[1,1,0],[2,1,0],[1,2,0]]).dimension,2);
 const edge=intersect(a,[[0,0,0],[4,0,0],[0,-4,0]]);assert.equal(edge.dimension,1);assert.deepEqual(edge.vertices.map(point),[[0,0,0],[4,0,0]]);
 assert.equal(intersect(a,[[4,0,0],[5,0,0],[4,-1,0]]).dimension,0);
 assert.equal(intersect(a,[[3,3,0],[4,3,0],[3,4,0]]).dimension,-1);
});
test('reversed winding coplanar union retains provenance and source orientation',()=>{
 const r=compose({triangles:[input('a',a),input('b',a.slice().reverse())]});
 assert.equal(r.charts.length,1);assert.deepEqual(r.charts[0].exactChartArea,q(8n));
 assert.ok(r.charts[0].triangles.every(t=>t.sources.length===2));
 assert.deepEqual(r.charts[0].sources.map(s=>s.orientation),[1,-1]);
});
test('noncoplanar sheets share exact common refined seam',()=>{
 const r=compose({triangles:[input('a',a),input('b',b)]});
 assert.equal(r.charts.length,2);assert.equal(r.incidences.length,1);assert.equal(r.seamsConforming,true);
 assert.equal(r.seamChecks[0].status,'shared-edge-chain');assert.ok(r.work.insertions>0);
 assert.equal(r.edges.filter(e=>e.charts.length===2).length,r.seamChecks[0].edgeCounts[0]);
 assert.deepEqual(r,compose({triangles:[input('b',b),input('a',a)]}));
});
test('isolated noncoplanar contact inside a face is inserted',()=>{
 const r=compose({triangles:[input('a',a),input('b',[[1,1,0],[1,0,1],[1,2,1]])]});
 assert.equal(r.incidences[0].dimension,0);assert.equal(r.seamChecks[0].status,'shared-vertex');assert.equal(r.seamsConforming,true);
});
test('three intersecting planes share conforming chains, including common junction',()=>{
 const r=compose({triangles:[input('a',a),input('b',b),input('c',[[-1,1,-1],[3,1,-1],[1,1,2]])]});
 assert.equal(r.incidences.length,3);assert.ok(r.seamsConforming,JSON.stringify(r.seamChecks));
});
test('stratified parallel surfaces remain separate; no inferred solid',()=>{
 const r=compose({triangles:[input('a',a),input('b',a.map(([x,y,z])=>[x,y,z+2]))]});
 assert.equal(r.charts.length,2);assert.equal(r.incidences.length,0);assert.ok(r.edges.every(e=>e.charts.length===1));assert.equal(r.physicalEvaluation,'not-performed');
});
test('budgets, degeneracy and duplicate source identity are refused',()=>{
 assert.throws(()=>intersect(a,[[0,0,0],[1,0,0],[2,0,0]]),/degenerate/);
 assert.throws(()=>compose({triangles:[input('x',a),input('x',b)]}),/duplicate/);
 assert.throws(()=>compose({triangles:[input('a',a),input('b',b)],maxRefinementTests:1}),/budget/);
 assert.throws(()=>compose({triangles:[input('a',a),input('b',b)],maxOutputFacets:1}),/budget/);
});
test('selective public capability',async()=>{
 assert.equal(await loadCapability('geometry.composeExactSurfaceComplex'),compose);
});

test('metric projection retains seam vertices, source winding and explicit error budget',async()=>{
 const {projectExactSurfaceComplex:project}=await import('../src/geometry/exact-surface-complex.js');
 const m=compose({triangles:[input('a',a),input('b',b)]});
 const out=project(m,{maxErrorM:1e-12,orientation:'source'});
 assert.equal(out.positions.length/3,out.vertexKeys.length);assert.equal(out.indices.length/3,out.facetIds.length);
 assert.equal(new Set(out.facetIds).size,out.facetIds.length);
 const same=compose({triangles:[input('a',a),input('b',a.slice().reverse())]});
 assert.throws(()=>project(same,{maxErrorM:1e-12,orientation:'source'}),/conflicting source orientations/);
 assert.ok(project(same,{maxErrorM:1e-12,orientation:'canonical'}).indices.length);
 const fractional=compose({triangles:[input('a',a),input('b',[[1,-1,-1],[1,3,-1],[1,1,2]])]});
 assert.throws(()=>project(fractional,{maxErrorM:0,orientation:'source'}),/error budget/);
 assert.equal(await loadCapability('geometry.projectExactSurfaceComplex'),project);
});

test('geometric split and merge lineage conserves covered area without inferring identity',async()=>{
 const {relateExactSurfaceComplex:relate}=await import('../src/geometry/exact-surface-complex.js');
 const m=compose({triangles:[input('original',a)]});
 const n=compose({triangles:[input('left',[[0,0,0],[2,0,0],[0,4,0]]),input('right',[[2,0,0],[4,0,0],[0,4,0]])]});
 const r=relate(m,n);assert.ok(r.lineage.some(x=>x.classification==='split-overlap'));
 assert.ok(r.lineage.every(x=>x.uncovered.n===0n));
 const reverse=relate(n,m);assert.ok(reverse.lineage.some(x=>x.classification==='merge-overlap'));assert.ok(reverse.lineage.every(x=>x.uncovered.n===0n));
 const moved=relate(m,compose({triangles:[input('original',a.map(([x,y,z])=>[x,y,z+1]))]}));assert.equal(moved.relations.length,0);
 assert.ok(moved.lineage.every(x=>x.covered.n===0n));assert.match(moved.semantics,/no identity inference/);
 assert.equal(await loadCapability('geometry.relateExactSurfaceComplex'),relate);
});

test('LOCALITAS: differential assembly rebuilds only changed conservative components',async()=>{
 const {compileExactSurfaceAssembly:compile}=await import('../src/geometry/exact-surface-complex.js');
 const rows=Array.from({length:100},(_,i)=>input('f'+i,[[10*i,0,0],[10*i+1,0,0],[10*i,1,0]]));
 const a=compile({triangles:rows});assert.equal(a.components.length,100);
 const changed=rows.map((r,i)=>i===50?input(r.id,r.vertices.map(([x,y,z])=>[x,y,z+1])):r);
 const b=compile({triangles:changed,previous:a});assert.equal(b.work.recomputed,1);assert.equal(b.work.reused,99);
 assert.deepEqual(b.components,compile({triangles:changed}).components);
 assert.ok(b.components.filter(r=>r.sources[0]!=='f50').every(r=>a.components.find(x=>x.id===r.id).complex===r.complex));
 const merged=changed.map((r,i)=>i===50?input(r.id,[[510,0,0],[511,0,0],[510,1,0]]):r);
 const c=compile({triangles:merged,previous:b});assert.equal(c.components.length,99);
 assert.equal(c.delta.created.length,1);assert.equal(c.delta.removed.length,2);
 assert.equal(c.delta.predecessors.find(x=>x.id===c.delta.created[0]).previous.length,2);
 const d=compile({triangles:changed,previous:c});assert.equal(d.components.length,100);assert.equal(d.delta.created.length,2);
 assert.equal(d.delta.removed.length,1);
 const empty=compile({triangles:[],previous:d});assert.equal(empty.components.length,0);assert.equal(empty.delta.removed.length,100);
 assert.equal(await loadCapability('geometry.compileExactSurfaceAssembly'),compile);
});

test('exact volume between two fields on different subdivisions; positive and negative contributions',async()=>{
 const {integrateExactHeightDifference:integrate}=await import('../src/geometry/exact-surface-complex.js');
 const a=[input('a',[[0,0,0],[2,0,0],[2,2,0]]),input('b',[[0,0,0],[2,2,0],[0,2,0]])];
 const b=[input('c',[[0,0,-1],[2,0,1],[0,2,-1]]),input('d',[[2,0,1],[2,2,1],[0,2,-1]])];
 const r=integrate({before:a,after:b});
 assert.deepEqual(r.coverage.common,q(4n));assert.deepEqual(r.fillM3,q(1n));assert.deepEqual(r.cutM3,q(1n));assert.deepEqual(r.signedM3,q(0n));
 const reverse=integrate({before:b,after:a});assert.deepEqual(reverse.fillM3,r.cutM3);
 assert.throws(()=>integrate({before:a,after:b.slice(0,1)}),/coverage mismatch/);
 const partial=integrate({before:a,after:b.slice(0,1),requireSameCoverage:false});assert.deepEqual(partial.coverage.beforeOnly,q(2n));
 assert.throws(()=>integrate({before:a,after:[...b,input('other',[[0,0,10],[2,0,10],[0,2,10]])]}),/multivalued/);
 assert.equal(await loadCapability('geometry.integrateExactHeightDifference'),integrate);
});
