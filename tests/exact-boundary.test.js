import test from 'node:test';
import assert from 'node:assert/strict';
import {admitExactConvexCell as admit,buildExactBoundary as boundary,measureExactUnion as union,projectExactBoundary as project} from '../src/geometry/exact-convex.js';
import {splitConvexCell,fragmentConvexCell,measureConvexCell,convexCellFromPart,subtractConvexRegion} from '../src/form/convex-cells.js';
import {compileShape} from '../src/geometry/compiler.js';
import {MaterialRegistry} from '../src/materials/registry.js';
import {transform} from '../src/core/math.js';
const stone={id:'stone',revision:1},fiber={id:'fiber',revision:1};
const cube=(id,o=[0,0,0],l=[1,1,1],materialRef=stone)=>({version:1,id,materialRef,vertices:[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]].map(v=>v.map((x,i)=>o[i]+x*l[i])),faces:[[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]]});
const exact=(v,n,d=1n)=>assert.deepEqual(v,{n,d});
const evaluate=(cs,n,d=1n)=>{const hs=cs.map(admit),b=boundary(hs);exact(b.exactVolumeM3,n,d);if(hs.length<=4)assert.deepEqual(b.exactVolumeM3,union(hs).exactVolumeM3);return b;};
test('FINITIO exact union boundary: overlap, adjacency, inclusion, separation',()=>{
 for(const [x,n,d] of [[0,1n,1n],[.5,3n,2n],[1,2n,1n],[2,2n,1n]]){const b=evaluate([cube('a'),cube('b',[x,0,0])],n,d);assert.equal(b.topology.nonManifoldEdges,0);assert.equal(b.topology.euler,x===2?4:2);if(x===0)assert.ok(b.faces.every(f=>f.sources.length===2));}
 const b=evaluate([cube('a'),cube('b',[.25,.25,.25],[.5,.5,.5])],1n);assert.ok(b.faces.every(f=>f.owner==='a'));
});
test('FINITIO exact provenance of coplanar triangulated source facets',()=>{
 const a=cube('a'),b=cube('b',[0,0,0],[1,1,1],fiber);b.faces=b.faces.flatMap(([i,j,k,l])=>[[i,j,k],[i,k,l]]);const r=evaluate([a,b],1n);assert.equal(r.faces.length,12);assert.ok(r.faces.every(f=>f.sources.length===2&&f.sources[0].materialRef.id==='stone'&&f.sources[1].materialRef.id==='fiber'));assert.equal(new Set(r.faces.map(f=>f.sources[1].face)).size,12);
});
test('FINITIO native FORM partition removes cut caps and preserves exact volume',()=>{
 const c=cube('a',[0,0,0],[2,2,2]),s=splitConvexCell(c,{normal:[1,0,0],offsetM:.5});assert.equal(measureConvexCell(s.negative),2);assert.equal(measureConvexCell(s.positive),6);const b=evaluate([s.negative,s.positive],8n);assert.ok(b.faces.every(f=>!f.vertexKeys.every(k=>{const [x,,,d]=k.split(',').map(BigInt);return 2n*x===d;})));assert.equal(b.topology.euler,2);
 const t=fragmentConvexCell(c,[{normal:[1,0,0],offsetM:1},{normal:[0,1,0],offsetM:1}]);assert.equal(t.cells.length,4);evaluate(t.cells,8n);
});
test('FINITIO enclosed cavity, face contact and edge-only singularity',()=>{
 const lengths=[[3,3,1],[3,3,1],[3,1,1],[3,1,1],[1,1,1],[1,1,1]],origins=[[0,0,0],[0,0,2],[0,0,1],[0,2,1],[0,1,1],[2,1,1]],b=evaluate(lengths.map((l,i)=>cube('c'+i,origins[i],l)),26n);assert.equal(b.topology.euler,4);assert.equal(b.topology.nonManifoldEdges,0);const m=project(b,{maxErrorM:0});let volume=0;for(let i=0;i<m.indices.length;i+=3){const [a,b,c]=[0,1,2].map(j=>Array.from(m.positions.slice(m.indices[i+j]*3,m.indices[i+j]*3+3)));volume+=(a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;}assert.ok(Math.abs(volume-26)<1e-10);
 assert.ok(evaluate([cube('a'),cube('b',[1,1,0])],2n).topology.nonManifoldEdges>0);const point=evaluate([cube('a'),cube('b',[1,1,1])],2n);assert.equal(point.topology.nonManifoldEdges,0);assert.equal(point.topology.nonManifoldVertices,1);
});
test('FINITIO 24 oblique unions and tetrahedra compared to inclusion-exclusion',()=>{
 const tetra={version:1,id:'tet',materialRef:stone,vertices:[[0,0,0],[1,0,0],[0,1,0],[0,0,1]],faces:[[0,2,1],[0,1,3],[0,3,2],[1,2,3]]};evaluate([tetra,{...tetra,id:'b',vertices:tetra.vertices.map(([x,y,z])=>[x+.5,y,z])}],5n,16n);
 for(let i=0;i<24;i++){const a=cube('a'),b=cube('b',[(i%4-1)/4,.25,.25]),c=cube('c',[.5,(i%3-1)/4,-.25]);b.vertices=b.vertices.map(([x,y,z])=>[x+(i%5-2)/4*z,y,z]);c.vertices=c.vertices.map(([x,y,z])=>[x,y+(i%4-2)/4*z,z]);const hs=[a,b,c].map(admit);const r=boundary(hs);assert.deepEqual(r.exactVolumeM3,union(hs).exactVolumeM3);assert.deepEqual(r.faces,boundary(hs,null,{reference:true}).faces);}
});
test('FINITIO incremental old/new neighbors, detached result, and JSON delta replay',()=>{
 const hs=Array.from({length:16},(_,i)=>admit(cube('c'+i,[i,0,0]))),a=boundary(hs),receiver=new Map(a.delta.owners.map(r=>[r.id,r.faces]));const next=hs.map((h,i)=>i===15?admit(cube('c15',[15,.25,0])):h),b=boundary(next,a),full=boundary(next);assert.equal(b.work.recomputed,2);assert.equal(b.work.stitched,3);assert.deepEqual(b.faces,full.faces);assert.deepEqual(b.faces,boundary(next,null,{reference:true}).faces);assert.deepEqual(b.exactVolumeM3,full.exactVolumeM3);for(const r of JSON.parse(JSON.stringify(b.delta)).owners)receiver.set(r.id,r.faces);assert.deepEqual([...receiver.values()].flat(),b.faces);assert.ok(b.delta.owners.length<16);assert.equal(boundary(next,b).delta.owners.length,0);a.faces.length=0;assert.deepEqual(boundary(next,a).faces,full.faces);assert.throws(()=>boundary(next.slice(1),a),/IDs changed/);
});
test('FINITIO Float32 exact budget, reference frame and collision rejection',()=>{
 const c=cube('a',[2**40,0,0]),b=boundary([admit(c)]);assert.throws(()=>project(b,{maxErrorM:1}),/collision/);const m=project(b,{origin:[2**40,0,0],maxErrorM:0});exact(m.maxCoordinateErrorM,0n);assert.equal(m.indices.length,36);assert.ok(m.triangleSources.every(s=>s.length===1));
 const d=boundary([admit(cube('a',[1+2**-24,0,0]))]);assert.throws(()=>project(d,{maxErrorM:0}),/error budget/);exact(project(d,{maxErrorM:2**-24}).maxCoordinateErrorM,1n,2n**24n);
});
test('FINITIO native compiler -> FORM cells -> subtraction of enclosed cavity',()=>{
 const registry=new MaterialRegistry();registry.register({schemaVersion:1,...stone,physicalRef:null,provenance:{kind:'fixture',source:'FINITIO'}});
 const node={id:'a',kind:'box',sizeM:[3,3,3],parentId:'root',transform:transform([1.5,1.5,1.5]),materialRef:stone},design={schemaVersion:1,designId:'finitio',revision:1,status:'candidate',rootNodeId:'root',nodes:[{id:'root',kind:'group',transform:transform()},node],joints:[],sockets:[]};
 const part=compileShape(design,registry).parts[0],cell=convexCellFromPart(part);assert.equal(cell.faces.length,12);exact(admit(cell).exactVolumeM3,27n);
 const cut=subtractConvexRegion(cell,[{normal:[-1,0,0],offsetM:-1},{normal:[1,0,0],offsetM:2},{normal:[0,-1,0],offsetM:-1},{normal:[0,1,0],offsetM:2},{normal:[0,0,-1],offsetM:-1},{normal:[0,0,1],offsetM:2}]);assert.equal(cut.cells.length,6);
 const b=evaluate(cut.cells,26n);assert.equal(b.topology.euler,4);assert.equal(b.topology.nonManifoldVertices,0);assert.equal(project(b,{maxErrorM:1e-6}).triangleSources.length>0,true);
});
test('FINITIO moving domain invalidates old and new neighbors, no hidden owner residue',()=>{
 const hs=[admit(cube('a')),admit(cube('b',[.5,0,0])),admit(cube('c',[3,0,0])),admit(cube('d',[9,0,0]))],a=boundary(hs),next=[hs[0],admit(cube('b',[3,0,0])),hs[2],hs[3]],b=boundary(next,a);assert.equal(b.work.recomputed,3);assert.equal(b.work.stitched,3);assert.deepEqual(b.faces,boundary(next,null,{reference:true}).faces);assert.equal(b.delta.owners.some(r=>r.id==='c'&&r.faces.length===0),true);assert.equal(b.delta.owners.some(r=>r.id==='d'),false);exact(b.exactVolumeM3,3n);
});

test('COMPOSITIO: open sheet through solid, exact projected partition and no fictitious material',async()=>{
 const {classifyExactSheetAgainstSolids:classify}=await import('../src/geometry/exact-convex.js');
 const b=boundary([admit(cube('a'))]),r=classify(b,[[-1,-1,.5],[3,-1,.5],[-1,3,.5]]);
 exact(r.exactProjectedArea,8n);exact(r.totals.interior,1n);exact(r.totals.outside,7n);exact(r.totals['exposed-boundary'],0n);
 assert.equal(r.physicalEvaluation,'not-performed');assert.ok(r.fragments.every(x=>x.classification!=='interior'||x.positiveCells[0]==='a'&&x.negativeCells[0]==='a'));
 assert.throws(()=>classify(b,[[-1,-1,.5],[3,-1,.5],[-1,3,.5]],{maxFragments:1}),/budget/);
});
test('COMPOSITIO: two-sided occupied internal interface vs exposed face',async()=>{
 const {classifyExactSheetAgainstSolids:classify}=await import('../src/geometry/exact-convex.js');
 const b=boundary([admit(cube('a')),admit(cube('b',[1,0,0]))]),r=classify(b,[[1,0,0],[1,1,0],[1,0,1]]);
 exact(r.totals.interior,1n,2n);exact(r.totals['exposed-boundary'],0n);
 assert.deepEqual(r.fragments[0].positiveCells,['b']);assert.deepEqual(r.fragments[0].negativeCells,['a']);
 const e=classify(b,[[0,0,0],[0,1,0],[0,0,1]]);
 exact(e.totals['exposed-boundary'],1n,2n);assert.deepEqual(e.fragments[0].positiveCells,['a']);assert.deepEqual(e.fragments[0].negativeCells,[]);
});
