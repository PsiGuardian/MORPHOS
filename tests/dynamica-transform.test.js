import test from 'node:test';
import assert from 'node:assert/strict';
import {composeExactSurfaceComplex as compose,transformExactSurfaceComplex as transform,projectExactSurfaceComplex as project} from '../src/geometry/exact-surface-complex.js';
import {rational as q} from '../src/geometry/exact-rational.js';
import {loadCapability} from '../plugin.js';
const a=[[0,0,0],[4,0,0],[0,4,0]],b=[[1,-1,-1],[1,3,-1],[1,1,1]];
const source=()=>compose({triangles:[{id:'a',vertices:a},{id:'b',vertices:b}]});
const I=[[1,0,0],[0,1,0],[0,0,1]];
const R=[[0,0,1],[0,1,0],[-1,0,0]];
const inverse=[[0,0,-1],[0,1,0],[1,0,0]];
const point=p=>p.map(x=>Number(x.n)/Number(x.d));
const keys=x=>x.vertices.map(v=>v.id).sort();
test('common rotation and translation transport exact seams, incidence and all lineage',()=>{
 const x=source(),r=transform(x,{matrix:R,translation:[2,3,4]}),y=r.complex;
 assert.deepEqual(r.determinant,q(1n));assert.equal(y.seamsConforming,true);
 assert.equal(y.vertices.length,x.vertices.length);assert.equal(y.edges.length,x.edges.length);
 assert.equal(y.edges.filter(e=>e.charts.length===2).length,x.edges.filter(e=>e.charts.length===2).length);
 assert.equal(r.facetLineage.length,x.work.outputFacets);assert.equal(r.vertexLineage.length,x.vertices.length);
 assert.equal(r.edgeLineage.length,x.edges.length);assert.equal(r.chartLineage.length,x.charts.length);
 const old=new Map(x.vertices.map(v=>[v.id,point(v.coordinates)])),next=new Map(y.vertices.map(v=>[v.id,point(v.coordinates)]));
 for(const l of r.vertexLineage){const [x,y,z]=old.get(l.before);assert.deepEqual(next.get(l.after),[z+2,y+3,4-x]);}
 assert.ok(project(y,{maxErrorM:1e-12,orientation:'source'}).indices.length);
});
test('inverse affine roundtrip preserves exact coordinate and edge keys',()=>{
 const x=source(),y=transform(x,{matrix:R,translation:[2,3,4]}).complex;
 const z=transform(y,{matrix:inverse,translation:[4,-3,-2]}).complex;
 assert.deepEqual(keys(z),keys(x));assert.deepEqual(z.edges.map(e=>e.id).sort(),x.edges.map(e=>e.id).sort());
});
test('reflection and shear preserve source winding after chart switch',()=>{
 const x=compose({triangles:[{id:'a',vertices:a}]});
 const r=transform(x,{matrix:[[-1,0,0],[0,1,0],[0,0,2]]});
 assert.deepEqual(r.determinant,q(-2n));assert.deepEqual(r.complex.charts[0].exactChartArea,q(8n));
 const out=project(r.complex,{maxErrorM:0,orientation:'source'});
 for(let i=0;i<out.indices.length;i+=3){const [a,b,c]=Array.from(out.indices.slice(i,i+3),k=>Array.from(out.positions.slice(3*k,3*k+3)));assert.ok((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])<0);}
 const shear=transform(source(),{matrix:[[1,.5,0],[0,1,.25],[0,0,1]]});
 assert.equal(shear.complex.seamsConforming,true);assert.ok(project(shear.complex,{maxErrorM:1e-12,orientation:'source'}).indices.length);
});
test('singular affine maps, numeric and work limits refuse atomically',()=>{
 const x=source(),before=keys(x);
 assert.throws(()=>transform(x,{matrix:[[1,0,0],[0,1,0],[0,0,0]]}),/singular/);
 assert.throws(()=>transform(x,{matrix:I,maxVertices:1}),/budget/);
 assert.throws(()=>transform(x,{matrix:[[Number.MIN_VALUE,0,0],[0,1,0],[0,0,1]],maxRationalBits:128}),/budget/);
 assert.deepEqual(keys(x),before);
});
test('exact independent re-composition agrees on transformed incidence endpoints',async()=>{
 const x=source(),map=([x,y,z])=>[z+2,y+3,4-x],y=transform(x,{matrix:R,translation:[2,3,4]}).complex;
 const ref=compose({triangles:[{id:'a',vertices:a.map(map)},{id:'b',vertices:b.map(map)}]});
 const coord=r=>r.incidences.map(i=>i.vertices.map(point).sort()).sort();
 assert.deepEqual(coord(y),coord(ref));assert.equal(await loadCapability('geometry.transformExactSurfaceComplex'),transform);
});
