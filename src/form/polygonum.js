// POLYGONUM: exact planar partition and conforming vertical envelope candidate.
import {triangulateExactPlanar,projectExactPlanar} from '../geometry/exact-planar.js';
import {binary,rational,plus,minus,times,compareRational} from '../geometry/exact-rational.js';
const check=(v,m)=>{if(!v)throw new TypeError('POLYGONUM '+m);};
const zero=rational(0n),half=rational(1n,2n);
const abs=q=>q.n<0n?rational(-q.n,q.d):q;
const area=r=>abs(times(half,r.reduce((s,a,i)=>{const b=r[(i+1)%r.length];return plus(s,minus(times(binary(a[0]),binary(b[1])),times(binary(a[1]),binary(b[0]))));},zero)));
const edge=(a,b)=>a<b?`${a}:${b}`:`${b}:${a}`;
const serial=q=>({n:String(q.n),d:String(q.d)});
// Rings are open, outer first, then disjoint strictly interior holes. Chart x/z, height y.
// Constraints subdivide the footprint; they do not represent physical walls.
export function preparePolygonalFootprint(rings,constraints=[]){
 check(Array.isArray(rings)&&rings.length>0&&rings.length<=32,'rings');
 check(rings.every(r=>Array.isArray(r)&&r.length>=3&&r.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))),'coordinates');
 check(rings.reduce((n,r)=>n+r.length,0)+constraints.length<=256,'segment budget');
 const expected=rings.slice(1).reduce((s,r)=>minus(s,area(r)),area(rings[0]));
 check(expected.n>0n,'nonpositive area');
 const mesh=triangulateExactPlanar({regions:[{id:'footprint',rings}],constraints,maxSegments:256,maxEvents:1024,maxTriangles:50000});
 check(compareRational(expected,mesh.exactArea)===0,'invalid ring coverage');
 // Every original boundary piece must border exactly one occupied face, and not overlap another ring edge.
 const sourceEdges=mesh.atomicEdges.filter(e=>e.sources.some(s=>JSON.parse(s)[0]==='region'));
 check(sourceEdges.length>0&&sourceEdges.every(e=>e.meshIncidence===1&&e.sources.filter(s=>JSON.parse(s)[0]==='region').length===1),'invalid ring interface');
 const incidence=new Map();
 for(const e of sourceEdges)for(const k of e.vertices)incidence.set(k,(incidence.get(k)??0)+1);
 check([...incidence.values()].every(n=>n===2),'nonmanifold ring junction');
 return {mesh,sourceEdges};
}
export function generatePolygonalEnvelope({rings,baseY,topY,constraints=[],maxErrorM=1e-8}={}){
 check(Number.isFinite(baseY)&&Number.isFinite(topY)&&topY>baseY,'height');
 const {mesh,sourceEdges}=preparePolygonalFootprint(rings,constraints);
 const p=projectExactPlanar(mesh,{maxErrorM}),n=p.positions.length/3,positions=new Float64Array(n*6);
 for(let i=0;i<n;i++){const x=p.positions[3*i],z=p.positions[3*i+2];positions.set([x,baseY,z],3*i);positions.set([x,topY,z],3*(i+n));}
 const floor=[],roof=[],walls=[],boundary=new Map();
 for(let i=0;i<p.indices.length;i+=3){const [a,b,c]=p.indices.slice(i,i+3);floor.push(a,b,c);roof.push(a+n,c+n,b+n);
  for(const [u,v] of [[a,b],[b,c],[c,a]]){const k=edge(u,v);if(boundary.has(k))boundary.delete(k);else boundary.set(k,[u,v]);}}
 check(boundary.size===sourceEdges.length,'boundary coverage');
 for(const [a,b] of boundary.values())walls.push(a,a+n,b,b,a+n,b+n);
 const facades=[];
 for(const [ring,r] of rings.entries())for(let i=0;i<r.length;i++){
  const a=r[i],b=r[(i+1)%r.length],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
  check(length>0&&Number.isFinite(length),'facade length');
  facades.push({ring,edge:i,origin:[a[0],baseY,a[1]],tangent:[dx/length,0,dz/length],length,height:topY-baseY});
 }
 return {version:1,contract:'POLYGONUM-v1',positions,floor:Uint32Array.from(floor),roof:Uint32Array.from(roof),walls:Uint32Array.from(walls),facades,
  exactAreaM2:serial(mesh.exactArea),exactEnvelopeM3:serial(times(mesh.exactArea,minus(binary(topY),binary(baseY)))),
  planarTriangles:mesh.triangles.length,boundaryEdges:boundary.size,physicalEvaluation:'not-performed'};
}
