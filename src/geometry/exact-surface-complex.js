// COMPOSITIO: bounded exact incidence and chart composition of open triangular sheets.
import {rational as q,plus as add,minus as sub,times as mul,binary,binaryRound,compareRational as cmp,vectorMinus as vs,vectorCross3 as cross,vectorDot as dot} from './exact-rational.js';
import {triangulateExactPlanar,integrateExactPlanarField} from './exact-planar.js';
import {requireThat as check} from '../core/validation.js';
const zero=q(0n), div=(a,b)=>q(a.n*b.d,a.d*b.n), rk=a=>`${a.n}/${a.d}`;
const pk=p=>p.map(rk).join(',');
const unique=ps=>[...new Map(ps.map(p=>[pk(p),p])).values()];
const eq=(a,b)=>pk(a)===pk(b), sign=x=>x.n<0n?-1:x.n>0n?1:0;
const lerp=(a,b,t)=>a.map((x,i)=>add(x,mul(t,sub(b[i],x))));
const lex=(a,b)=>a<b?-1:a>b?1:0;
const edgeKey=(a,b)=>[a,b].sort().join('|');
const point=p=>{check(Array.isArray(p)&&p.length===3&&p.every(x=>typeof x==='number'&&Number.isFinite(x)),'finite Float64 3D vertex required');return p.map(binary);};
// Directed Float64 enclosure, with exact fallback on zero-containing or nonfinite intervals.
const bits=new DataView(new ArrayBuffer(8));
function next(x,d){
 if(!Number.isFinite(x))return x;
 if(x===0)return d>0?Number.MIN_VALUE:-Number.MIN_VALUE;
 bits.setFloat64(0,x);let b=bits.getBigUint64(0);b+=BigInt((x>0?1:-1)*d);bits.setBigUint64(0,b);return bits.getFloat64(0);
}
function range(lo,hi){if(!Number.isFinite(lo)||!Number.isFinite(hi))return null;const a=next(lo,-1),b=next(hi,1);return Number.isFinite(a)&&Number.isFinite(b)?[a,b]:null;}
const iadd=(a,b)=>a&&b?range(a[0]+b[0],a[1]+b[1]):null;
const isub=(a,b)=>a&&b?range(a[0]-b[1],a[1]-b[0]):null;
function imul(a,b){if(!a||!b)return null;const xs=[a[0]*b[0],a[0]*b[1],a[1]*b[0],a[1]*b[1]];return range(Math.min(...xs),Math.max(...xs));}
function filteredSign(a,b,c,d){
 const v=p=>p.map((x,i)=>isub([x,x],[a[i],a[i]])),u=v(b),w=v(c),t=v(d);
 const n=[0,1,2].map(i=>isub(imul(u[(i+1)%3],w[(i+2)%3]),imul(u[(i+2)%3],w[(i+1)%3])));
 const det=iadd(iadd(imul(n[0],t[0]),imul(n[1],t[1])),imul(n[2],t[2]));
 return det&&det[0]>0?1:det&&det[1]<0?-1:null;
}
export function orient3dFiltered(a,b,c,d){
 for(const p of [a,b,c,d])check(Array.isArray(p)&&p.length===3&&p.every(x=>typeof x==='number'&&Number.isFinite(x)),'finite Float64 3D vertex required');
 const f=filteredSign(a,b,c,d);if(f!==null)return {sign:f,method:'Float64-enclosure'};
 const [p,u,v,w]=[a,b,c,d].map(point);
 return {sign:sign(dot(cross(vs(u,p),vs(v,p)),vs(w,p))),method:'exact-rational'};
}
const plane=pts=>{
 const n=cross(vs(pts[1],pts[0]),vs(pts[2],pts[0])),magnitude=x=>q(x.n<0n?-x.n:x.n,x.d),axis=[0,1,2].reduce((i,j)=>cmp(magnitude(n[j]),magnitude(n[i]))>0?j:i,0);
 check(n[axis].n!==0n,'degenerate triangle');const normal=n.map(x=>div(x,n[axis])),h=dot(normal,pts[0]);
 return {normal,h,axis,axes:[0,1,2].filter(i=>i!==axis),key:pk([...normal,h]),orientation:sign(n[axis])};
};
const chart=(p,pl)=>pl.axes.map(i=>p[i]);
function lift(p,pl){
 const out=[zero,zero,zero];pl.axes.forEach((a,i)=>out[a]=p[i]);out[pl.axis]=sub(pl.h,dot(pl.normal,out));return out;
}
function bounds(pts){return [0,1,2].map(i=>{const a=pts.map(p=>p[i]).sort(cmp);return [a[0],a.at(-1)];});}
const overlap=(a,b)=>a.every(([lo,hi],i)=>cmp(lo,b[i][1])<=0&&cmp(hi,b[i][0])>=0);
// Closed exact AABB broad phase; one deterministic traversal for both assembly and incidence.
function sweepPairs(faces,visit,{axis=0,maxSweepTests=2000000}={}){
 const ordered=faces.slice().sort((a,b)=>cmp(a.bounds[axis][0],b.bounds[axis][0])||lex(a.id,b.id));
 let tested=0;
 for(let i=0;i<ordered.length;i++)for(let j=i+1;j<ordered.length;j++){
  const a=ordered[i],b=ordered[j];if(cmp(b.bounds[axis][0],a.bounds[axis][1])>0)break;
  check(++tested<=maxSweepTests,'surface sweep budget');visit(a,b);
 }
 return tested;
}
function cut(face,other,stats){
 const {pts}=face,pl=other.pl,d=new Map(),value=i=>{if(!d.has(i))d.set(i,sub(dot(pl.normal,pts[i]),pl.h));return d.get(i);};
 const signs=face.raw.map((p,i)=>{const f=filteredSign(...other.raw,p);if(f!==null){if(stats)stats.filtered++;return f*pl.orientation;}if(stats)stats.promoted++;return sign(value(i));});
 const out=pts.filter((_,i)=>signs[i]===0);
 for(let i=0;i<3;i++){const j=(i+1)%3;if(signs[i]*signs[j]<0){const a=value(i),b=value(j);out.push(lerp(pts[i],pts[j],div(a,sub(a,b))));}}
 return unique(out);
}
function sortedInterval(ps,axis){return ps.slice().sort((a,b)=>cmp(a[axis],b[axis]));}
const orient2=(a,b,c)=>sub(mul(sub(b[0],a[0]),sub(c[1],a[1])),mul(sub(b[1],a[1]),sub(c[0],a[0])));
const areaOf=(pts,pl)=>{let a=orient2(...pts.map(p=>chart(p,pl)));return q(a.n<0n?-a.n:a.n,2n*a.d);};
function coplanar(a,b,pl){
 const mesh=triangulateExactPlanar({regions:[{id:'a',rings:[a.map(p=>chart(p,pl))]},{id:'b',rings:[b.map(p=>chart(p,pl))]}]});
 const coords=new Map(mesh.vertices.map(v=>[v.id,lift(v.coordinates,pl)]));
 const common=mesh.triangles.filter(t=>t.regions.length===2);
 if(common.length)return {dimension:2,vertices:unique(common.flatMap(t=>t.vertices.map(k=>coords.get(k)))),triangles:common.map(t=>t.vertices.map(k=>coords.get(k))),exactChartArea:common.reduce((area,t)=>add(area,areaOf(t.vertices.map(k=>coords.get(k)),pl)),zero)};
 const touched=new Map(),edges=[];
 for(const e of mesh.atomicEdges){
  const sources=new Set(e.sources.map(s=>JSON.parse(s)[1]));
  for(const k of e.vertices){const v=touched.get(k)??new Set();for(const id of sources)v.add(id);touched.set(k,v);}
  if(sources.size===2)edges.push(...e.vertices.map(k=>coords.get(k)));
 }
 if(edges.length){const ps=unique(edges),axis=[0,1,2].find(i=>ps.some(p=>cmp(p[i],ps[0][i])!==0));const s=sortedInterval(ps,axis);return {dimension:1,vertices:[s[0],s.at(-1)]};}
 const ps=[...touched].filter(([,v])=>v.size===2).map(([k])=>coords.get(k));
 return ps.length?{dimension:0,vertices:ps}:{dimension:-1,vertices:[]};
}
function incidence(a,b,stats=null){
 if(!overlap(a.bounds,b.bounds))return {dimension:-1,vertices:[]};
 if(a.pl.key===b.pl.key)return coplanar(a.pts,b.pts,a.pl);
 const direction=cross(a.pl.normal,b.pl.normal),axis=direction.findIndex(x=>x.n!==0n);
 if(axis<0)return {dimension:-1,vertices:[]};
 const u=sortedInterval(cut(a,b,stats),axis),v=sortedInterval(cut(b,a,stats),axis);
 if(!u.length||!v.length)return {dimension:-1,vertices:[]};
 const lo=cmp(u[0][axis],v[0][axis])>=0?u[0]:v[0],hi=cmp(u.at(-1)[axis],v.at(-1)[axis])<=0?u.at(-1):v.at(-1),order=cmp(lo[axis],hi[axis]);
 return order>0?{dimension:-1,vertices:[]}:order===0?{dimension:0,vertices:[lo]}:{dimension:1,vertices:[lo,hi]};
}
function triangle(id,vertices){
 check(typeof id==='string'&&id.length>0&&id.length<=96&&Array.isArray(vertices)&&vertices.length===3,'triangle ID and three vertices required');
 const pts=vertices.map(point);return {id,pts,raw:vertices.map(p=>p.slice()),pl:plane(pts),bounds:bounds(pts)};
}
export function intersectExactTriangles(a,b){
 return incidence(triangle('a',a),triangle('b',b));
}
const onSegment=(p,a,b)=>cross(vs(p,a),vs(b,a)).every(x=>x.n===0n)&&p.every((x,i)=>cmp(x,a[i])*cmp(x,b[i])<=0);
const admitted=new WeakSet();
const freeze=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){for(const v of Object.values(o))freeze(v);Object.freeze(o);}return o;};
function buildComplexEdges(charts,vertices,edges){
 for(const c of charts){
  const chartEdges=new Map();let area=zero;for(const t of c.triangles){const [a,b,d]=t.vertices.map(k=>chart(vertices.get(k),c.plane));area=add(area,div(orient2(a,b,d),q(2n)));}check(cmp(area,c.exactChartArea)===0,'seam refinement area mismatch');
  for(const t of c.triangles)for(let i=0;i<3;i++){
   const a=t.vertices[i],b=t.vertices[(i+1)%3],k=edgeKey(a,b),e=chartEdges.get(k)??{id:k,vertices:[a,b].sort(),facets:[]};e.facets.push(t.id);chartEdges.set(k,e);
  }
  for(const e of chartEdges.values()){check(e.facets.length<=2,'nonmanifold within chart');const q=edges.get(e.id)??{id:e.id,vertices:e.vertices,charts:[]};q.charts.push({chartId:c.id,facets:e.facets});edges.set(e.id,q);}
  c.edges=[...chartEdges.values()];c.boundaryEdges=c.edges.filter(e=>e.facets.length===1).map(e=>e.id);
 }
}
/** Exact chart complex: coplanar union, noncoplanar seam constraints and incidence diagnostics.
 * A chart seam is NOT automatically a welded global manifold. */
export function composeExactSurfaceComplex({triangles,maxFacets=64,maxPairs=4096,maxRefinementTests=1000000,maxOutputFacets=100000,planarBudget={}}={}){
 check(Array.isArray(triangles)&&triangles.length>0&&Number.isSafeInteger(maxFacets)&&maxFacets>0&&maxFacets<=256&&triangles.length<=maxFacets&&Number.isSafeInteger(maxPairs)&&maxPairs>0&&maxPairs<=32640&&Number.isSafeInteger(maxRefinementTests)&&maxRefinementTests>0&&maxRefinementTests<=5000000&&Number.isSafeInteger(maxOutputFacets)&&maxOutputFacets>0&&maxOutputFacets<=100000,'surface complex budget');
 const faces=triangles.map(t=>triangle(t.id,t.vertices)).sort((a,b)=>lex(a.id,b.id));
 check(new Set(faces.map(t=>t.id)).size===faces.length,'duplicate triangle ID');
 const groups=new Map();
 for(const f of faces){let g=groups.get(f.pl.key);if(!g){g={pl:f.pl,faces:[],constraints:[]};groups.set(f.pl.key,g);}g.faces.push(f);}
 const incidences=[];let tests=0,pruned=0,sweepTests=0;const predicateStats={filtered:0,promoted:0};
 // Exact AABB sweep. Only cross-chart pairs require triangle-plane cuts.
 sweepTests=sweepPairs(faces,(a,b)=>{
  if(a.pl.key===b.pl.key)return;
  if(!overlap(a.bounds,b.bounds)){pruned++;return;}
  check(++tests<=maxPairs,'surface pair budget');
  const r=incidence(a,b,predicateStats);if(r.dimension<0)return;
  const id=`seam-${incidences.length}`,pair=[a.id,b.id].sort(),planes=[a.pl.key,b.pl.key].sort();
  incidences.push({id,pair,planes,...r});
  if(r.dimension===1)for(const f of [a,b])groups.get(f.pl.key).constraints.push({id:`@${id}`,a:chart(r.vertices[0],f.pl),b:chart(r.vertices[1],f.pl)});
 });
 const charts=[],vertices=new Map(),edges=new Map();
 for(const [key,g] of [...groups].sort(([a],[b])=>lex(a,b))){
  // Local source aliases avoid collisions with generated constraint IDs.
  const mesh=triangulateExactPlanar({...planarBudget,regions:g.faces.map((f,i)=>({id:`r${i}`,rings:[f.pts.map(p=>chart(p,g.pl))]})),constraints:g.constraints});
  const lookup=new Map(mesh.vertices.map(v=>{const p=lift(v.coordinates,g.pl),k=pk(p);vertices.set(k,p);return [v.id,k];}));
  const ts=mesh.triangles.map(t=>({id:key+'#'+t.id,vertices:t.vertices.map(k=>lookup.get(k)),sources:t.regions.map(k=>g.faces[Number(k.slice(1))].id)}));
  charts.push({id:key,plane:g.pl,sources:g.faces.map(f=>({id:f.id,orientation:f.pl.orientation})),triangles:ts,exactChartArea:mesh.exactArea});
 }
 // Insert all exact seam endpoints and subdivisions from BOTH incident charts.
 // No movement of existing vertices; split the incident triangles in their own plane.
 const byId=new Map(charts.map(c=>[c.id,c])),requested=new Map(charts.map(c=>[c.id,new Set()]));
 for(const r of incidences)for(const p of r.vertices)vertices.set(pk(p),p);
 let refinementTests=0,insertions=0;
 const spend=()=>check(++refinementTests<=maxRefinementTests,'surface refinement work budget');
 for(const r of incidences){
  const wanted=r.dimension===0?[pk(r.vertices[0])]:[...vertices].filter(([,p])=>{spend();return onSegment(p,...r.vertices);}).map(([k])=>k);
  for(const pl of r.planes)for(const k of wanted)requested.get(pl).add(k);
 }
 let outputCount=charts.reduce((n,c)=>n+c.triangles.length,0);check(outputCount<=maxOutputFacets,'surface output budget');
 for(const [id,keys] of requested){
  const c=byId.get(id),known=new Set(c.triangles.flatMap(t=>t.vertices));
  const pos=k=>chart(vertices.get(k),c.plane);
  const make=(v,source)=>({id:id+'#'+v.slice().sort().join('|'),vertices:v,sources:source.sources});
  for(const k of [...keys].sort()){
   if(known.has(k))continue;
   const p=pos(k),next=[];let found=false;
   for(const t of c.triangles){spend();const v=t.vertices,ps=v.map(pos),signs=ps.map((a,i)=>sign(orient2(a,ps[(i+1)%3],p)));
    if(signs.some(x=>x<0)){next.push(t);continue;}
    const boundary=signs.indexOf(0),pieces=boundary<0?v.map((a,i)=>[a,v[(i+1)%3],k]):[[v[boundary],k,v[(boundary+2)%3]],[k,v[(boundary+1)%3],v[(boundary+2)%3]]];
    for(const piece of pieces){const [a,b,d]=piece.map(pos);check(orient2(a,b,d).n>0n,'nonpositive seam refinement');next.push(make(piece,t));}
    outputCount+=pieces.length-1;check(outputCount<=maxOutputFacets,'surface output budget');found=true;
   }
   check(found,'seam point outside incident chart');c.triangles=next;known.add(k);insertions++;
  }
 }
 buildComplexEdges(charts,vertices,edges);
 const byChart=new Map(charts.map(c=>[c.id,c]));
 const seamChecks=incidences.map(r=>{
  if(r.dimension===0){const k=pk(r.vertices[0]);return {id:r.id,dimension:0,status:r.planes.every(pl=>byChart.get(pl).triangles.some(t=>t.vertices.includes(k)))?'shared-vertex':'unembedded-point'};}
  const [a,b]=r.vertices,axis=a.findIndex((x,i)=>cmp(x,b[i])!==0);
  const runs=r.planes.map(pl=>byChart.get(pl).edges.filter(e=>e.vertices.every(k=>onSegment(vertices.get(k),a,b))));
  const keys=runs.map(es=>es.map(e=>e.id).sort());
  const complete=runs.every(es=>{
   const spans=es.map(e=>e.vertices.map(k=>vertices.get(k)[axis]).sort(cmp)).sort((a,b)=>cmp(a[0],b[0]));
   const target=[a[axis],b[axis]].sort(cmp);let x=target[0];for(const [lo,hi] of spans){if(cmp(lo,x)>0)return false;if(cmp(hi,x)>0)x=hi;}return cmp(x,target[1])===0;
  });
  return {id:r.id,dimension:1,status:complete&&keys[0].length===keys[1].length&&keys[0].every((x,i)=>x===keys[1][i])?'shared-edge-chain':complete?'different-subdivision':'incomplete-seam',edgeCounts:keys.map(k=>k.length)};
 });
 // These are boundaries of open chart domains, not exposed boundaries of a solid.
 const result=freeze({version:1,charts,vertices:[...vertices].map(([id,coordinates])=>({id,coordinates})).sort((a,b)=>lex(a.id,b.id)),edges:[...edges.values()],incidences,seamChecks,work:{sourceFacets:faces.length,sweepTests,exactPairTests:tests,aabbPruned:pruned,predicates:predicateStats,refinementTests,insertions,outputFacets:outputCount},seamsConforming:seamChecks.every(s=>s.status==='shared-vertex'||s.status==='shared-edge-chain'),topology:'chart-complex; shared seam incidence, no automatic volume occupancy or manifold admission',physicalEvaluation:'not-performed'});admitted.add(result);return result;
}

/** Metric snapshot of a conforming exact chart complex. Each facet alias is
 * snapshot-local; persistent IDs are the exact keys in the parallel mapping.
 * No global rounded intersection certification or mechanical admission. */
export function projectExactSurfaceComplex(complex,{referenceOrigin=[0,0,0],maxErrorM,orientation}={}){
 check(admitted.has(complex)&&complex.seamsConforming,'admitted conforming complex required');
 check(typeof maxErrorM==='number'&&Number.isFinite(maxErrorM)&&maxErrorM>=0&&['canonical','source'].includes(orientation),'explicit projection error and orientation policy required');
 const origin=point(referenceOrigin),limit=binary(maxErrorM),coords=new Map(complex.vertices.map(v=>[v.id,v.coordinates]));
 const used=new Set(complex.charts.flatMap(c=>c.triangles.flatMap(t=>t.vertices))),positions=[],vertexKeys=[],rounded=new Map(),lookup=new Map(),tags=new Set();let error=zero;
 for(const k of [...used].sort()){
  const exact=vs(coords.get(k),origin),numeric=exact.map(x=>binaryRound(x,64)),represented=numeric.map(binary);
  for(let i=0;i<3;i++){let e=sub(represented[i],exact[i]);if(e.n<0n)e=q(-e.n,e.d);check(cmp(e,limit)<=0,'Float64 error budget exceeded');if(cmp(e,error)>0)error=e;}
  const tag=numeric.join(',');check(!tags.has(tag),'Float64 vertex collision');tags.add(tag);
  lookup.set(k,vertexKeys.length);vertexKeys.push(k);positions.push(...numeric);rounded.set(k,represented);
 }
 const indices=[],facetIds=[],triangleKeys=[],triangleSources=[],chartIds=[];
 for(const c of complex.charts){
  const directions=new Map(c.sources.map(s=>[s.id,s.orientation]));
  for(const t of c.triangles){
   let direction=1;if(orientation==='source'){const signs=new Set(t.sources.map(k=>directions.get(k)));check(signs.size===1,'conflicting source orientations');direction=[...signs][0];}
   const ks=t.vertices.slice();if((c.plane.axis===1?-1:1)!==direction)[ks[1],ks[2]]=[ks[2],ks[1]];
   const [a,b,d]=ks.map(k=>rounded.get(k));check(sign(dot(cross(vs(b,a),vs(d,a)),c.plane.normal))===direction,'Float64 facet degenerate or inverted');
   indices.push(...ks.map(k=>lookup.get(k)));facetIds.push('f'+facetIds.length);triangleKeys.push(t.id);triangleSources.push(t.sources.slice());chartIds.push(c.id);
  }
 }
 return {version:1,positions:new Float64Array(positions),indices:new Uint32Array(indices),facetIds,vertexKeys,triangleKeys,triangleSources,chartIds,referenceOrigin:referenceOrigin.slice(),maxCoordinateErrorM:error,orientation,physicalEvaluation:'not-performed',identity:'snapshot-local aliases; exact keys in mapping'};
}

/** Geometric lineage by positive-area overlap in an unchanged affine chart.
 * Split/merge evidence is spatial only; no inferred semantic identity or motion.
 * Exact projected measure in chart coordinates, not metric surface area. */
export function relateExactSurfaceComplex(previous,next,{maxPairTests=4096,maxSweepTests=200000}={}){
 check(admitted.has(previous)&&admitted.has(next)&&Number.isSafeInteger(maxPairTests)&&maxPairTests>0&&maxPairTests<=16384&&Number.isSafeInteger(maxSweepTests)&&maxSweepTests>0&&maxSweepTests<=1000000,'admitted complexes and lineage budgets required');
 const beforeCoords=new Map(previous.vertices.map(v=>[v.id,v.coordinates])),afterCoords=new Map(next.vertices.map(v=>[v.id,v.coordinates])),groups=new Map();
 function collect(complex,coords,side){
  for(const c of complex.charts){const g=groups.get(c.id)??{pl:c.plane,faces:[]};groups.set(c.id,g);
   for(const t of c.triangles){const pts=t.vertices.map(k=>coords.get(k));g.faces.push({id:t.id,side,pts,bounds:bounds(pts),area:areaOf(pts,c.plane),sources:t.sources});}
  }
 }
 collect(previous,beforeCoords,'before');collect(next,afterCoords,'after');
 let pairTests=0,sweepTests=0,identical=0;
 const relations=[],lineage=[];
 for(const [chartId,g] of [...groups].sort(([a],[b])=>lex(a,b))){
  const {pl}=g,faces=g.faces.sort((a,b)=>cmp(a.bounds[pl.axes[0]][0],b.bounds[pl.axes[0]][0])||lex(a.side,b.side)||lex(a.id,b.id)),axis=pl.axes[0];
  const rows=new Map(faces.map(f=>[f.side+'|'+f.id,{id:f.id,side:f.side,area:f.area,related:[],covered:zero,sources:f.sources}]));
  for(let i=0;i<faces.length;i++)for(let j=i+1;j<faces.length;j++){
   const a=faces[i],b=faces[j];if(cmp(b.bounds[axis][0],a.bounds[axis][1])>0)break;
   check(++sweepTests<=maxSweepTests,'lineage sweep budget');if(a.side===b.side||!overlap(a.bounds,b.bounds))continue;
   const [old,fresh]=a.side==='before'?[a,b]:[b,a];let area;
   if(old.id===fresh.id){area=old.area;identical++;}
   else{check(++pairTests<=maxPairTests,'lineage exact pair budget');const r=coplanar(old.pts,fresh.pts,pl);if(r.dimension!==2)continue;area=r.exactChartArea;}
   if(area.n===0n)continue;
   const rel={before:old.id,after:fresh.id,chartId,exactChartArea:area};
   relations.push(rel);
   for(const [f,k] of [[old,fresh.id],[fresh,old.id]]){const row=rows.get(f.side+'|'+f.id);row.related.push(k);row.covered=add(row.covered,area);}
  }
  for(const row of rows.values()){
   check(cmp(row.covered,row.area)<=0,'lineage overlap exceeds fragment measure');
   row.related.sort();const count=row.related.length;
   lineage.push({...row,chartId,uncovered:sub(row.area,row.covered),classification:count===0?(row.side==='before'?'no-same-chart-descendant':'no-same-chart-ancestor'):count>1?(row.side==='before'?'split-overlap':'merge-overlap'):row.related[0]===row.id?'same-fragment':'one-overlap'});
  }
 }
 return freeze({version:1,relations,lineage,work:{pairTests,sweepTests,identical},semantics:'geometric-overlap-in-unchanged-chart; no identity inference for moved surfaces'});
}

const assemblies=new WeakMap();
/** Reuse immutable local chart complexes across revisions of an independent
 * surface assembly. Conservative exact AABB components; broad phase rebuilt,
 * only changed connected components are recomposed. No hidden simulation loop. */
export function compileExactSurfaceAssembly({triangles,previous=null,maxSourceFacets=4096,maxSweepTests=2000000,maxComponentFacets=64}={}){
 check(Array.isArray(triangles)&&Number.isSafeInteger(maxSourceFacets)&&maxSourceFacets>=1&&maxSourceFacets<=4096&&triangles.length<=maxSourceFacets&&Number.isSafeInteger(maxSweepTests)&&maxSweepTests>=1&&maxSweepTests<=5000000&&Number.isSafeInteger(maxComponentFacets)&&maxComponentFacets>=1&&maxComponentFacets<=256,'assembly budget');
 const old=previous===null?null:assemblies.get(previous);check(previous===null||old,'admitted previous assembly required');
 const faces=triangles.map(t=>triangle(t.id,t.vertices)).sort((a,b)=>lex(a.id,b.id));
 check(new Set(faces.map(f=>f.id)).size===faces.length,'duplicate assembly source ID');
 const parent=new Map(faces.map(f=>[f.id,f.id]));
 const find=id=>{let k=id;while(parent.get(k)!==k)k=parent.get(k);while(parent.get(id)!==id){const n=parent.get(id);parent.set(id,k);id=n;}return k;};
 let candidatePairs=0;
 const tested=sweepPairs(faces,(a,b)=>{if(!overlap(a.bounds,b.bounds))return;candidatePairs++;const x=find(a.id),y=find(b.id);if(x!==y){if(x<y)parent.set(y,x);else parent.set(x,y);}}, {maxSweepTests});
 const groups=new Map();
 for(const f of faces){const k=find(f.id),g=groups.get(k)??[];g.push(f);groups.set(k,g);}
 const records=new Map(),components=[],created=[],updated=[],unchanged=[],removed=[];
 for(const g of groups.values()){
  check(g.length<=maxComponentFacets,'assembly component facet budget');
  const sources=g.map(f=>f.id),id=JSON.stringify(sources),signature=JSON.stringify(g.map(f=>[f.id,f.pts.map(pk)])),prior=old?.records.get(id);
  const same=prior&&prior.signature===signature;
  // Same exact inputs imply same bounded construction; stricter source budget above still applies.
  const complex=same?prior.complex:composeExactSurfaceComplex({triangles:g.map(f=>({id:f.id,vertices:f.raw})),maxFacets:maxComponentFacets});
  const rec={id,sources,signature,complex};records.set(id,rec);components.push({id,sources,complex});
  (same?unchanged:prior?updated:created).push(id);
 }
 if(old)for(const id of old.records.keys())if(!records.has(id))removed.push(id);
 // Filiation of components is based on explicitly preserved source IDs, not semantic inference.
 const sourceToOld=new Map();if(old)for(const r of old.records.values())for(const k of r.sources)sourceToOld.set(k,r.id);
 const predecessors=components.map(r=>({id:r.id,previous:[...new Set(r.sources.map(k=>sourceToOld.get(k)).filter(k=>k!==undefined))].sort()}));
 const revision=old?old.revision+1:0;check(Number.isSafeInteger(revision),'assembly revision overflow');
 const result=freeze({version:1,revision,components,delta:{baseRevision:old?.revision??null,revision,created,updated,removed,unchanged,predecessors},work:{sourceFacets:faces.length,sweepTests:tested,candidatePairs,recomputed:created.length+updated.length,reused:unchanged.length},physicalEvaluation:'not-performed'});
 assemblies.set(result,{records,revision});return result;
}

/** Exact volume between two single-valued piecewise affine height fields in
 * one orthogonal Cartesian direction. No volumes inferred outside common
 * coverage; multilayer or discontinuous fields explicitly refused. */
export function integrateExactHeightDifference({before,after,axis=2,requireSameCoverage=true,planarBudget={}}={}){
 check([0,1,2].includes(axis)&&typeof requireSameCoverage==='boolean'&&Array.isArray(before)&&before.length>0&&Array.isArray(after)&&after.length>0&&before.length+after.length<=85,'bounded height fields required');
 const axes=[0,1,2].filter(i=>i!==axis),faces=new Map(),regions=[];
 for(const [side,rows] of [['a',before],['b',after]]){
  check(new Set(rows.map(r=>r.id)).size===rows.length,'duplicate height field source ID');
  for(const [i,row] of rows.entries()){
   const f=triangle(row.id,row.vertices),key=side+i;
   check(f.pl.normal[axis].n!==0n,'height field projection degenerate');
   faces.set(key,f);regions.push({id:key,rings:[f.pts.map(p=>axes.map(i=>p[i]))]});
  }
 }
 const mesh=triangulateExactPlanar({...planarBudget,regions}),coords=new Map(mesh.vertices.map(v=>[v.id,v.coordinates]));
 const known=[new Map(),new Map()],difference=new Map(),selected=[];
 const coverage={common:zero,beforeOnly:zero,afterOnly:zero};
 function height(f,p){const out=[zero,zero,zero];axes.forEach((i,j)=>out[i]=p[j]);return div(sub(f.pl.h,dot(f.pl.normal,out)),f.pl.normal[axis]);}
 for(const t of mesh.triangles){
  const a=t.regions.filter(id=>id[0]==='a'),b=t.regions.filter(id=>id[0]==='b'),ps=t.vertices.map(k=>coords.get(k));
  const area=div(orient2(...ps),q(2n)),group=a.length&&b.length?'common':a.length?'beforeOnly':'afterOnly';
  coverage[group]=add(coverage[group],area);
  for(const [side,ids] of [[0,a],[1,b]])for(const key of t.vertices)for(const id of ids){
   const h=height(faces.get(id),coords.get(key)),old=known[side].get(key);
   check(old===undefined||cmp(h,old)===0,'height field is multivalued or discontinuous');
   known[side].set(key,h);
  }
  if(group==='common'){selected.push(t.id);for(const key of t.vertices)difference.set(key,sub(known[1].get(key),known[0].get(key)));}
 }
 check(!requireSameCoverage||coverage.beforeOnly.n===0n&&coverage.afterOnly.n===0n,'height field coverage mismatch');
 const integral=integrateExactPlanarField(mesh,difference,{triangleIds:selected});
 check(cmp(integral.exactArea,coverage.common)===0,'height difference area mismatch');
 return {version:1,axis,coverage,fillM3:integral.positive,cutM3:integral.negative,signedM3:integral.signed,work:{triangles:mesh.triangles.length,commonTriangles:selected.length},physicalEvaluation:'geometric-volume-only; no mass or energy admission'};
}


/** Apply one explicitly declared invertible affine map to an entire admitted
 * conforming surface complex. Incidences and lineage are transported exactly.
 * This is a geometric map, not a physical motion, strain or collision certificate.
 * Separate moving components must be recomposed to detect new intersections. */
export function transformExactSurfaceComplex(complex,{matrix,translation=[0,0,0],maxVertices=100000,maxRationalBits=8192}={}){
 check(admitted.has(complex)&&complex.seamsConforming,'admitted conforming complex required');
 check(Array.isArray(matrix)&&matrix.length===3&&matrix.every(r=>Array.isArray(r)&&r.length===3&&Array.from(r).every(x=>typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<=1e6)),'finite affine matrix');
 check(Array.isArray(translation)&&translation.length===3&&Array.from(translation).every(x=>typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<=1e9),'finite affine translation');
 check(Number.isSafeInteger(maxVertices)&&maxVertices>0&&maxVertices<=100000&&complex.vertices.length<=maxVertices&&Number.isSafeInteger(maxRationalBits)&&maxRationalBits>=128&&maxRationalBits<=32768,'affine work budget');
 const A=matrix.map(point),b=point(translation),det=dot(A[0],cross(A[1],A[2]));
 check(det.n!==0n,'singular affine map');
 const bounded=x=>x.n.toString(2).replace('-','').length<=maxRationalBits&&x.d.toString(2).length<=maxRationalBits;
 const apply=p=>{check(p.every(bounded),'affine rational budget');const out=A.map((r,i)=>add(dot(r,p),b[i]));check(out.every(bounded),'affine rational budget');return out;};
 const vertices=new Map(),vertexMap=new Map(),chartMap=new Map(),facetMap=new Map(),edges=new Map();
 for(const v of complex.vertices){const p=apply(v.coordinates),key=pk(p);check(!vertices.has(key),'affine vertex collision');vertices.set(key,p);vertexMap.set(v.id,key);}
 const charts=[],chartIds=new Set();
 for(const old of complex.charts){
  const first=old.triangles[0],mapped=first.vertices.map(k=>vertices.get(vertexMap.get(k))),pl=plane(mapped);
  const oldCanonical=old.plane.axis===1?-1:1,canonical=pl.axis===1?-1:1,transport=oldCanonical*pl.orientation;
  const c={id:pl.key,plane:pl,sources:old.sources.map(r=>({id:r.id,orientation:r.orientation*transport})),triangles:[],exactChartArea:zero};
  check(!chartIds.has(c.id),'affine chart collision');chartIds.add(c.id);chartMap.set(old.id,c.id);
  for(const t of old.triangles){
   const ks=t.vertices.map(k=>vertexMap.get(k));if(pl.orientation!==canonical)[ks[1],ks[2]]=[ks[2],ks[1]];
   const pts=ks.map(k=>vertices.get(k));check(pts.every(p=>cmp(dot(pl.normal,p),pl.h)===0),'affine chart mismatch');
   const area=div(orient2(...pts.map(p=>chart(p,pl))),q(2n));check(area.n>0n,'affine degenerate facet');
   c.exactChartArea=add(c.exactChartArea,area);
   const id=c.id+'#'+ks.slice().sort().join('|');facetMap.set(t.id,id);c.triangles.push({id,vertices:ks,sources:t.sources.slice()});
  }
  charts.push(c);
 }
 buildComplexEdges(charts,vertices,edges);
 const incidences=complex.incidences.map(r=>({...r,planes:r.planes.map(k=>chartMap.get(k)).sort(),vertices:r.vertices.map(apply)}));
 const seamChecks=complex.seamChecks.map(r=>({...r,...(r.edgeCounts?{edgeCounts:r.edgeCounts.slice()}:{} )}));
 // An invertible common affine transformation preserves intersections and seam
 // incidence by bijection. Verify the edge correspondence explicitly as well.
 const edgeMap=new Map(complex.edges.map(e=>[e.id,edgeKey(...e.vertices.map(k=>vertexMap.get(k)))]));
 check(edgeMap.size===edges.size&&[...edgeMap.values()].every(k=>edges.has(k)),'affine edge correspondence');
 const result=freeze({version:1,charts,vertices:[...vertices].map(([id,coordinates])=>({id,coordinates})).sort((a,b)=>lex(a.id,b.id)),edges:[...edges.values()],incidences,seamChecks,
  work:{sourceFacets:complex.work.sourceFacets,outputFacets:facetMap.size,transformedVertices:vertexMap.size},seamsConforming:true,
  topology:complex.topology,physicalEvaluation:'not-performed'});
 admitted.add(result);
 return freeze({version:1,complex:result,determinant:det,vertexLineage:[...vertexMap].map(([before,after])=>({before,after})),facetLineage:[...facetMap].map(([before,after])=>({before,after})),edgeLineage:[...edgeMap].map(([before,after])=>({before,after})),chartLineage:[...chartMap].map(([before,after])=>({before,after})),semantics:'declared-common-invertible-affine-map; not inferred motion or physical admission'});
}
