// ADMISSIO — rational predicates derived from ORIGO INTERSECTIO (d4c33a16).
// Metric geometry only; no physical material or inventory evaluation.
import {add,sub,mul,cross,point} from '../core/math.js';
import {id,ref,requireThat as check} from '../core/validation.js';
import {primitive} from './primitives.js';
import {abs,gcd,rational,plus,minus,times,binary,binaryRound,compareRational} from "./exact-rational.js";
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0n),axes=[0,1,2];
function homogeneous(n,d=1n){check(d!==0n,'zero homogeneous denominator');if(d<0n){n=mul(n,-1n);d=-d;}const g=[...n,d].reduce(gcd,0n);return {n:n.map(x=>x/g),d:d/g};}
function pack(q){const d=q.reduce((a,b)=>a*b.d,1n);return homogeneous(q.map(x=>x.n*(d/x.d)),d);}
const key=v=>[...v.n,v.d].join(','),diff=(a,b)=>sub(mul(a.n,b.d),mul(b.n,a.d)),evalPlane=(h,v)=>dot(h.n,v.n)-h.h*v.d;
function plane(n,h){const g=[...n,h].reduce(gcd,0n);check(n.some(x=>x!==0n),'zero plane');return {n:n.map(x=>x/g),h:h/g};}
const planeKey=h=>[...h.n,h.h].join(',');
function vertex(a,b,c){const bc=cross(b.n,c.n),ca=cross(c.n,a.n),ab=cross(a.n,b.n),d=dot(a.n,bc);return d?homogeneous(add(add(mul(bc,a.h),mul(ca,b.h)),mul(ab,c.h)),d):null;}
const cmp=(a,b,k)=>{const x=a.n[k]*b.d-b.n[k]*a.d;return x<0n?-1:x>0n?1:0;};
function hull(vertices,indices,normal){const k=axes.reduce((i,j)=>abs(normal[j])>abs(normal[i])?j:i,0),x=(k+1)%3,y=(k+2)%3,ids=indices.slice().sort((i,j)=>cmp(vertices[i],vertices[j],x)||cmp(vertices[i],vertices[j],y));
 const turn=(i,j,l)=>{const a=diff(vertices[j],vertices[i]),b=diff(vertices[l],vertices[i]);return a[x]*b[y]-a[y]*b[x];};
 function chain(list){const out=[];for(const i of list){while(out.length>=2&&turn(out.at(-2),out.at(-1),i)<=0n)out.pop();out.push(i);}return out;}
 const out=chain(ids).slice(0,-1).concat(chain(ids.slice().reverse()).slice(0,-1));return normal[k]<0n?out.reverse():out;
}
function signedVolume(v,faces){let six=rational(0n);for(const f of faces){const a=v[f[0]];for(let i=1;i+1<f.length;i++){const b=v[f[i]],c=v[f[i+1]];six=plus(six,rational(dot(a.n,cross(b.n,c.n)),a.d*b.d*c.d));}}return rational(six.n,6n*six.d);}
function intersect(cells){const map=new Map();for(const c of cells)for(const h of c.planes){const k=planeKey(h);if(!map.has(k))map.set(k,{...h,sources:[]});map.get(k).sources.push(...h.sources);}
 const hs=[...map.values()],vs=new Map();check(hs.length<=32,'exact intersection plane budget');
 for(let i=0;i<hs.length;i++)for(let j=i+1;j<hs.length;j++)for(let k=j+1;k<hs.length;k++){const v=vertex(hs[i],hs[j],hs[k]);if(v&&hs.every(h=>evalPlane(h,v)<=0n))vs.set(key(v),v);}
 const vertices=[...vs.values()],faces=[];for(const h of hs){const ids=vertices.map((v,i)=>evalPlane(h,v)===0n?i:-1).filter(i=>i>=0);if(ids.length>=3){const f=hull(vertices,ids,h.n);if(f.length>=3)faces.push({indices:f,sources:h.sources});}}
 const exactVolumeM3=signedVolume(vertices,faces.map(f=>f.indices));check(exactVolumeM3.n>=0n,'inconsistent exact boundary');const dimension=exactVolumeM3.n>0n?3:faces.length?2:vertices.length>1?1:vertices.length?0:-1;
 return {dimension,exactVolumeM3,vertexKeys:vertices.map(key),faces,physicalEvaluation:'not-performed'};
}
// Admission handles are opaque and immutable; internal planes cannot be altered by callers.
const admitted=new WeakMap();
function admit(cellId,materialRef,v,faces,error){id(cellId);ref(materialRef);check(v.length>=4&&v.length<=64&&new Set(v.map(key)).size===v.length&&faces.length>=4&&faces.length<=128,'exact cell budget or duplicate vertex');
 const planes=new Map(),edges=new Map(),used=new Set(),facets=[];for(const [face,f] of faces.entries()){
  check(Array.isArray(f)&&f.length>=3&&f.length<=64&&new Set(f).size===f.length&&f.every(i=>Number.isSafeInteger(i)&&i>=0&&i<v.length),'invalid exact face');const a=v[f[0]],p=f.map(i=>v[i]);let n;for(let i=1;i+1<p.length;i++){n=cross(diff(p[i],a),diff(p[i+1],a));if(n.some(x=>x!==0n))break;}check(n&&n.some(x=>x!==0n),'degenerate exact face');const h=plane(mul(n,a.d),dot(n,a.n));
  check(p.every(w=>evalPlane(h,w)===0n)&&v.every(w=>evalPlane(h,w)<=0n)&&v.some(w=>evalPlane(h,w)<0n),'nonplanar, nonconvex or inward exact face');
  for(let i=0;i<f.length;i++){const u=f[i],w=f[(i+1)%f.length],k=u<w?u+':'+w:w+':'+u,r=edges.get(k)??{count:0,balance:0};r.count++;r.balance+=u<w?1:-1;edges.set(k,r);used.add(u);check(p.every(q=>dot(n,cross(diff(v[w],v[u]),diff(q,v[u])))>=0n),'nonconvex exact face contour');}
  const k=planeKey(h);if(!planes.has(k))planes.set(k,{...h,sources:[]});const source={cellId,face,materialRef:{...materialRef}};planes.get(k).sources.push(source);facets.push({plane:h,vertices:p,source});
 }
 check(used.size===v.length&&[...edges.values()].every(r=>r.count===2&&r.balance===0)&&v.length-edges.size+faces.length===2,'invalid closed exact cell');
 check(planes.size<=32,'exact cell plane budget');const cell={id:cellId,planes:[...planes.values()],facets,vertices:v},poly=intersect([cell]),volume=signedVolume(v,faces);
 check(poly.dimension===3&&volume.n>0n&&poly.exactVolumeM3.n*volume.d===volume.n*poly.exactVolumeM3.d&&poly.vertexKeys.every(k=>v.some(w=>key(w)===k)),'exact cell reconstruction mismatch');
 const handle=Object.freeze({id:cellId,materialRef:Object.freeze({...materialRef}),exactVolumeM3:Object.freeze(volume),maxCoordinateErrorM:Object.freeze(error)});admitted.set(handle,cell);return handle;
}
// Native convex-cell coordinates are taken literally as dyadic rationals.
export function admitExactConvexCell(cell){check(cell?.version===1&&Array.isArray(cell.vertices)&&cell.vertices.length<=64&&Array.isArray(cell.faces),'invalid native convex cell');const v=cell.vertices.map(p=>{check(Array.isArray(p)&&p.length===3,'invalid vertex');return pack(p.map(binary));});return admit(cell.id,cell.materialRef,v,cell.faces,rational(0n));}
// Exact affine image of a declared box, not the hull of its rounded mesh.
export function admitCompiledBox(node,part,{maxErrorM}={}){
 check(node?.kind==='box'&&node.id===part?.nodeId&&Array.isArray(node.sizeM)&&node.sizeM.length===3&&node.sizeM.every(x=>Number.isFinite(x)&&x>0)&&Number.isFinite(maxErrorM)&&maxErrorM>=0,'declared box and error budget required');
 const m=part.matrix;check(Array.isArray(m)&&m.length===16&&m.every(Number.isFinite)&&m.slice(12).every((x,i)=>x===[0,0,0,1][i]),'invalid affine matrix');
 const mesh=primitive(node);check(Array.isArray(part.positions)&&Array.isArray(part.indices)&&part.positions.length===mesh.positions.length&&part.indices.length===mesh.indices.length&&part.positions.every((x,i)=>x===mesh.positions[i])&&part.indices.every((x,i)=>x===mesh.indices[i]),'compiled box mesh mismatch');
 const a=m.map(binary),half=node.sizeM.map(x=>x/2);check(half.every(x=>x>0),'box extent underflow');let error=rational(0n),limit=binary(maxErrorM);
 const corners=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]].map(sign=>{
  const p=sign.map((s,i)=>s*half[i]),q=p.map(binary),rounded=point(m,p),exact=axes.map(i=>q.reduce((s,v,j)=>plus(s,times(a[4*i+j],v)),a[4*i+3]));
  for(let i=0;i<3;i++){const r=minus(exact[i],binary(rounded[i])),e=rational(abs(r.n),r.d);check(e.n*limit.d<=limit.n*e.d,'affine projection error budget');if(e.n*error.d>error.n*e.d)error=e;}return pack(exact);
 });
 const determinant=dot(diff(corners[1],corners[0]),cross(diff(corners[3],corners[0]),diff(corners[4],corners[0])));check(determinant!==0n,'singular affine box');
 const faces=[[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]].map(f=>determinant<0n?f.slice().reverse():f);
 return admit(node.id,part.materialRef,corners,faces,error);
}
function cells(handles){check(Array.isArray(handles)&&handles.length>=1&&handles.length<=4&&handles.every(h=>admitted.has(h))&&new Set(handles.map(h=>h.id)).size===handles.length,'one to four distinct admitted cells required');return handles.map(h=>admitted.get(h));}
export function intersectExactConvex(handles){return structuredClone(intersect(cells(handles)));}
export function measureExactUnion(handles){const cs=cells(handles);let total=rational(0n);for(let mask=1;mask<2**cs.length;mask++){const subset=cs.filter((_,i)=>mask&(1<<i)),v=intersect(subset).exactVolumeM3;total=subset.length%2?plus(total,v):minus(total,v);}return {exactVolumeM3:total,materials:handles.map(h=>({cellId:h.id,materialRef:{...h.materialRef}})),materialM3:null,physicalEvaluation:'not-performed'};}

// FINITIO: exposed boundary of admitted convex cells, with face-level provenance.
function cutPolygon(poly,h){
 const signs=poly.map(v=>evalPlane(h,v));if(!signs.some(s=>s>0n)||!signs.some(s=>s<0n))return [poly];
 const neg=[],pos=[];for(let i=0;i<poly.length;i++){
  const j=(i+1)%poly.length,a=poly[i],b=poly[j],sa=signs[i],sb=signs[j];if(sa<=0n)neg.push(a);if(sa>=0n)pos.push(a);
  if(sa*sb<0n){const v=homogeneous(sub(mul(b.n,sa),mul(a.n,sb)),sa*b.d-sb*a.d);neg.push(v);pos.push(v);}
 }return [neg,pos];
}
const sample=poly=>homogeneous(poly.reduce((n,v)=>add(n,v.n),[0n,0n,0n]),poly.reduce((d,v)=>d+v.d,0n));
function edgePlanes(f){return f.vertices.map((a,i)=>{const b=f.vertices[(i+1)%f.vertices.length],n=cross(diff(b,a),f.plane.n);return plane(mul(n,a.d),dot(n,a.n));});}
function bounds(c){return {lo:axes.map(k=>c.vertices.reduce((a,b)=>cmp(a,b,k)<=0?a:b)),hi:axes.map(k=>c.vertices.reduce((a,b)=>cmp(a,b,k)>=0?a:b))};}
// Persistent rational AABB tree, adapted from ORIGO LOCALITAS; no shared dyadic scale required.
const overlapBox=(a,b)=>axes.every(k=>cmp(a.hi[k],b.lo[k],k)>=0&&cmp(b.hi[k],a.lo[k],k)>=0);
function bvhBranch(left,right){return {left,right,lo:axes.map(k=>cmp(left.lo[k],right.lo[k],k)<=0?left.lo[k]:right.lo[k]),hi:axes.map(k=>cmp(left.hi[k],right.hi[k],k)>=0?left.hi[k]:right.hi[k])};}
function queryBoxes(root,box){const ids=[],todo=[root];let visited=0;while(todo.length){const n=todo.pop();visited++;if(!overlapBox(n,box))continue;if(n.id!==undefined)ids.push(n.id);else todo.push(n.right,n.left);}return {ids,visited};}
function neighborhood(cs,old,changed){
 const byId=new Map(cs.map(c=>[c.id,c])),paths=old?.index.paths??new Map();let root=old?.index.root,rebuilt=0,comparisons=0;
 function build(bs,path=''){rebuilt++;if(bs.length===1){paths.set(bs[0].id,path);return bs[0];}const axis=path.length%3;bs.sort((a,b)=>cmp(a.lo[axis],b.lo[axis],axis));const m=Math.floor(bs.length/2);return bvhBranch(build(bs.slice(0,m),path+'0'),build(bs.slice(m),path+'1'));}
 function put(n,path,i,leaf){rebuilt++;if(i===path.length)return leaf;return path[i]==='0'?bvhBranch(put(n.left,path,i+1,leaf),n.right):bvhBranch(n.left,put(n.right,path,i+1,leaf));}
 const boxes=new Map(changed.map(id=>[id,{id,...bounds(byId.get(id))}]));
 if(!root)root=build([...boxes.values()]);else for(const [id,b] of boxes)root=put(root,paths.get(id),0,b);
 const dirty=new Set(changed),neighbors=new Map(cs.map(c=>[c.id,new Set([...(old?.neighbors.get(c.id)??[])].filter(n=>!dirty.has(c.id)&&!dirty.has(n)))]));
 for(const [id,b] of boxes){const q=queryBoxes(root,b);comparisons+=q.visited;for(const n of q.ids)if(n!==id){neighbors.get(id).add(n);neighbors.get(n).add(id);}}
 return {neighbors,pairs:[...neighbors.values()].reduce((s,n)=>s+n.size,0)/2,comparisons,index:{root,paths},rebuilt};
}
function exposedFragments(c,neighbors){const out=[];for(const f of c.facets){const h=f.plane,k=planeKey(h),cuts=new Map(),coplanar=new Map();
  for(const b of neighbors){for(const p of b.planes)cuts.set(planeKey(p),p);const fs=b.facets.filter(g=>planeKey(g.plane)===k).map(g=>({source:g.source,edges:edgePlanes(g)}));coplanar.set(b.id,fs);for(const g of fs)for(const p of g.edges)cuts.set(planeKey(p),p);}
  let polys=[f.vertices];for(const p of cuts.values()){polys=polys.flatMap(poly=>cutPolygon(poly,p));check(polys.length<=4096,'exact boundary fragment budget');}
  for(const poly of polys){const q=sample(poly),sources=[f.source];let exposed=true;
   for(const b of neighbors){const signs=b.planes.map(p=>evalPlane(p,q));if(signs.some(s=>s>0n))continue;const active=b.planes.filter((_,i)=>signs[i]===0n);
    if(!active.length||active.some(p=>dot(p.n,h.n)<0n)||b.id<c.id){exposed=false;break;}
    check(active.every(p=>planeKey(p)===k),'unpartitioned exposed fragment');const covering=coplanar.get(b.id).filter(g=>g.edges.every(p=>evalPlane(p,q)<=0n));check(covering.length===1,'ambiguous source face coverage');sources.push(covering[0].source);
   }
   if(exposed)out.push({owner:c.id,sourceFace:f.source.face,vertices:poly,sources:sources.sort((a,b)=>a.cellId<b.cellId?-1:a.cellId>b.cellId?1:a.face-b.face)});
  }
 }return out;}
// Any raw vertex subdividing an edge lies in both owners' closed AABBs.
function stitchOwner(fragments,candidates){
 const vs=[...new Map(candidates.flatMap(f=>f.vertices.map(v=>[key(v),v]))).values()];
 check(fragments.reduce((s,f)=>s+f.vertices.length,0)*vs.length<=10000000,'exact boundary stitching budget');
 return fragments.map(f=>{const contour=[];for(let i=0;i<f.vertices.length;i++){const a=f.vertices[i],b=f.vertices[(i+1)%f.vertices.length],d=diff(b,a),k=axes.find(k=>d[k]!==0n);check(k!==undefined,'zero length edge');const order=cmp(a,b,k),mid=vs.filter(w=>cmp(a,w,k)===order&&cmp(w,b,k)===order&&cross(d,diff(w,a)).every(x=>x===0n));mid.sort((a,b)=>-order*cmp(a,b,k));contour.push(a,...mid);}
  return {owner:f.owner,sourceFace:f.sourceFace,vertexKeys:contour.map(key),sources:f.sources};});
}
function boundaryAudit(fragments,faces){const edges=new Map(),links=new Map();let volume=rational(0n);
 for(const f of fragments)volume=plus(volume,signedVolume(f.vertices,[f.vertices.map((_,i)=>i)]));
 for(const f of faces){const ks=f.vertexKeys;for(let i=0;i<ks.length;i++){const a=ks[i],b=ks[(i+1)%ks.length],prev=ks[(i+ks.length-1)%ks.length],k=a<b?a+'|'+b:b+'|'+a,r=edges.get(k)??{count:0,balance:0};r.count++;r.balance+=a<b?1:-1;edges.set(k,r);if(!links.has(a))links.set(a,[]);links.get(a).push([prev,b]);}}
 check(volume.n>0n&&[...edges.values()].every(e=>e.balance===0),'unbalanced exact boundary');
 let nonManifoldVertices=0;for(const link of links.values()){const adj=new Map();for(const [a,b] of link){if(!adj.has(a))adj.set(a,[]);if(!adj.has(b))adj.set(b,[]);adj.get(a).push(b);adj.get(b).push(a);}const seen=new Set(),todo=[adj.keys().next().value];while(todo.length){const v=todo.pop();if(seen.has(v))continue;seen.add(v);todo.push(...adj.get(v));}if(seen.size!==adj.size||[...adj.values()].some(a=>a.length!==2))nonManifoldVertices++;}
 return {faces,exactVolumeM3:volume,topology:{vertices:links.size,edges:edges.size,faces:faces.length,euler:links.size-edges.size+faces.length,nonManifoldEdges:[...edges.values()].filter(e=>e.count!==2).length,nonManifoldVertices}};
}
const boundaries=new WeakMap();
// Immutable internal cache; the public observation is a detached copy.
export function buildExactBoundary(handles,previous=null,{reference=false}={}){
 check(Array.isArray(handles)&&handles.length>=1&&handles.length<=64&&handles.every(h=>admitted.has(h))&&new Set(handles.map(h=>h.id)).size===handles.length,'one to 64 distinct admitted cells required');
 const old=previous===null?null:boundaries.get(previous);check(previous===null||old,'invalid previous boundary');const cs=handles.map(h=>admitted.get(h)),byId=new Map(cs.map(c=>[c.id,c])),map=new Map(handles.map(h=>[h.id,h]));
 check(!old||map.size===old.handles.size&&[...map.keys()].every(id=>old.handles.has(id)),'boundary domain IDs changed');
 const changed=handles.filter(h=>old?.handles.get(h.id)!==h).map(h=>h.id),{neighbors,pairs,comparisons,index,rebuilt}=neighborhood(cs,old,changed),dirty=new Set(changed);for(const id of changed)for(const n of [...(old?.neighbors.get(id)??[]),...neighbors.get(id)])dirty.add(n);
 const fragments=new Map(old?.fragments);for(const c of cs)if(dirty.has(c.id))fragments.set(c.id,exposedFragments(c,[...neighbors.get(c.id)].sort().map(id=>byId.get(id))));
 const recut=new Set(dirty);for(const id of dirty)for(const n of [...(old?.neighbors.get(id)??[]),...neighbors.get(id)])recut.add(n);
 const all=cs.flatMap(c=>fragments.get(c.id)),records=new Map(old?.records);let stitched=0;
 for(const c of cs)if(reference||recut.has(c.id)){records.set(c.id,stitchOwner(fragments.get(c.id),reference?all:[c.id,...neighbors.get(c.id)].flatMap(id=>fragments.get(id))));stitched++;}
 const mesh=boundaryAudit(all,cs.flatMap(c=>records.get(c.id))),revision=old?old.revision+1:0;check(Number.isSafeInteger(revision),'boundary revision overflow');
 const owners=[...records].filter(([id,fs])=>!old||JSON.stringify(fs)!==JSON.stringify(old.records.get(id))).map(([id,faces])=>({id,faces}));
 const result=structuredClone({...mesh,revision,delta:{baseRevision:old?.revision??null,revision,owners},work:{recomputed:dirty.size,stitched,candidatePairs:pairs,comparisons,bvhRebuilt:rebuilt},physicalEvaluation:'not-performed'});
 boundaries.set(result,{handles:map,neighbors,fragments,records,revision,mesh,index});return result;
}
// Direct rational -> binary32, rounding ties to even, as in ORIGO TRANSMISSIO.
function parseVertex(k){const q=k.split(',').map(BigInt);return {n:q.slice(0,3),d:q[3]};}
function projectFaces(faces,{origin=[0,0,0],maxErrorM}={},bits=32){
 const label='Float'+bits;check(Array.isArray(origin)&&origin.length===3&&origin.every(Number.isFinite)&&Number.isFinite(maxErrorM)&&maxErrorM>=0,'boundary and projection budget required');
 const o=origin.map(binary),limit=binary(maxErrorM),positions=[],indices=[],keys=[],lookup=new Map(),rounded=new Set(),exact=[],converted=[],triangleSources=[];let error=rational(0n);
 function put(k){if(lookup.has(k))return lookup.get(k);const v=parseVertex(k),qs=v.n.map((n,i)=>minus(rational(n,v.d),o[i])),xyz=qs.map(q=>binaryRound(q,bits));for(let i=0;i<3;i++){const q=minus(binary(xyz[i]),qs[i]),a=rational(abs(q.n),q.d);check(a.n*limit.d<=limit.n*a.d,label+' error budget exceeded');if(a.n*error.d>error.n*a.d)error=a;}
  const tag=xyz.join(',');check(!rounded.has(tag),label+' vertex collision');rounded.add(tag);const i=keys.length;lookup.set(k,i);keys.push(k);positions.push(...xyz);exact.push(v);converted.push(pack(xyz.map(binary)));return i;}
 for(const f of faces){const ks=f.vertexKeys,vs=ks.map(parseVertex),nonzero=(a,b,c)=>cross(diff(b,a),diff(c,a)).some(x=>x!==0n),fan=vs.slice(1,-1).every((v,i)=>nonzero(vs[0],v,vs[i+2])),center=fan?null:key(sample(vs)),ts=fan?ks.slice(1,-1).map((k,i)=>[ks[0],k,ks[i+2]]):ks.map((k,i)=>[center,k,ks[(i+1)%ks.length]]);
  for(const t of ts){check(triangleSources.length<100000,'projection triangle budget');const ix=t.map(put),normal=vs=>cross(diff(vs[ix[1]],vs[ix[0]]),diff(vs[ix[2]],vs[ix[0]]));check(dot(normal(exact),normal(converted))>0n,label+' triangle degenerate or inverted');indices.push(...ix);triangleSources.push(f.sources);}
 }return {origin:origin.slice(),positions:bits===32?new Float32Array(positions):new Float64Array(positions),indices:new Uint32Array(indices),vertexKeys:keys,triangleSources:structuredClone(triangleSources),maxCoordinateErrorM:error};
}

export function projectExactBoundary(boundary,options={}){
 const state=boundaries.get(boundary);check(state,'boundary and projection budget required');return projectFaces(state.mesh.faces,options,32);
}
// Convex-only projection for metric consumers. Rounded geometry must still pass strict admission.
export function projectExactConvexCell(handle,options={}){
 const c=admitted.get(handle);check(c,'admitted convex cell required');
 const mesh=projectFaces(c.facets.map(f=>({vertexKeys:f.vertices.map(key),sources:[f.source]})),options,64);
 const vertices=Array.from({length:mesh.positions.length/3},(_,i)=>Array.from(mesh.positions.slice(3*i,3*i+3))),triangles=Array.from({length:mesh.indices.length/3},(_,i)=>Array.from(mesh.indices.slice(3*i,3*i+3)));
 const projected=admitExactConvexCell({version:1,id:handle.id,materialRef:handle.materialRef,vertices,faces:triangles});
 return {cellId:handle.id,materialRef:{...handle.materialRef},origin:mesh.origin,vertices,triangles,vertexKeys:mesh.vertexKeys,triangleSources:mesh.triangleSources,exactVolumeM3:{...handle.exactVolumeM3},projectedVolumeM3:{...projected.exactVolumeM3},maxCoordinateErrorM:mesh.maxCoordinateErrorM,physicalEvaluation:'not-performed'};
}

// PORTUS: diagnose the realized FORM coordinates without moving any vertex.
export function diagnoseExactConvexCell(cell){
 check(cell?.version===1&&Array.isArray(cell.vertices)&&cell.vertices.length>=4&&cell.vertices.length<=64&&Array.isArray(cell.faces)&&cell.faces.length>=4&&cell.faces.length<=128,'exact diagnostic cell budget');
 const vs=cell.vertices.map(p=>{check(Array.isArray(p)&&p.length===3,'invalid vertex');return pack(p.map(binary));});
 let maxPlanaritySquaredM2=rational(0n),maxOutsideSquaredM2=rational(0n);const faces=[];
 const maximum=(a,b)=>a.n*b.d>=b.n*a.d?a:b;
 for(const [face,f] of cell.faces.entries()){
  check(Array.isArray(f)&&f.length>=3&&f.length<=64&&new Set(f).size===f.length&&f.every(i=>Number.isSafeInteger(i)&&i>=0&&i<vs.length),'invalid diagnostic face');
  const a=vs[f[0]];let n;for(let i=1;i+1<f.length;i++){n=cross(diff(vs[f[i]],a),diff(vs[f[i+1]],a));if(n.some(x=>x!==0n))break;}
  if(!n||n.every(x=>x===0n)){faces.push({face,status:'degenerate'});continue;}
  const h=plane(mul(n,a.d),dot(n,a.n)),norm2=dot(h.n,h.n),distance=v=>rational(evalPlane(h,v)**2n,v.d*v.d*norm2);
  const planaritySquaredM2=f.reduce((m,i)=>maximum(m,distance(vs[i])),rational(0n)),outsideSquaredM2=vs.reduce((m,v)=>evalPlane(h,v)>0n?maximum(m,distance(v)):m,rational(0n));
  maxPlanaritySquaredM2=maximum(maxPlanaritySquaredM2,planaritySquaredM2);maxOutsideSquaredM2=maximum(maxOutsideSquaredM2,outsideSquaredM2);
  faces.push({face,status:planaritySquaredM2.n?'nonplanar':outsideSquaredM2.n?'support-violation':'planar-support',planaritySquaredM2,outsideSquaredM2});
 }
 let admission='admitted',reason=null;try{admitExactConvexCell(cell);}catch(e){admission='rejected';reason=e.message;}
 return {admission,reason,faces,maxPlanaritySquaredM2,maxOutsideSquaredM2,physicalEvaluation:'not-performed'};
}
// Exact cutting is a distinct precision policy for FORM; reuse FINITIO clipping and admission.
export function splitExactConvexCell(handle,cut){
 const c=admitted.get(handle);check(c&&Array.isArray(cut?.normal)&&cut.normal.length===3,'admitted cell and cutting plane required');
 const q=[...cut.normal,cut.offsetM].map(binary),p=pack(q),h=plane(p.n.slice(0,3),p.n[3]);
 const signs=c.vertices.map(v=>evalPlane(h,v)),before=handle.exactVolumeM3;
 const finish=(negative,positive,negativeFaces,positiveFaces)=>({negative,positive,negativeFaces,positiveFaces,beforeM3:before,afterM3:plus(negative?.exactVolumeM3??rational(0n),positive?.exactVolumeM3??rational(0n)),physicalEvaluation:'not-performed'});
 const original=c.facets.map(f=>f.source.face);
 if(signs.every(s=>s<=0n))return finish(handle,null,original,[]);
 if(signs.every(s=>s>=0n))return finish(null,handle,[],original);
 const pieces=[[],[]];for(const f of c.facets)for(const poly of cutPolygon(f.vertices,h)){
  const s=evalPlane(h,sample(poly));check(s!==0n,'unexpected coplanar split facet');pieces[s<0n?0:1].push({vertices:poly,parentFace:f.source.face});
 }
 function child(parts,sign,suffix){
  const cap=[...new Map(parts.flatMap(f=>f.vertices.filter(v=>evalPlane(h,v)===0n).map(v=>[key(v),v]))).values()];
  const contour=hull(cap,cap.map((_,i)=>i),mul(h.n,sign)).map(i=>cap[i]);check(contour.length>=3,'degenerate exact split cap');
  // Preserve all intermediate vertices introduced by triangulated source facets.
  const raw={owner:c.id,sourceFace:-1,vertices:contour,sources:[]},stitched=stitchOwner([raw],parts)[0];
  parts.push({vertices:stitched.vertexKeys.map(parseVertex),parentFace:null});
  const vs=[],lookup=new Map(),fs=parts.map(f=>f.vertices.map(v=>{const k=key(v);if(!lookup.has(k)){lookup.set(k,vs.length);vs.push(v);}return lookup.get(k);}));
  return admit(c.id+suffix,handle.materialRef,vs,fs,rational(0n));
 }
 const negative=child(pieces[0],1n,':n'),positive=child(pieces[1],-1n,':p'),out=finish(negative,positive,pieces[0].map(f=>f.parentFace),pieces[1].map(f=>f.parentFace));
 check(out.afterM3.n*before.d===before.n*out.afterM3.d,'exact split volume mismatch');return out;
}

// CAVITAS: exact admission of decoded triangle meshes, never a convex-hull replacement.
export function admitDecodedConvexMesh({id:cellId,materialRef,positions,indices}={}){
 const array=x=>Array.isArray(x)||ArrayBuffer.isView(x)&&!(x instanceof DataView);
 check(array(positions)&&positions.length>=12&&positions.length<=1152&&positions.length%3===0&&array(indices)&&indices.length>=12&&indices.length<=384&&indices.length%3===0,'decoded mesh budget');
 const vertices=[],lookup=new Map(),remap=[];
 for(let i=0;i<positions.length;i+=3){const v=pack([positions[i],positions[i+1],positions[i+2]].map(binary)),k=key(v);if(!lookup.has(k)){lookup.set(k,vertices.length);vertices.push(v);}remap.push(lookup.get(k));}
 const faces=[];for(let i=0;i<indices.length;i+=3){const f=[indices[i],indices[i+1],indices[i+2]];check(f.every(j=>Number.isSafeInteger(j)&&j>=0&&j<remap.length),'invalid decoded index');faces.push(f.map(j=>remap[j]));}
 return admit(cellId,materialRef,vertices,faces,rational(0n));
}

// Closed segment / closed convex cell clipping. Parameters are exact in [0,1].
function segmentInterval(c,a,b){let lo=rational(0n),hi=rational(1n);for(const h of c.planes){const u=evalPlane(h,a)*b.d,v=evalPlane(h,b)*a.d;
 if(u>0n&&v>0n)return null;if(u<=0n&&v<=0n)continue;const t=rational(u,u-v);if(u>0n){if(compareRational(t,lo)>0)lo=t;}else if(compareRational(t,hi)<0)hi=t;
 if(compareRational(lo,hi)>0)return null;
 }return {lo,hi};}
// Occupation includes boundary contacts. The complement records open endpoints.
export function observeExactSegment(boundary,startM,endM){
 const state=boundaries.get(boundary);check(state,'admitted boundary required');const point=v=>{check(Array.isArray(v)&&v.length===3,'invalid segment endpoint');return pack(v.map(binary));},a=point(startM),b=point(endM);
 const query=queryBoxes(state.index.root,{lo:axes.map(k=>cmp(a,b,k)<=0?a:b),hi:axes.map(k=>cmp(a,b,k)>=0?a:b)});
 const candidates=new Set(query.ids),intervals=[];for(const [id,h] of state.handles){if(!candidates.has(id))continue;const c=admitted.get(h),range=segmentInterval(c,a,b);if(range)intervals.push({cellId:id,...range});}
 intervals.sort((a,b)=>compareRational(a.lo,b.lo)||compareRational(a.hi,b.hi));const occupied=[];
 for(const r of intervals){const last=occupied.at(-1);if(last&&compareRational(r.lo,last.hi)<=0){if(compareRational(r.hi,last.hi)>0)last.hi=r.hi;}else occupied.push({lo:r.lo,hi:r.hi});}
 const zero=rational(0n),one=rational(1n),free=[];let cursor=zero,includeLo=true;
 for(const r of occupied){if(compareRational(cursor,r.lo)<0)free.push({lo:cursor,hi:r.lo,includeLo,includeHi:false});cursor=r.hi;includeLo=false;}
 if(compareRational(cursor,one)<0)free.push({lo:cursor,hi:one,includeLo,includeHi:true});
 return {revision:state.revision,occupied,free,cellIntervals:intervals,work:{candidates:query.ids.length,bvhVisited:query.visited},physicalEvaluation:'not-performed'};
}

/** Partition a bounded open triangular sheet by the admitted solid union.
 * Reuses FINITIO planes, BVH, polygon cuts and exact interior samples.
 * Local side occupation distinguishes exposed face from buried shared interface.
 * No volumetric remeshing, physical admission or material assignment. */
export function classifyExactSheetAgainstSolids(boundary,triangleM,{maxFragments=4096}={}){
 const state=boundaries.get(boundary);check(state&&Array.isArray(triangleM)&&triangleM.length===3&&Number.isSafeInteger(maxFragments)&&maxFragments>=1&&maxFragments<=4096,'admitted boundary and sheet budget required');
 const vertices=triangleM.map(p=>{check(Array.isArray(p)&&p.length===3,'sheet vertex');return pack(p.map(binary));});
 const n=cross(diff(vertices[1],vertices[0]),diff(vertices[2],vertices[0]));check(n.some(x=>x!==0n),'degenerate sheet');
 const axis=axes.reduce((i,j)=>abs(n[j])>abs(n[i])?j:i,0),x=(axis+1)%3,y=(axis+2)%3;
 const area=poly=>{let s=rational(0n);for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];s=plus(s,rational(a.n[x]*b.n[y]-a.n[y]*b.n[x],a.d*b.d));}return rational(abs(s.n),2n*s.d);};
 const query=queryBoxes(state.index.root,bounds({vertices})),cs=query.ids.sort().map(id=>admitted.get(state.handles.get(id)));
 const planes=new Map();for(const c of cs)for(const h of c.planes)planes.set(planeKey(h),h);
 let polys=[vertices];for(const h of planes.values()){polys=polys.flatMap(p=>cutPolygon(p,h));check(polys.length<=maxFragments,'sheet fragment budget');}
 const totals={outside:rational(0n),interior:rational(0n),'exposed-boundary':rational(0n)},fragments=[];
 for(const poly of polys){
  const a=area(poly);check(a.n>0n,'degenerate sheet fragment');const p=sample(poly),positive=[],negative=[];
  for(const c of cs){
   const signs=c.planes.map(h=>evalPlane(h,p));if(signs.some(s=>s>0n))continue;
   const active=c.planes.filter((_,i)=>signs[i]===0n);
   check(active.every(h=>cross(h.n,n).every(x=>x===0n)),'unpartitioned sheet incidence');
   if(active.every(h=>dot(h.n,n)<=0n))positive.push(c.id);
   if(active.every(h=>dot(h.n,n)>=0n))negative.push(c.id);
  }
  const classification=positive.length&&negative.length?'interior':positive.length||negative.length?'exposed-boundary':'outside';
  totals[classification]=plus(totals[classification],a);
  fragments.push({vertexKeys:poly.map(key),classification,positiveCells:positive,negativeCells:negative,exactProjectedArea:a});
 }
 const exactProjectedArea=area(vertices);check(compareRational(Object.values(totals).reduce(plus,rational(0n)),exactProjectedArea)===0,'sheet partition measure mismatch');
 return {version:1,boundaryRevision:state.revision,projectionAxis:axis,exactProjectedArea,totals,fragments,work:{candidates:query.ids.length,bvhVisited:query.visited,cutPlanes:planes.size},physicalEvaluation:'not-performed'};
}
