// TECTUM: bounded piecewise-affine roof candidates on exact planar footprints.
import {preparePolygonalFootprint} from './polygonum.js';
import {projectExactPlanar,integrateExactPlanarField,triangulateSimpleLowerEnvelope} from '../geometry/exact-planar.js';
import {binary,binaryRound,rational as q,plus as add,minus as sub,times as mul,compareRational as cmp} from '../geometry/exact-rational.js';
const zero=q(0n),half=q(1n,2n),div=(a,b)=>q(a.n*b.d,a.d*b.n),neg=a=>q(-a.n,a.d);
const check=(v,m)=>{if(!v)throw new TypeError('TECTUM '+m);};
const dot=(a,b)=>add(mul(a[0],b[0]),mul(a[1],b[1]));
const minus=(a,b)=>a.map((v,i)=>sub(v,b[i]));
const key=p=>p.map(v=>v.n+'/'+v.d).join(',');
const min=vs=>vs.reduce((a,b)=>cmp(a,b)<=0?a:b),max=vs=>vs.reduce((a,b)=>cmp(a,b)>=0?a:b);
const orient=(a,b,c)=>{const u=minus(b,a),v=minus(c,a);return sub(mul(u[0],v[1]),mul(u[1],v[0]));};
const serial=v=>({n:String(v.n),d:String(v.d)});
// An affine plane is represented in dyadic/rational coefficients. Normalisation
// of metric length is binary64; topology and comparison are exact thereafter.
const plane=(n,c)=>({n,c,at:p=>add(dot(n,p),c)});
function lineInBox(f,box){const hits=new Map();for(let i=0;i<4;i++){const a=box[i],b=box[(i+1)%4],u=f(a),v=f(b);if(u.n===0n)hits.set(key(a),a);if(v.n===0n)hits.set(key(b),b);if(u.n*v.n<0n){const t=div(u,sub(u,v)),p=a.map((x,j)=>add(x,mul(t,sub(b[j],x))));hits.set(key(p),p);}}const pts=[...hits.values()];return pts.length===2?pts:null;}
function clipSegment(seg,f){if(!seg)return null;const [a,b]=seg,u=f(a),v=f(b);if(u.n>0n&&v.n>0n)return null;if(u.n<=0n&&v.n<=0n)return seg;const t=div(u,sub(u,v)),p=a.map((x,i)=>add(x,mul(t,sub(b[i],x))));return u.n>0n?[p,b]:[a,p];}
// Convex quadrilaterals only; general straight skeleton is NOT claimed.
export function supportsHipRoof(rings){if(!Array.isArray(rings)||rings.length!==1||!Array.isArray(rings[0])||rings[0].length!==4||!rings[0].every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)))return false;const r=rings[0].map(p=>p.map(binary)),s=orient(r[0],r[1],r[2]).n;return s!==0n&&r.every((a,i)=>r.every((p,j)=>j===i||j===(i+1)%4||orient(a,r[(i+1)%4],p).n*s>0n));}
export function generatePitchedRoof({rings,eaveY,ridgeY,kind='gable',maxErrorM=1e-8,partition='auto'}={}){
 check(Array.isArray(rings)&&rings.length>0&&rings.length<=32&&rings.every(r=>Array.isArray(r)&&r.length>=3&&r.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))),'rings');
 check(rings.reduce((n,r)=>n+r.length,0)<=120,'segment budget');check([eaveY,ridgeY,maxErrorM].every(Number.isFinite)&&ridgeY>=eaveY&&maxErrorM>=0,'heights');
 check(partition==='auto'||partition==='arrangement','partition mode');
 if(kind==='auto')kind=supportsHipRoof(rings)?'hip':'gable';
 check(['gable','hip','flat'].includes(kind)&&(kind==='flat'?ridgeY===eaveY:ridgeY>eaveY),'kind and rise');
 const r=rings[0].map(p=>p.map(binary)),points=rings.flat().map(p=>p.map(binary));
 const lo=[0,1].map(i=>sub(min(points.map(p=>p[i])),q(1n))),hi=[0,1].map(i=>add(max(points.map(p=>p[i])),q(1n)));
 const box=[lo,[hi[0],lo[1]],hi,[lo[0],hi[1]]];let planes=[];
 if(kind==='flat')planes=[plane([zero,zero],zero)];
 else if(kind==='gable'){
  // Longest surveyed exterior edge, deterministic first tie. Axis is exact.
  const edges=r.map((a,i)=>minus(r[(i+1)%r.length],a));let d=edges[0];for(const e of edges)if(cmp(dot(e,e),dot(d,d))>0)d=e;
  check(dot(d,d).n>0n,'ridge direction');const n=[neg(d[1]),d[0]],v=points.map(p=>dot(n,p)),a=min(v),b=max(v);check(cmp(a,b)<0,'roof width');planes=[plane(n,neg(a)),plane(n.map(neg),b)];
 }else{
  check(supportsHipRoof(rings),'hip requires strictly convex quadrilateral');const sign=orient(r[0],r[1],r[2]).n>0n?1:-1;
  planes=r.map((a,i)=>{const d=minus(r[(i+1)%4],a),len=binary(Math.hypot(...d.map(x=>binaryRound(x,64))));check(len.n>0n,'edge length');const n=[div(neg(d[1]),len),div(d[0],len)].map(x=>sign>0?x:neg(x));return plane(n,neg(dot(n,a)));});
 }
 const local=partition==='auto'&&rings.length===1?triangulateSimpleLowerEnvelope(rings[0],planes):null;
 const constraints=[];if(!local)for(let i=0;i<planes.length;i++)for(let j=i+1;j<planes.length;j++){
  const f=p=>sub(planes[i].at(p),planes[j].at(p));let seg=lineInBox(f,box);
  for(let k=0;k<planes.length&&seg;k++)if(k!==i&&k!==j)seg=clipSegment(seg,p=>sub(planes[i].at(p),planes[k].at(p)));
  if(kind==='hip')for(const p of planes)if(seg)seg=clipSegment(seg,x=>neg(p.at(x)));
  if(seg&&key(seg[0])!==key(seg[1]))constraints.push({id:`crease:${i}:${j}`,a:seg[0],b:seg[1]});
 }
 const mesh=local??preparePolygonalFootprint(rings,constraints).mesh,coords=new Map(mesh.vertices.map(v=>[v.id,v.coordinates])),used=new Set(mesh.triangles.flatMap(t=>t.vertices));
 const h=new Map([...used].map(k=>[k,min(planes.map(f=>f.at(coords.get(k))))]));check([...h.values()].every(v=>v.n>=0n),'negative roof field');
 const peak=max([...h.values()]),rise=sub(binary(ridgeY),binary(eaveY));check(kind==='flat'||peak.n>0n,'zero roof rise');
 const heights=new Map([...h].map(([k,v])=>[k,kind==='flat'?zero:mul(div(v,peak),rise)]));
 // Every triangle must lie entirely on one active plane: no crease is interpolated away.
 const facets=mesh.triangles.map(t=>{const i=planes.findIndex(f=>t.vertices.every(k=>cmp(f.at(coords.get(k)),h.get(k))===0));check(i>=0,'unresolved plane boundary');return i;});
 const p=projectExactPlanar(mesh,{origin:[0,eaveY,0],fieldValues:heights,fieldAxis:[0,1,0],maxErrorM});
 const positions=Array.from(p.positions),roof=[],infill=[],creases=[],boundary=new Map(),edges=new Map(),base=new Map();
 const addBase=i=>{if(heights.get(p.vertexKeys[i]).n===0n)return i;if(!base.has(i)){base.set(i,positions.length/3);positions.push(positions[3*i],eaveY,positions[3*i+2]);}return base.get(i);};
 for(let t=0;t<facets.length;t++){const [a,b,c]=p.indices.slice(3*t,3*t+3);roof.push(a,c,b);for(const [u,v] of [[a,b],[b,c],[c,a]]){const k=u<v?u+':'+v:v+':'+u;if(edges.has(k)){const e=edges.get(k);boundary.delete(k);if(e.f!==facets[t])creases.push({a:u,b:v,planes:[e.f,facets[t]],kind:kind==='gable'?'ridge':'hip-or-ridge'});}else{edges.set(k,{f:facets[t]});boundary.set(k,[u,v]);}}}
 for(const [a,b] of boundary.values()){const u=addBase(a),v=addBase(b);if(u!==a)infill.push(u,a,b);if(v!==b)infill.push(u,b,v);}
 const volume=integrateExactPlanarField(mesh,heights).signed;
 return {version:1,contract:'TECTUM-v1',kind,positions:Float64Array.from(positions),roof:Uint32Array.from(roof),infill:Uint32Array.from(infill),facets:Uint16Array.from(facets),creases,planeCount:new Set(facets).size,exactAreaM2:serial(mesh.exactArea),roofSpaceM3:serial(volume),physicalEvaluation:'not-performed'};
}
