// NUCLEUS: exact planar arrangements of bounded open sheets in local charts.
// INTERSECTIO / TRANSMISSIO arithmetic is shared with exact-convex.
import {rational as q,plus as add,minus as sub,times as mul,binary,binaryRound,compareRational as cmp,vectorMinus as vsub,vectorCross3 as cross3,vectorDot as dot3} from './exact-rational.js';
import {requireThat as check} from '../core/validation.js';
const zero=q(0n),one=q(1n),half=q(1n,2n);
const div=(a,b)=>q(a.n*b.d,a.d*b.n);
const mid=(a,b)=>mul(add(a,b),half);
const rk=a=>`${a.n}/${a.d}`;
const pk=p=>p.map(rk).join(',');
const pc=(a,b)=>cmp(a[0],b[0])||cmp(a[1],b[1]);
const eq=(a,b)=>pc(a,b)===0;
const cross=(a,b)=>sub(mul(a[0],b[1]),mul(a[1],b[0]));
const orient=(a,b,c)=>cross(vsub(b,a),vsub(c,a));
const between=(x,a,b)=>cmp(x,a)*cmp(x,b)<=0;
const on=(p,a,b)=>orient(a,b,p).n===0n&&between(p[0],a[0],b[0])&&between(p[1],a[1],b[1]);
const edgeKey=(a,b)=>[pk(a),pk(b)].sort().join('|');
const scalar=x=>{if(typeof x==='number')return binary(x);check(x&&typeof x.n==='bigint'&&typeof x.d==='bigint'&&x.d!==0n&&x.n.toString(2).length<=4096&&x.d.toString(2).length<=4096,'bounded rational coordinate required');return q(x.n,x.d);};
const point=p=>{check(Array.isArray(p)&&p.length===2,'planar chart coordinate required');return p.map(scalar);};
const validId=x=>typeof x==='string'&&x.length>0&&x.length<=128;
const unique=(values,key)=>[...new Map(values.map(v=>[key(v),v])).values()];
const yAt=(s,x)=>add(s.a[1],mul(sub(s.b[1],s.a[1]),div(sub(x,s.a[0]),sub(s.b[0],s.a[0]))));
const vertical=s=>cmp(s.a[0],s.b[0])===0;
function intersections(s,t){
 const r=vsub(s.b,s.a),u=vsub(t.b,t.a),d=vsub(t.a,s.a),det=cross(r,u);
 if(det.n===0n){if(cross(d,r).n!==0n)return [];return unique([s.a,s.b,t.a,t.b].filter(p=>on(p,s.a,s.b)&&on(p,t.a,t.b)),pk);}
 const a=div(cross(d,u),det),b=div(cross(d,r),det);
 if(cmp(a,zero)<0||cmp(a,one)>0||cmp(b,zero)<0||cmp(b,one)>0)return [];
 return [s.a.map((x,i)=>add(x,mul(a,r[i])))];
}
function prepare({regions=[],constraints=[],maxSegments=128,maxEvents=512,maxTriangles=50000}={}){
 check(Array.isArray(regions)&&Array.isArray(constraints)&&[maxSegments,maxEvents,maxTriangles].every(Number.isSafeInteger)&&maxSegments>=1&&maxSegments<=256&&maxEvents>=2&&maxEvents<=1024&&maxTriangles>=1&&maxTriangles<=100000,'planar budgets');
 check(regions.length+constraints.length<=maxSegments,'planar source budget');
 const ids=new Set(),segments=[];
 const put=(a,b,source,region)=>{check(!eq(a,b),'zero-length segment');check(segments.length<maxSegments,'planar segment budget');segments.push({a,b,source,region});};
 for(const r of regions){check(validId(r.id)&&!ids.has(r.id)&&Array.isArray(r.rings)&&r.rings.length>0,'unique region with rings required');ids.add(r.id);
  for(const [j,ring] of r.rings.entries()){check(Array.isArray(ring)&&ring.length>=3&&ring.length<=maxSegments,'ring size');const ps=ring.map(point);check(new Set(ps.map(pk)).size===ps.length,'repeated ring vertex');for(let i=0;i<ps.length;i++)put(ps[i],ps[(i+1)%ps.length],JSON.stringify(['region',r.id,j,i]),r.id);}}
 for(const s of constraints){check(validId(s.id)&&!ids.has(s.id),'unique constraint ID required');ids.add(s.id);put(point(s.a),point(s.b),JSON.stringify(['constraint',s.id]),null);}
 check(segments.length>0,'empty arrangement');
 // Event x coordinates from all endpoints and exact intersections (including overlaps).
 const events=new Map();const event=p=>{events.set(rk(p[0]),p[0]);check(events.size<=maxEvents,'planar event budget');};
 for(const s of segments){event(s.a);event(s.b);}
 for(let i=0;i<segments.length;i++)for(let j=i+1;j<segments.length;j++)for(const p of intersections(segments[i],segments[j]))event(p);
 const xs=[...events.values()].sort(cmp);
 // At every event line collect all ordinates. Shared cuts prevent T-junctions across slabs.
 const columns=xs.map(x=>unique(segments.flatMap(s=>!between(x,s.a[0],s.b[0])?[]:vertical(s)?[s.a[1],s.b[1]]:[yAt(s,x)]),rk).sort(cmp));
 return {segments,xs,columns,maxTriangles};
}
/** An exact, bounded arrangement and conforming triangulation of union of regions.
 * Each region uses even/odd filling of its rings. Regions may overlap; face membership is retained.
 * Constraints split cells without assigning material. No global embedding or physical admission. */
const admitted=new WeakSet();
const deepFreeze=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){for(const v of Object.values(o))deepFreeze(v);Object.freeze(o);}return o;};
export function triangulateExactPlanar(input){
 const {segments,xs,columns,maxTriangles}=prepare(input);
 const vertices=new Map(),edges=new Map(),triangles=[],meshEdges=new Map();let area=zero,cellArea=zero,cells=0;
 const vertex=p=>{const k=pk(p);if(!vertices.has(k))vertices.set(k,p);return k;};
 const putEdge=(a,b,s)=>{if(eq(a,b))return;const k=edgeKey(a,b),e=edges.get(k)??{vertices:[vertex(a),vertex(b)].sort(),sources:new Set()};e.sources.add(s.source);edges.set(k,e);};
 // Split input segments at every slab boundary, not just pairwise crossings.
 for(const s of segments){if(vertical(s)){const i=xs.findIndex(x=>cmp(x,s.a[0])===0),ys=columns[i].filter(y=>between(y,s.a[1],s.b[1]));for(let j=1;j<ys.length;j++)putEdge([xs[i],ys[j-1]],[xs[i],ys[j]],s);}
  else{const cuts=xs.filter(x=>between(x,s.a[0],s.b[0]));for(let i=1;i<cuts.length;i++)putEdge([cuts[i-1],yAt(s,cuts[i-1])],[cuts[i],yAt(s,cuts[i])],s);}}
 function triangle(a,b,c,regions){const twice=orient(a,b,c);check(twice.n>0n,'nonpositive exact triangle');check(triangles.length<maxTriangles,'planar triangle budget');const ks=[vertex(a),vertex(b),vertex(c)];triangles.push({id:ks.slice().sort().join('|'),vertices:ks,regions});area=add(area,mul(twice,half));for(const [u,v] of [[a,b],[b,c],[c,a]]){const k=edgeKey(u,v),r=meshEdges.get(k)??{count:0,balance:0};r.count++;r.balance+=pk(u)<pk(v)?1:-1;meshEdges.set(k,r);}}
 for(let i=1;i<xs.length;i++){
  const l=xs[i-1],r=xs[i],m=mid(l,r),lines=new Map();
  for(const s of segments){if(vertical(s)||!between(m,s.a[0],s.b[0]))continue;const y=yAt(s,m),k=rk(y),line=lines.get(k)??{y,s,regions:new Map()};if(s.region!==null)line.regions.set(s.region,!line.regions.get(s.region));lines.set(k,line);}
  const sorted=[...lines.values()].sort((a,b)=>cmp(a.y,b.y)),inside=new Set();
  for(let j=0;j<sorted.length;j++){
   const bottom=sorted[j];for(const [id,odd] of bottom.regions)if(odd){if(inside.has(id))inside.delete(id);else inside.add(id);}
   if(!inside.size)continue;check(j+1<sorted.length,'unbounded parity region');const top=sorted[j+1];
   const bl=yAt(bottom.s,l),br=yAt(bottom.s,r),tl=yAt(top.s,l),tr=yAt(top.s,r);check(cmp(bl,tl)<=0&&cmp(br,tr)<=0,'crossing within slab');
   const polygon=[[l,bl],[r,br],...columns[i].filter(y=>cmp(y,br)>0&&cmp(y,tr)<0).map(y=>[r,y]),[r,tr],[l,tl],...columns[i-1].filter(y=>cmp(y,bl)>0&&cmp(y,tl)<0).reverse().map(y=>[l,y])];
   const ps=polygon.filter((p,k)=>!eq(p,polygon[(k+polygon.length-1)%polygon.length]));check(ps.length>=3,'degenerate slab cell');
   const center=[m,mid(bottom.y,top.y)],members=[...inside].sort();cells++;cellArea=add(cellArea,mul(sub(r,l),mid(sub(tl,bl),sub(tr,br))));
   for(let k=0;k<ps.length;k++)triangle(center,ps[k],ps[(k+1)%ps.length],members);
  }
  check(inside.size===0,'unclosed parity region');
 }
 check(cmp(area,cellArea)===0,'exact area mismatch');
 check([...meshEdges.values()].every(e=>e.count===1||e.count===2&&e.balance===0),'nonmanifold planar mesh edge');
 const atomicEdges=[...edges].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,e])=>({id:k,vertices:e.vertices,sources:[...e.sources].sort(),meshIncidence:meshEdges.get(k)?.count??0}));
 const result=deepFreeze({version:1,vertices:[...vertices].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([id,coordinates])=>({id,coordinates})),atomicEdges,triangles,exactArea:area,work:{segments:segments.length,events:xs.length,cells},physicalEvaluation:'not-performed'});admitted.add(result);return result;
}

const vec3=p=>{check(Array.isArray(p)&&p.length===3,'3D affine coordinate required');return p.map(scalar);};
/** Exact affine embedding followed by budgeted Float64 projection. The local chart is not required to be horizontal or orthogonal. */
export function projectExactPlanar(mesh,{origin=[0,0,0],u=[1,0,0],v=[0,0,1],referenceOrigin=[0,0,0],fieldValues=null,fieldAxis=null,maxErrorM}={}){
 check(admitted.has(mesh)&&typeof maxErrorM==='number'&&Number.isFinite(maxErrorM)&&maxErrorM>=0,'admitted mesh and projection budget required');
 const o=vsub(vec3(origin),vec3(referenceOrigin)),a=vec3(u),b=vec3(v),n=cross3(a,b),limit=binary(maxErrorM);check(n.some(x=>x.n!==0n),'dependent affine basis');
 check(fieldValues===null&&fieldAxis===null||fieldValues instanceof Map&&fieldAxis!==null,'field values and transverse axis must be supplied together');
 const w=fieldAxis===null?null:vec3(fieldAxis);check(w===null||dot3(w,n).n!==0n,'field axis must be transverse to chart');
 const used=new Set(mesh.triangles.flatMap(t=>t.vertices)),lookup=new Map(),positions=[],rounded=new Map(),tags=new Set(),vertexKeys=[];let error=zero;
 for(const p of mesh.vertices){if(!used.has(p.id))continue;const [x,y]=p.coordinates;check(w===null||fieldValues.has(p.id),'missing scalar field vertex');const h=w===null?zero:scalar(fieldValues.get(p.id)),exact=o.map((z,i)=>add(z,add(mul(a[i],x),add(mul(b[i],y),w===null?zero:mul(w[i],h))))),f=exact.map(x=>binaryRound(x,64)),fExact=f.map(binary);
  for(let i=0;i<3;i++){let e=sub(fExact[i],exact[i]);if(e.n<0n)e=q(-e.n,e.d);check(cmp(e,limit)<=0,'Float64 error budget exceeded');if(cmp(e,error)>0)error=e;}
  const tag=f.join(',');check(!tags.has(tag),'Float64 vertex collision');tags.add(tag);lookup.set(p.id,vertexKeys.length);rounded.set(p.id,fExact);vertexKeys.push(p.id);positions.push(...f);}
 const indices=[];for(const t of mesh.triangles){const [x,y,z]=t.vertices.map(k=>rounded.get(k));const faceNormal=cross3(vsub(y,x),vsub(z,x));check(w===null?dot3(faceNormal,n).n>0n:dot3(faceNormal,w).n*dot3(n,w).n>0n,'Float64 triangle degenerate or inverted');indices.push(...t.vertices.map(k=>lookup.get(k)));}
 return {version:1,positions:new Float64Array(positions),indices:new Uint32Array(indices),vertexKeys,triangleKeys:mesh.triangles.map(t=>t.id),triangleRegions:mesh.triangles.map(t=>t.regions.slice()),maxCoordinateErrorM:error,referenceOrigin:referenceOrigin.slice(),physicalEvaluation:'not-performed'};
}

/** Integrate a single-valued piecewise affine scalar field over the unique chart area.
 * Values must be provided on every triangle vertex, including Steiner points. */
export function integrateExactPlanarField(mesh,values,{triangleIds=null}={}){
 check(admitted.has(mesh)&&values instanceof Map,'admitted mesh and field Map required');
 const selected=triangleIds===null?mesh.triangles:(()=>{check(Array.isArray(triangleIds)&&new Set(triangleIds).size===triangleIds.length,'unique selected triangles required');const wanted=new Set(triangleIds),ts=mesh.triangles.filter(t=>wanted.has(t.id));check(ts.length===wanted.size,'unknown selected triangle');return ts;})();
 let selectedArea=zero;
 const coords=new Map(mesh.vertices.map(p=>[p.id,p.coordinates]));let positive=zero,negative=zero,signed=zero;
 function integratePolygon(poly){let result=zero;for(let i=1;i+1<poly.length;i++){const [a,b,c]=[poly[0],poly[i],poly[i+1]],area=mul(orient(a.p,b.p,c.p),half);result=add(result,mul(area,mul(add(a.f,add(b.f,c.f)),q(1n,3n))));}return result;}
 function clip(poly,sign){const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],ina=a.f.n*sign>=0n,inb=b.f.n*sign>=0n;if(ina)out.push(a);if(ina!==inb){const t=div(a.f,sub(a.f,b.f));out.push({p:a.p.map((x,j)=>add(x,mul(t,sub(b.p[j],x)))),f:zero});}}return out;}
 const parsed=new Map();for(const t of selected)for(const k of t.vertices)if(!parsed.has(k)){check(values.has(k),'missing scalar field vertex');parsed.set(k,scalar(values.get(k)));}
 for(const t of selected){const poly=t.vertices.map(k=>({p:coords.get(k),f:parsed.get(k)}));selectedArea=add(selectedArea,mul(orient(...poly.map(x=>x.p)),half));signed=add(signed,integratePolygon(poly));positive=add(positive,integratePolygon(clip(poly,1n)));negative=sub(negative,integratePolygon(clip(poly,-1n)));}
 check(positive.n>=0n&&negative.n>=0n&&cmp(sub(positive,negative),signed)===0,'field integral mismatch');return {version:1,positive,negative,signed,exactArea:selectedArea,physicalEvaluation:'not-performed'};
}

/** Snapshot differencing of exact canonical fragments. Not a split/merge lineage inference. */
export function diffExactPlanar(previous,next,{stream,baseRevision,revision}={}){
 check(admitted.has(previous)&&admitted.has(next)&&validId(stream)&&Number.isSafeInteger(baseRevision)&&baseRevision>=0&&Number.isSafeInteger(revision)&&revision===baseRevision+1,'consecutive admitted planar revisions required');
 const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 function diff(before,after,same){const old=new Map(before.map(x=>[x.id,x])),fresh=new Map(after.map(x=>[x.id,x])),created=[],updated=[],removed=[];let unchanged=0;
  for(const [id,x] of fresh){if(!old.has(id))created.push(x);else if(!same(old.get(id),x))updated.push(x);else unchanged++;}for(const id of old.keys())if(!fresh.has(id))removed.push(id);
  return {created,updated,removed,unchanged};}
 return {version:1,stream,baseRevision,revision,vertices:diff(previous.vertices,next.vertices,()=>true),edges:diff(previous.atomicEdges,next.atomicEdges,(a,b)=>a.meshIncidence===b.meshIncidence&&equal(a.sources,b.sources)),triangles:diff(previous.triangles,next.triangles,(a,b)=>equal(a.regions,b.regions)&&equal(a.vertices,b.vertices)),exactArea:next.exactArea,identity:'exact-chart-fragment-key; no inferred lineage'};
}
// A sufficient fast path for a simple ring and the lower envelope of affine fields.
// Cells are exact intersections of half-planes, not an approximate skeleton.
export function triangulateSimpleLowerEnvelope(ring,planes){
 check(Array.isArray(ring)&&ring.length>=3&&ring.length<=120&&Array.isArray(planes)&&planes.length>=1&&planes.length<=16,'convex field budget');
 let r=ring.map(point);const signed=r.reduce((a,b,i)=>add(a,cross(b,r[(i+1)%r.length])),zero);if(!signed.n||new Set(r.map(pk)).size!==r.length)return null;
 const reversed=signed.n<0n;if(reversed)r.reverse();
 const convex=r.every((a,i)=>r.every((p,j)=>j===i||j===(i+1)%r.length||orient(a,r[(i+1)%r.length],p).n>0n));
 let pieces=[r];if(!convex){
  // Reject crossing/touching nonadjacent edges before ear decomposition.
  for(let i=0;i<r.length;i++)for(let j=i+1;j<r.length;j++){const a=r[i],b=r[(i+1)%r.length],c=r[j],d=r[(j+1)%r.length],hits=intersections({a,b},{a:c,b:d}),adjacent=j===i+1||i===0&&j===r.length-1;if(adjacent?hits.length!==1:hits.length!==0)return null;}
  pieces=[];const work=r.slice();while(work.length>3){const i=work.findIndex((b,i)=>{const a=work[(i+work.length-1)%work.length],c=work[(i+1)%work.length];return orient(a,b,c).n>0n&&work.every(p=>p===a||p===b||p===c||[orient(a,b,p),orient(b,c,p),orient(c,a,p)].some(v=>v.n<0n));});if(i<0)return null;pieces.push([work[(i+work.length-1)%work.length],work[i],work[(i+1)%work.length]]);work.splice(i,1);}if(orient(...work).n<=0n)return null;pieces.push(work);
 }
 const fields=planes.map(p=>{const n=point(p.n),c=scalar(p.c);return x=>add(add(mul(n[0],x[0]),mul(n[1],x[1])),c);});
 const clean=p=>p.filter((a,i)=>!eq(a,p[(i+p.length-1)%p.length]));
 const clip=(poly,f)=>{const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],u=f(a),v=f(b);if(u.n<=0n)out.push(a);if(u.n*v.n<0n){const t=div(u,sub(u,v));out.push(a.map((x,j)=>add(x,mul(t,sub(b[j],x)))));}}return clean(out);};
 const vertices=new Map(),edges=new Map(),triangles=[];let area=zero,cells=0;
 function put(a,b,c){const twice=orient(a,b,c);if(twice.n<=0n)return false;const ps=[a,b,c],ks=ps.map(pk);for(let i=0;i<3;i++){vertices.set(ks[i],ps[i]);const j=(i+1)%3,k=edgeKey(ps[i],ps[j]),e=edges.get(k)??{a:ps[i],b:ps[j],count:0,balance:0};e.count++;e.balance+=ks[i]<ks[j]?1:-1;edges.set(k,e);}triangles.push({id:ks.slice().sort().join('|'),vertices:ks,regions:['footprint']});area=add(area,mul(twice,half));return true;}
 for(const piece of pieces)for(let i=0;i<fields.length;i++){let p=piece;for(let j=0;j<fields.length&&p.length>=3;j++)if(i!==j)p=clip(p,x=>sub(fields[i](x),fields[j](x)));if(p.length<3)continue;
  if(p.every((a,j)=>orient(a,p[(j+1)%p.length],p[(j+2)%p.length]).n===0n))continue;
  // Avoid introducing slab centres. If a collinear cut prevents a fan, use a cell centre.
  cells++;let k=p.findIndex((a,k)=>Array.from({length:p.length-2},(_,j)=>orient(a,p[(k+j+1)%p.length],p[(k+j+2)%p.length]).n>0n).every(Boolean));
  if(k>=0){for(let j=1;j<p.length-1;j++)if(!put(p[k],p[(k+j)%p.length],p[(k+j+1)%p.length]))return null;}
  else{const c=[0,1].map(j=>div(p.reduce((a,b)=>add(a,b[j]),zero),q(BigInt(p.length))));for(let j=0;j<p.length;j++)if(!put(c,p[j],p[(j+1)%p.length]))return null;}
 }
 const expected=mul(half,r.reduce((a,b,i)=>add(a,cross(b,r[(i+1)%r.length])),zero));if(cmp(area,expected)!==0)return null;
 const boundary=[];for(const e of edges.values()){if(e.count===2&&e.balance===0)continue;if(e.count!==1)return null;const i=r.findIndex((a,i)=>on(e.a,a,r[(i+1)%r.length])&&on(e.b,a,r[(i+1)%r.length]));if(i<0)return null;boundary.push({e,i});}
 // Exact coverage of every original edge; no dangling internal edge or T-junction admitted.
 for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],axis=cmp(a[0],b[0])===0?1:0;const t=p=>div(sub(p[axis],a[axis]),sub(b[axis],a[axis]));const spans=boundary.filter(x=>x.i===i).map(({e})=>[t(e.a),t(e.b)].sort(cmp)).sort((a,b)=>cmp(a[0],b[0]));let end=zero;for(const [lo,hi] of spans){if(cmp(lo,end)!==0||cmp(hi,lo)<=0)return null;end=hi;}if(cmp(end,one)!==0)return null;}
 const atomicEdges=boundary.map(({e,i})=>({id:edgeKey(e.a,e.b),vertices:[pk(e.a),pk(e.b)].sort(),sources:[JSON.stringify(['region','footprint',0,reversed?(r.length-2-i+r.length)%r.length:i])],meshIncidence:1}));
 const result=deepFreeze({version:1,vertices:[...vertices].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([id,coordinates])=>({id,coordinates})),atomicEdges,triangles,exactArea:area,work:{segments:r.length,events:0,cells},physicalEvaluation:'not-performed'});admitted.add(result);return result;
}
