import test from 'node:test';
import assert from 'node:assert/strict';
import {admitExactConvexCell as admit,diagnoseExactConvexCell as diagnose,splitExactConvexCell as split,buildExactBoundary as boundary,intersectExactConvex as intersect,projectExactBoundary as project,projectExactConvexCell as projectCell} from '../src/geometry/exact-convex.js';
import {splitConvexCell,measureConvexCell} from '../src/form/convex-cells.js';
const cube=(id='a')=>({version:1,id,materialRef:{id:'stone',revision:1},vertices:[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]],faces:[[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]]});
const exact=(v,n,d=1n)=>assert.deepEqual(v,{n,d});
test('PORTUS diagnostic on native oblique FORM split, no implicit repair',()=>{
 const c=cube(),cut={normal:[1,2,3],offsetM:2.1},native=splitConvexCell(c,cut),before=structuredClone(native),ds=[native.negative,native.positive].map(diagnose);assert.deepEqual(native,before);assert.ok(ds.some(d=>d.admission==='rejected'&&d.maxPlanaritySquaredM2.n>0n));assert.ok(Math.abs(measureConvexCell(native.negative)+measureConvexCell(native.positive)-1)<1e-8);console.log('FORM oblique:',ds.map(d=>({admission:d.admission,maxPlaneDistanceM:Math.sqrt(Number(d.maxPlanaritySquaredM2.n)/Number(d.maxPlanaritySquaredM2.d))})));exact(diagnose(c).maxPlanaritySquaredM2,0n);
});
test('PORTUS exact oblique split: analytic tetrahedron, conservation and cap elimination',()=>{
 const h=admit(cube()),s=split(h,{normal:[1,2,3],offsetM:1});exact(s.negative.exactVolumeM3,1n,36n);exact(s.positive.exactVolumeM3,35n,36n);exact(s.afterM3,1n);assert.equal(s.negativeFaces.at(-1),null);assert.equal(s.positiveFaces.at(-1),null);assert.equal(intersect([s.negative,s.positive]).dimension,2);const b=boundary([s.negative,s.positive]);exact(b.exactVolumeM3,1n);assert.equal(b.topology.nonManifoldEdges,0);assert.equal(b.topology.nonManifoldVertices,0);assert.ok(b.faces.every(f=>!f.sources.some(x=>x.face===(x.cellId==='a:n'?s.negativeFaces.length:s.positiveFaces.length)-1)));assert.ok(project(b,{maxErrorM:1e-6}).indices.length>0);
});
test('PORTUS 24 exact oblique cuts, triangulated input and subsequent cut',()=>{
 const c=cube();c.faces=c.faces.flatMap(([a,b,c,d])=>[[a,b,c],[a,c,d]]);const h=admit(c);for(let i=0;i<24;i++){const s=split(h,{normal:[1,2+i%4,3],offsetM:.5+i%6*.25});exact(s.afterM3,1n);exact(boundary([s.negative,s.positive]).exactVolumeM3,1n);assert.equal(intersect([s.negative,s.positive]).dimension,2);}
 const a=split(h,{normal:[1,2,3],offsetM:2}),b=split(a.positive,{normal:[0,1,0],offsetM:.5});exact(boundary([a.negative,b.negative,b.positive]).exactVolumeM3,1n);
});
test('PORTUS tangent and exterior cuts preserve handle, invalid inputs rejected',()=>{
 const h=admit(cube());assert.equal(split(h,{normal:[1,0,0],offsetM:1}).negative,h);assert.equal(split(h,{normal:[1,0,0],offsetM:0}).positive,h);assert.throws(()=>split(h,{normal:[0,0,0],offsetM:0}),/zero plane/);assert.throws(()=>split({...h},{normal:[1,0,0],offsetM:0}));assert.throws(()=>split(h,{normal:[1,0,0],offsetM:Infinity}));
});
test('PORTUS Float64 convex projection is readmitted and retains face/material references',()=>{
 const h=admit(cube()),m=projectCell(h,{origin:[.5,.5,.5],maxErrorM:0});exact(m.maxCoordinateErrorM,0n);exact(m.projectedVolumeM3,1n);assert.equal(m.vertices.length,8);assert.equal(m.triangles.length,12);assert.ok(m.triangleSources.every(s=>s.length===1&&s[0].materialRef.id==='stone'));assert.deepEqual(m.origin,[.5,.5,.5]);
 const s=split(h,{normal:[1,2,3],offsetM:1});assert.throws(()=>projectCell(s.negative,{maxErrorM:0}),/error budget/);const t=projectCell(s.negative,{maxErrorM:1e-15});assert.equal(t.vertices.length,4);assert.equal(t.triangles.length,4);assert.ok(t.maxCoordinateErrorM.n>0n);assert.notDeepEqual(t.projectedVolumeM3,t.exactVolumeM3);assert.throws(()=>projectCell(boundary([h]),{maxErrorM:0}));
});
