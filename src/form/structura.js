// STRUCTURA: bounded mitered wall bands with through-apertures, no physical admission.
import {triangulateExactPlanar} from '../geometry/exact-planar.js';
import {binary,rational,plus,minus,times,compareRational} from '../geometry/exact-rational.js';
const check=(v,m)=>{if(!v)throw new TypeError('STRUCTURA '+m);};
const zero=rational(0n),half=rational(1n,2n);
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const signedArea=r=>times(half,r.reduce((s,a,i)=>{const b=r[(i+1)%r.length];return plus(s,minus(times(binary(a[0]),binary(b[1])),times(binary(a[1]),binary(b[0]))));},zero));
const abs=q=>q.n<0n?rational(-q.n,q.d):q;
const area=r=>abs(signedArea(r));
const footprint=r=>r.slice(1).reduce((s,p)=>minus(s,area(p)),area(r[0]));
const unit=v=>{const l=Math.hypot(...v);check(l>1e-6&&Number.isFinite(l),'short edge');return v.map(x=>x/l);};
const lerp=(a,b,t)=>t===0?a:t===1?b:a.map((x,i)=>x+(b[i]-x)*t);
const serial=q=>({n:String(q.n),d:String(q.d)});
// Sufficient certificate: embedded wall-strip graph and oriented boundary cancellation.
// A negative result means unknown, never invalid; the arrangement remains authoritative.
function embeddedPartition(rings,offsets,faces,wallArea,interiorArea){
 if(interiorArea.n<=0n||compareRational(plus(wallArea,interiorArea),footprint(rings))!==0)return false;
 const points=[...rings.flat(),...offsets.flat()],raw=points.map(p=>p.map(binary));
 if(new Set(points.map(p=>p.join(','))).size!==points.length)return false;
 const d=raw.flat().reduce((m,q)=>q.d>m?q.d:m,1n);
 const map=new Map(points.map((p,i)=>[p,raw[i].map(q=>q.n*(d/q.d))]));
 const orient=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const sign=x=>x>0n?1:x<0n?-1:0;
 const between=(x,a,b)=>x>=a&&x<=b||x>=b&&x<=a;
 const on=(p,a,b)=>between(p[0],a[0],b[0])&&between(p[1],a[1],b[1]);
 const edges=[];for(const [j,r] of rings.entries())for(let i=0;i<r.length;i++){
  const k=(i+1)%r.length;edges.push([r[i],r[k]],[offsets[j][i],offsets[j][k]],[r[i],offsets[j][i]]);
 }
 for(let i=0;i<edges.length;i++)for(let j=i+1;j<edges.length;j++){
  const [a,b]=edges[i],[c,e]=edges[j];
  if([0,1].some(k=>Math.max(a[k],b[k])<Math.min(c[k],e[k])||Math.max(c[k],e[k])<Math.min(a[k],b[k])))continue;
  const [u,v,w,z]=[a,b,c,e].map(p=>map.get(p));
  const shared=[a,b].find(p=>p===c||p===e);
  if(shared){const o=map.get(shared),p=map.get(a===shared?b:a),q=map.get(c===shared?e:c);if(orient(o,p,q)===0n&&(on(p,o,q)||on(q,o,p)))return false;continue;}
  const s=sign(orient(u,v,w)),t=sign(orient(u,v,z)),x=sign(orient(w,z,u)),y=sign(orient(w,z,v));
  if(s*t<0&&x*y<0||s===0&&on(w,u,v)||t===0&&on(z,u,v)||x===0&&on(u,w,z)||y===0&&on(v,w,z))return false;
 }
 // With crossings excluded, one vertex suffices for strict ring containment.
 function inside(p,r){const v=map.get(p);let odd=false;for(let i=0;i<r.length;i++){
  const a=map.get(r[i]),b=map.get(r[(i+1)%r.length]);if((a[1]>v[1])!==(b[1]>v[1])&&sign(orient(a,b,v))===sign(b[1]-a[1]))odd=!odd;
 }return odd;}
 for(const rr of [rings,offsets])for(let i=1;i<rr.length;i++){
  if(!inside(rr[i][0],rr[0]))return false;for(let j=1;j<i;j++)if(inside(rr[i][0],rr[j])||inside(rr[j][0],rr[i]))return false;
 }
 const wind=rings.map(r=>sign(signedArea(r).n));
 if(offsets.some((r,i)=>sign(signedArea(r).n)!==wind[i]))return false;
 // Every strip is strictly convex, oriented into material; paired spokes cancel.
 // Thus the sum of oriented cell boundaries equals the original region boundary.
 // Winding additivity gives exclusive coverage everywhere off the embedded edges.
 for(const f of faces){const p=f.poly.map(v=>map.get(v)),s=wind[f.j]*(f.j===0?1:-1);
  if(!s||!p.every((a,i)=>sign(orient(a,p[(i+1)%4],p[(i+2)%4]))===s))return false;
 }
 return true;
}
// Apertures use fractional edge stations (original ring order), absolute heights.
export function generateWallStructure({rings,baseY,topY,thicknessM,apertures=[],miterLimit=4,certification="auto"}={}){
 check(certification==='auto'||certification==='arrangement','certification mode');
 check(Array.isArray(rings)&&rings.length>=1&&rings.length<=32&&rings.every(r=>Array.isArray(r)&&r.length>=3&&r.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))),'rings');
 const count=rings.reduce((n,r)=>n+r.length,0);
 check(count<=42,'segment budget');
 check([baseY,topY,thicknessM,miterLimit].every(Number.isFinite)&&topY>baseY&&thicknessM>0&&miterLimit>=1&&miterLimit<=16,'dimensions');
 check(Array.isArray(apertures)&&apertures.length<=42,'aperture budget');
 const offsets=rings.map((r,j)=>{
  const winding=Math.sign(Number(signedArea(r).n));check(winding!==0,'ring area');
  const sign=winding*(j===0?1:-1),norm=v=>[-v[1]*sign,v[0]*sign];
  const tangents=r.map((a,i)=>unit(sub(r[(i+1)%r.length],a)));
  return r.map((p,i)=>{const a=norm(tangents[(i+r.length-1)%r.length]),b=norm(tangents[i]),d=1+a[0]*b[0]+a[1]*b[1];
   check(d>1e-10,'reversing corner');const shift=a.map((x,k)=>thicknessM*(x+b[k])/d);
   check(Math.hypot(...shift)<=thicknessM*miterLimit+1e-10,'miter limit');return p.map((x,k)=>x+shift[k]);});
 });
 const faces=[];
 for(const [j,r] of rings.entries())for(let i=0;i<r.length;i++){
  const k=(i+1)%r.length,a=r[i],b=r[k],c=offsets[j][k],d=offsets[j][i],poly=[a,b,c,d],s=Math.sign(Number(signedArea(poly).n));
  check(s!==0&&poly.every((p,l)=>s*cross(sub(poly[(l+1)%4],p),sub(poly[(l+2)%4],poly[(l+1)%4]))>0),'nonconvex wall band');
  faces.push({id:'wall:'+j+':'+i,j,i,a,b,c,d,poly,s});
 }
 // Exact arrangement certifies the represented offset candidate, not the irrational metric construction.
 const wallArea=faces.reduce((s,f)=>plus(s,area(f.poly)),zero),interiorArea=footprint(offsets);
 if(certification==='arrangement'||!embeddedPartition(rings,offsets,faces,wallArea,interiorArea)){
 const regions=[{id:'footprint',rings},{id:'interior',rings:offsets},...faces.map(f=>({id:f.id,rings:[f.poly]}))];
 const mesh=triangulateExactPlanar({regions,maxSegments:256,maxEvents:1024,maxTriangles:50000});
 check(mesh.triangles.every(t=>{const m=t.regions;return m.includes('footprint')&&Number(m.includes('interior'))+m.filter(id=>id.startsWith('wall:')).length===1;}),'overlap or uncovered footprint');
 check(compareRational(mesh.exactArea,footprint(rings))===0,'invalid footprint area');
 check(interiorArea.n>0n&&compareRational(plus(wallArea,interiorArea),mesh.exactArea)===0,'invalid offset area');
 // Boundary simplicity: one original region edge per atomic edge and degree two per region boundary vertex.
 for(const id of ['footprint','interior']){const degree=new Map();for(const e of mesh.atomicEdges){const sources=e.sources.filter(s=>JSON.parse(s)[1]===id);if(!sources.length)continue;check(sources.length===1,'overlapping ring edge');for(const v of e.vertices)degree.set(v,(degree.get(v)??0)+1);}check([...degree.values()].every(n=>n===2),'nonmanifold ring');}
 }
 const byEdge=new Map();for(const a of apertures){check(a&&Number.isInteger(a.ring)&&Number.isInteger(a.edge)&&faces.some(f=>f.j===a.ring&&f.i===a.edge),'aperture edge');check([a.t0,a.t1,a.bottomY,a.topY].every(Number.isFinite)&&a.t0>0&&a.t1<1&&a.t1>a.t0&&a.bottomY>=baseY&&a.topY<topY&&a.topY>a.bottomY,'aperture bounds');const id='wall:'+a.ring+':'+a.edge;check(!byEdge.has(id),'one aperture per edge');byEdge.set(id,a);}
 const levels=[...new Set([baseY,topY,...apertures.flatMap(a=>[a.bottomY,a.topY])])].sort((a,b)=>a-b);
 check(levels.length<=16&&count*levels.length<=672,'vertical budget');
 const vertices=[],lookup=new Map(),boundary=new Map();let volume=zero;
 const vertex=(p,y)=>{const k=[p[0],y,p[1]].join(',');if(!lookup.has(k)){lookup.set(k,vertices.length/3);vertices.push(p[0],y,p[1]);}return lookup.get(k);};
 const face=ids=>{const k=ids.slice().sort((a,b)=>a-b).join(':');if(boundary.has(k)){const old=boundary.get(k);check(old.some((v,i)=>v===ids[0]&&old[(i+3)%4]===ids[1]),'inconsistent shared face');boundary.delete(k);}else boundary.set(k,ids);};
 for(const f of faces){const a=byEdge.get(f.id),ts=a?[0,a.t0,a.t1,1]:[0,1];for(let i=0;i<ts.length-1;i++){
  const p=[lerp(f.a,f.b,ts[i]),lerp(f.a,f.b,ts[i+1]),lerp(f.d,f.c,ts[i+1]),lerp(f.d,f.c,ts[i])];if(f.s<0)p.reverse();
  check(p.every((v,k)=>cross(sub(p[(k+1)%4],v),sub(p[(k+2)%4],p[(k+1)%4]))>0),'collapsed wall cell');
  for(let j=0;j<levels.length-1;j++){const lo=levels[j],hi=levels[j+1];if(a&&i===1&&lo>=a.bottomY&&hi<=a.topY)continue;
   const b=p.map(v=>vertex(v,lo)),t=p.map(v=>vertex(v,hi));face(b);face(t.slice().reverse());for(let k=0;k<4;k++){const l=(k+1)%4;face([b[k],t[k],t[l],b[l]]);}
   volume=plus(volume,times(area(p),minus(binary(hi),binary(lo))));
  }
 }}
 const indices=[];for(const [a,b,c,d] of boundary.values())indices.push(a,b,c,a,c,d);
 const edges=new Map();for(let i=0;i<indices.length;i+=3){const [a,b,c]=indices.slice(i,i+3);for(const [u,v] of [[a,b],[b,c],[c,a]]){const k=u<v?u+':'+v:v+':'+u,e=edges.get(k)??[0,0];e[0]++;e[1]+=u<v?1:-1;edges.set(k,e);}}
 check([...edges.values()].every(([n,s])=>n===2&&s===0),'nonmanifold wall boundary');
 return {version:1,contract:'STRUCTURA-v1',positions:Float64Array.from(vertices),indices:Uint32Array.from(indices),interiorRings:offsets,wallAreaM2:serial(wallArea),materialVolumeM3:serial(volume),apertureCount:apertures.length,physicalEvaluation:'not-performed'};
}
