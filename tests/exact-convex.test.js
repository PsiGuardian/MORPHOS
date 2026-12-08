import test from 'node:test';
import assert from 'node:assert/strict';
import {compileShape} from '../src/geometry/compiler.js';
import {MaterialRegistry} from '../src/materials/registry.js';
import {transform} from '../src/core/math.js';
import {admitCompiledBox,admitExactConvexCell,intersectExactConvex,measureExactUnion} from '../src/geometry/exact-convex.js';
const registry=new MaterialRegistry(),stone={id:'stone',revision:1},fiber={id:'fiber',revision:1};
for(const r of [stone,fiber])registry.register({schemaVersion:1,...r,physicalRef:null,provenance:{kind:'fixture',source:'ADMISSIO'}});
const node=(id,position,sizeM=[2,2,2],rotation=[0,0,0,1],scale=[1,1,1],materialRef=stone)=>({id,kind:'box',sizeM,parentId:'root',transform:transform(position,rotation,scale),materialRef});
function compile(nodes,rootTransform=transform()){const d={schemaVersion:1,designId:'admissio',revision:1,status:'candidate',rootNodeId:'root',nodes:[{id:'root',kind:'group',transform:rootTransform},...nodes],joints:[],sockets:[]};return compileShape(d,registry);}
const exact=(v,n,d=1n)=>assert.deepEqual(v,{n,d});
function boxes(nodes,budget=0,rootTransform=transform()){const c=compile(nodes,rootTransform);return nodes.map(n=>admitCompiledBox(n,c.parts.find(p=>p.nodeId===n.id),{maxErrorM:budget}));}
const tetra=(id='tet',o=[0,0,0])=>({version:1,id,materialRef:stone,vertices:[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(v=>v.map((x,i)=>x+o[i])),faces:[[0,2,1],[0,1,3],[0,3,2],[1,2,3]]});
test('ADMISSIO native compiler: overlap, touching, containment and material provenance',()=>{
 const a=node('a',[0,0,0]),b=node('b',[1,0,0],[2,2,2],[0,0,1,0],[1,1,1],fiber),hs=boxes([a,b]);exact(hs[0].exactVolumeM3,8n);exact(intersectExactConvex(hs).exactVolumeM3,4n);const u=measureExactUnion(hs);exact(u.exactVolumeM3,12n);assert.equal(u.materialM3,null);assert.deepEqual(u.materials.map(x=>x.materialRef),[stone,fiber]);assert.ok(intersectExactConvex(hs).faces.some(f=>f.sources.length===2));
 for(const [x,dim] of [[2,2],[3,-1]]){const h=boxes([a,node('b',[x,0,0])]);assert.equal(intersectExactConvex(h).dimension,dim);exact(measureExactUnion(h).exactVolumeM3,16n);}
 exact(measureExactUnion(boxes([a,node('b',[0,0,0],[1,1,1])])).exactVolumeM3,8n);
});
test('ADMISSIO transformed native box: rotation, nonuniform parent scale and exact error budget',()=>{
 const a=node('a',[.1,.2,.3],[1.3,1.1,.7],[0,0,Math.sin(.31),Math.cos(.31)],[1,.8,1.2]),root=transform([.2,.1,.4],[0,Math.sin(.23),0,Math.cos(.23)],[1.3,.7,1.1]),c=compile([a],root),p=c.parts[0];assert.throws(()=>admitCompiledBox(a,p,{maxErrorM:0}),/error budget/);
 const h=admitCompiledBox(a,p,{maxErrorM:1e-12});assert.ok(h.maxCoordinateErrorM.n>0n);assert.ok(Math.abs(Number(h.exactVolumeM3.n)/Number(h.exactVolumeM3.d)-p.volumeM3)<1e-12);exact(intersectExactConvex([h]).exactVolumeM3,h.exactVolumeM3.n,h.exactVolumeM3.d);
 const bad=structuredClone(p);bad.positions[0]+=.01;assert.throws(()=>admitCompiledBox(a,bad,{maxErrorM:1}),/mesh mismatch/);assert.throws(()=>admitCompiledBox(a,{...p,matrix:p.matrix.map((x,i)=>i%4===0&&i<12?0:x)},{maxErrorM:1}),/singular/);
});
test('ADMISSIO general native convex tetrahedra: exact rational intersections and union',()=>{
 const a=admitExactConvexCell(tetra('a')),b=admitExactConvexCell(tetra('b',[.5,0,0]));exact(a.exactVolumeM3,1n,6n);exact(intersectExactConvex([a,b]).exactVolumeM3,1n,48n);exact(measureExactUnion([a,b]).exactVolumeM3,5n,16n);exact(intersectExactConvex([b,a]).exactVolumeM3,1n,48n);
 for(const [o,dim] of [[[1,0,0],0],[[2,0,0],-1]])assert.equal(intersectExactConvex([a,admitExactConvexCell(tetra('c',o))]).dimension,dim);
});
test('ADMISSIO exact cell admission refuses open, inverted, nonplanar and forged cells',()=>{
 const c=tetra();assert.throws(()=>admitExactConvexCell({...c,faces:c.faces.slice(1)}));assert.throws(()=>admitExactConvexCell({...c,faces:c.faces.map(f=>f.slice().reverse())}),/inward/);const h=admitExactConvexCell(c);assert.throws(()=>intersectExactConvex([{...h}]));assert.throws(()=>measureExactUnion([h,h]));assert.throws(()=>{h.materialRef.id='other';});const r=intersectExactConvex([h]);r.faces[0].sources[0].materialRef.id='other';assert.equal(intersectExactConvex([h]).faces[0].sources[0].materialRef.id,'stone');
});
test('ADMISSIO 125 dyadic placements compared with independent interval oracle',()=>{
 const a=node('a',[0,0,0],[1,1,1]);for(const x of [-1,-.5,0,.5,1])for(const y of [-1,-.5,0,.5,1])for(const z of [-1,-.5,0,.5,1]){const hs=boxes([a,node('b',[x,y,z],[1,1,1])]),numerator=BigInt(Math.round(8*(1-Math.abs(x))*(1-Math.abs(y))*(1-Math.abs(z)))),v=intersectExactConvex(hs).exactVolumeM3;assert.equal(v.n*8n,numerator*v.d);}
});
test('ADMISSIO exact narrow overlap and triple union',()=>{
 const hs=boxes([node('a',[0,0,0],[1,1,1]),node('b',[1-2**-52,0,0],[1,1,1])]);exact(intersectExactConvex(hs).exactVolumeM3,1n,2n**52n);
 exact(measureExactUnion(boxes([node('a',[0,0,0]),node('b',[.5,0,0]),node('c',[1,0,0])])).exactVolumeM3,12n);
});
test('ADMISSIO polyhedral quadrilateral certification and four-way union',()=>{
 const cube={version:1,id:'cube',materialRef:stone,vertices:[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]],faces:[[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]]};
 exact(admitExactConvexCell(cube).exactVolumeM3,1n);const bad=structuredClone(cube);bad.vertices[6][2]+=2**-52;assert.throws(()=>admitExactConvexCell(bad),/nonplanar|nonconvex/);
 const a=admitExactConvexCell(cube),b=admitExactConvexCell({...cube,id:'other',vertices:cube.vertices.map(([x,y,z])=>[x+1,y+1,z])});assert.equal(intersectExactConvex([a,b]).dimension,1);
 const hs=boxes([0,.25,.5,.75].map((x,i)=>node('b'+i,[x,0,0],[1,1,1])));exact(measureExactUnion(hs).exactVolumeM3,7n,4n);assert.throws(()=>measureExactUnion([...hs,a]));
});
