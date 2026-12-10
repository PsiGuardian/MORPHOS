// SUPERFICIES: exact swept-strip partition to a conforming pitched roof.
import {computeKineticFront} from '../geometry/polygonal-connectivity.js';
import {triangulateExactPlanar,projectExactPlanar,integrateExactPlanarField} from '../geometry/exact-planar.js';
import {binary,rational as q,plus as add,minus as sub,times as mul,compareRational as cmp,vectorMinus as diff} from '../geometry/exact-rational.js';
const zero=q(0n),div=(a,b)=>q(a.n*b.d,a.d*b.n),cross=(a,b)=>sub(mul(a[0],b[1]),mul(a[1],b[0]));
const read=v=>q(BigInt(v.n),BigInt(v.d)),serial=v=>({n:String(v.n),d:String(v.d)});
const check=(v,m)=>{if(!v)throw new TypeError('SUPERFICIES '+m);};
// Bounded diagnostic reference: global exact arrangement, not the fast renderer.
export function generateKineticRoof({rings,speeds,eaveY,ridgeY,maxErrorM=1e-8}={}){
 check([eaveY,ridgeY,maxErrorM].every(Number.isFinite)&&ridgeY>eaveY&&maxErrorM>=0,'heights');
 const front=computeKineticFront({rings,speeds,swept:true});check(front.status==='complete'&&front.surface,'incomplete propagation');
 const s=front.surface,peak=read(front.reachedTime),rise=sub(binary(ridgeY),binary(eaveY));
 const cells=s.faces.map(f=>{const vs=f.corners.map(c=>({p:c.point.map(read),t:read(c.time)})),a=vs[0],b=vs[1],c=vs.slice(2).find(c=>cross(diff(b.p,a.p),diff(c.p,a.p)).n!==0n);check(c,'degenerate face');
  const u=diff(b.p,a.p),v=diff(c.p,a.p),d=cross(u,v),at=p=>{const w=diff(p,a.p);return add(a.t,add(mul(div(cross(w,v),d),sub(b.t,a.t)),mul(div(cross(u,w),d),sub(c.t,a.t))));};
  check(vs.every(v=>cmp(at(v.p),v.t)===0),'nonaffine face');return {sources:f.sources,ring:vs.map(v=>v.p),at};});
 check(rings.reduce((n,r)=>n+r.length,0)+cells.reduce((n,c)=>n+c.ring.length,0)<=256,'reference arrangement budget');
 const mesh=triangulateExactPlanar({regions:[{id:'footprint',rings},...cells.map((c,i)=>({id:'s'+i,rings:[c.ring]}))],maxSegments:256,maxEvents:1024,maxTriangles:50000});
 check(cmp(mesh.exactArea,read(s.exactAreaM2))===0,'coverage area');const coords=new Map(mesh.vertices.map(v=>[v.id,v.coordinates])),heights=new Map(),facets=[];
 for(const t of mesh.triangles){const ids=t.regions.filter(id=>id.startsWith('s'));check(t.regions.includes('footprint')&&ids.length===1,'exclusive coverage');const i=Number(ids[0].slice(1)),c=cells[i];facets.push(i);
  for(const k of t.vertices){const time=c.at(coords.get(k));check(time.n>=0n&&cmp(time,peak)<=0,'time range');const h=mul(div(time,peak),rise);if(heights.has(k))check(cmp(heights.get(k),h)===0,'discontinuous surface');else heights.set(k,h);}}
 const volume=integrateExactPlanarField(mesh,heights).signed;check(cmp(volume,mul(div(read(s.arrivalIntegral),peak),rise))===0,'volume integral');
 const p=projectExactPlanar(mesh,{origin:[0,eaveY,0],fieldValues:heights,fieldAxis:[0,1,0],maxErrorM}),roof=[];
 for(let i=0;i<p.indices.length;i+=3)roof.push(p.indices[i],p.indices[i+2],p.indices[i+1]);
 return {version:1,contract:'SUPERFICIES-roof-v1',positions:p.positions,roof:Uint32Array.from(roof),infill:new Uint32Array(0),facets:Uint16Array.from(facets),sources:cells.map(c=>c.sources),exactAreaM2:s.exactAreaM2,roofSpaceM3:serial(volume),physicalEvaluation:'not-performed'};
}
