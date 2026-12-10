// DIVISIO: first contact of moving support lines; exact regularized orthogonal erosion.
import {preparePolygonalFootprint} from '../form/polygonum.js';
import {binary,binaryRound,rational as q,plus as add,minus as sub,times as mul,compareRational as cmp,vectorDot as dot,vectorMinus as diff} from './exact-rational.js';
const zero=q(0n),half=q(1n,2n),div=(a,b)=>q(a.n*b.d,a.d*b.n),neg=a=>q(-a.n,a.d);
const cross=(a,b)=>sub(mul(a[0],b[1]),mul(a[1],b[0])),turn=(a,b,c)=>cross(diff(b,a),diff(c,a));
const key=a=>a.n+'/'+a.d,serial=a=>({n:String(a.n),d:String(a.d)}),point=p=>p.map(serial),sgn=a=>a.n>0n?1:a.n<0n?-1:0;
const check=(v,m)=>{if(!v)throw new TypeError('DIVISIO '+m);};
function validate(rings){check(Array.isArray(rings)&&rings.length>=1&&rings.length<=8&&rings.every(r=>Array.isArray(r)&&r.length>=3&&r.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)))&&rings.reduce((s,r)=>s+r.length,0)<=40,'ring budget');return preparePolygonalFootprint(rings).mesh.exactArea;}
// Shared event detector for affine trajectories, in absolute time.
export function detectFrontContacts(edges,vertices,after,rootCache=null){
 const at=(i,t)=>vertices[i].p.map((x,k)=>add(x,mul(vertices[i].v[k],t))),root=(a,b)=>b.n===0n?null:div(neg(a),b);
 const memo=(k,compute)=>{if(!rootCache||!k)return compute();if(rootCache.has(k))return rootCache.get(k);const v=compute();if(rootCache.size>=8192)rootCache.delete(rootCache.keys().next().value);rootCache.set(k,v);return v;};
 let first=null,contacts=[];
 const put=(t,event)=>{if(t===null||cmp(t,after)<=0)return;if(first===null||cmp(t,first)<0){first=t;contacts=[];}if(cmp(t,first)===0)contacts.push(event);};
 for(const [i,e] of edges.entries()){
  const a=vertices[e.a],b=vertices[e.b],t=memo(e.cacheKey?'c:'+e.cacheKey:null,()=>root(dot(diff(b.p,a.p),e.d),dot(diff(b.v,a.v),e.d)));
  if(t&&cmp(t,after)>0&&at(e.a,t).every((p,k)=>cmp(p,at(e.b,t)[k])===0))put(t,{kind:'edge-collapse',ring:e.ring,edge:e.edge,point:point(at(e.a,t))});
 }
 for(const [i,v] of vertices.entries())for(const [k,e] of edges.entries()){
  if(v.incident.includes(k))continue;
  const ts=memo(v.cacheKey&&e.cacheKey?'v:'+v.cacheKey+'|'+e.cacheKey:null,()=>{const a=sub(dot(e.n,v.p),e.c),b=sub(dot(e.n,v.v),e.v),ts=[];
   if(b.n!==0n)ts.push(root(a,b));else if(a.n===0n){for(const j of [e.a,e.b])ts.push(root(dot(diff(v.p,vertices[j].p),e.d),dot(diff(v.v,vertices[j].v),e.d)));}return ts;});
  for(const t of ts){if(!t||cmp(t,after)<=0||first&&cmp(t,first)>0)continue;const p=at(i,t),u=at(e.a,t),w=at(e.b,t);if(dot(diff(p,u),e.d).n<0n||dot(diff(w,p),e.d).n<0n)continue;put(t,{kind:'vertex-edge-contact',vertex:{ring:v.ring,index:v.vertex,reflex:v.reflex},edge:{ring:e.ring,index:e.edge},point:point(p),interior:dot(diff(p,u),e.d).n>0n&&dot(diff(w,p),e.d).n>0n});}
 }
 return {first,contacts,at};
}
// All support coefficients are exact after binary64 length approximation.
// This query stops at the first event; no post-event topology is inferred.
export function computeFirstFrontEvent({rings,speeds,times=[]}={}){
 validate(rings);check(Array.isArray(times)&&times.length<=128&&times.every(t=>Number.isFinite(t)&&t>=0),'snapshot times');
 speeds=speeds??rings.map(r=>r.map(()=>1));check(Array.isArray(speeds)&&speeds.length===rings.length&&speeds.every((s,j)=>Array.isArray(s)&&s.length===rings[j].length&&s.every(v=>Number.isFinite(v)&&v>0)),'positive speeds');
 const rr=rings.map(r=>r.map(p=>p.map(binary))),edges=[],vertices=[];
 for(const [j,r] of rr.entries()){
  const winding=sgn(r.reduce((s,p,i)=>add(s,cross(p,r[(i+1)%r.length])),zero));check(winding!==0,'ring orientation');const sign=winding*(j===0?1:-1),first=edges.length;
  for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],d=diff(b,a),length=Math.hypot(...d.map(x=>binaryRound(x,64)));check(Number.isFinite(length)&&length>0,'edge length');const n=[neg(d[1]),d[0]].map(x=>sign>0?x:neg(x));edges.push({ring:j,edge:i,n,c:dot(n,a),v:mul(binary(length),binary(speeds[j][i])),d,a:first+i,b:first+(i+1)%r.length});}
  for(let i=0;i<r.length;i++){const prev=edges[first+(i+r.length-1)%r.length],next=edges[first+i],det=cross(prev.n,next.n);check(det.n!==0n,'collinear consecutive edges');const solve=(a,b)=>[div(sub(mul(a,next.n[1]),mul(prev.n[1],b)),det),div(sub(mul(prev.n[0],b),mul(a,next.n[0])),det)];const reflex=sgn(turn(r[(i+r.length-1)%r.length],r[i],r[(i+1)%r.length]))*sign<0;vertices.push({ring:j,vertex:i,p:r[i],v:solve(prev.v,next.v),reflex,incident:[first+(i+r.length-1)%r.length,first+i]});}
 }
 const {first,contacts,at}=detectFrontContacts(edges,vertices,zero);
 check(first!==null,'no positive event certified');
 return {version:1,contract:'DIVISIO-first-event-v1',metric:'binary64-length-rational-events',firstTime:serial(first),contacts,vertices:vertices.map(v=>({ring:v.ring,vertex:v.vertex,reflex:v.reflex,origin:point(v.p),velocity:point(v.v)})),snapshots:times.map(t=>{const x=binary(t);return {time:serial(x),status:cmp(x,first)>0?'beyond-first-event':cmp(x,first)===0?'contact':'before-event',rings:cmp(x,first)>0?null:rr.map((r,j)=>vertices.map((v,i)=>[v,i]).filter(([v])=>v.ring===j).map(([,i])=>point(at(i,x))))};}),physicalEvaluation:'not-performed'};
}
// Orthogonal regularized erosion (L-infinity square, unit speed). The complement
// is partitioned into rectangles, expanded by t; the remaining open cells are exact.
// This is an offset query, not a general post-event straight skeleton.
export function supportsOrthogonalInset(rings){return Array.isArray(rings)&&rings.length>=1&&rings.length<=8&&rings.every(r=>Array.isArray(r)&&r.length>=4&&r.every((a,i)=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite)&&Array.isArray(r[(i+1)%r.length])&&((a[0]===r[(i+1)%r.length][0])!==(a[1]===r[(i+1)%r.length][1]))))&&rings.reduce((s,r)=>s+r.length,0)<=40;}
export function computeOrthogonalInset({rings,times=[]}={}){
 check(supportsOrthogonalInset(rings),'unsupported orthogonal rings');const initial=validate(rings);check(Array.isArray(times)&&times.length<=128&&times.every(t=>Number.isFinite(t)&&t>=0),'snapshot times');
 // All dyadic coordinates and queried times share an integer lattice, doubled for midpoint events.
 const rr=rings.map(r=>r.map(p=>p.map(binary))),tt=times.map(binary),den=[...rr.flat(2),...tt].reduce((d,v)=>v.d>d?v.d:d,1n)*4n;
 const integer=v=>v.n*(den/v.d),rat=v=>q(v,den),out=v=>serial(rat(v)),sort=(a,b)=>a<b?-1:a>b?1:0,uniq=a=>[...new Set(a)].sort(sort);
 const r=rr.map(r=>r.map(p=>p.map(integer))),xs=uniq(r.flat().map(p=>p[0])),ys=uniq(r.flat().map(p=>p[1]));
 const inside=(x2,y2)=>{let odd=false;for(const ring of r)for(let i=0;i<ring.length;i++){const [x,y]=ring[i],[u,v]=ring[(i+1)%ring.length];if((2n*y>y2)!==(2n*v>y2)&&2n*x>x2)odd=!odd;}return odd;};
 const voids=[];let area=0n;for(let i=1;i<xs.length;i++)for(let j=1;j<ys.length;j++){const b=[xs[i-1],ys[j-1],xs[i],ys[j]];if(inside(b[0]+b[2],b[1]+b[3]))area+=(b[2]-b[0])*(b[3]-b[1]);else voids.push(b);}
 check(cmp(q(area,den*den),initial)===0,'initial area mismatch');
 const maxT=(xs.at(-1)-xs[0]<ys.at(-1)-ys[0]?xs.at(-1)-xs[0]:ys.at(-1)-ys[0])/2n;
 function section(t,geometry=false){
  const loX=xs[0]+t,hiX=xs.at(-1)-t,loY=ys[0]+t,hiY=ys.at(-1)-t;
  if(loX>=hiX||loY>=hiY)return {area:0n,components:[]};
  const obstacles=voids.map(([a,b,c,d])=>[a-t>loX?a-t:loX,b-t>loY?b-t:loY,c+t<hiX?c+t:hiX,d+t<hiY?d+t:hiY]).filter(([a,b,c,d])=>a<c&&b<d);
  const xx=uniq([loX,hiX,...obstacles.flatMap(b=>[b[0],b[2]])]),yy=uniq([loY,hiY,...obstacles.flatMap(b=>[b[1],b[3]])]),nx=xx.length,ny=yy.length;
  const ix=new Map(xx.map((x,i)=>[x,i])),iy=new Map(yy.map((y,i)=>[y,i])),delta=new Int32Array(nx*ny),idx=(i,j)=>i*ny+j;
  for(const [a,b,c,d] of obstacles){const i=ix.get(a),j=iy.get(b),k=ix.get(c),l=iy.get(d);delta[idx(i,j)]++;delta[idx(k,j)]--;delta[idx(i,l)]--;delta[idx(k,l)]++;}
  const open=new Uint8Array(nx*ny);for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){const k=idx(i,j);delta[k]+=(i?delta[idx(i-1,j)]:0)+(j?delta[idx(i,j-1)]:0)-(i&&j?delta[idx(i-1,j-1)]:0);if(i<nx-1&&j<ny-1&&delta[k]===0)open[k]=1;}
  const components=[];let total=0n;for(let i=0;i<nx-1;i++)for(let j=0;j<ny-1;j++){const start=idx(i,j);if(open[start]!==1)continue;const queue=[[i,j]],cells=[],boundary=[];open[start]=2;let sum=0n;
   for(let p=0;p<queue.length;p++){const [a,b]=queue[p],x=xx[a],y=yy[b],u=xx[a+1],v=yy[b+1];sum+=(u-x)*(v-y);cells.push([x,y,u,v]);
    for(const [c,d,edge] of [[a,b-1,[[x,y],[u,y]]],[a+1,b,[[u,y],[u,v]]],[a,b+1,[[u,v],[x,v]]],[a-1,b,[[x,v],[x,y]]]]){const k=idx(c,d);if(c<0||d<0||c>=nx-1||d>=ny-1||!open[k]){if(geometry)boundary.push(edge);continue;}if(open[k]===1){open[k]=2;queue.push([c,d]);}}
   }total+=sum;components.push({area:sum,cells,boundary});
  }return {area:total,components};
 }
 // Changes in grid order can occur only when oppositely translated coordinates meet.
 const candidates=uniq([maxT,...[xs,ys].flatMap(a=>a.flatMap((x,i)=>a.slice(i+1).map(y=>(y-x)/2n)))]).filter(t=>t>0n&&t<=maxT);
 check(candidates.length<=400,'event budget');const events=[];let previous=section(0n),last=0n;
 for(const [i,t] of candidates.entries()){
  const next=candidates[i+1]??(t+den),before=section((last+t)/2n),after=section((t+next)/2n);
  const counts=before.components.map(()=>0);for(const c of after.components){const [x,y,u,v]=c.cells[0],p=before.components.findIndex(b=>b.cells.some(([a,d,e,f])=>2n*a<x+u&&x+u<2n*e&&2n*d<y+v&&y+v<2n*f||2n*a<=x+u&&x+u<=2n*e&&2n*d<=y+v&&y+v<=2n*f));check(p>=0,'nonmonotone component');counts[p]++;}
  const splits=counts.filter(n=>n>1).length,extinctions=counts.filter(n=>n===0).length;
  if(splits||extinctions)events.push({time:out(t),before:before.components.length,after:after.components.length,splits,extinctions});
  previous=after;last=t;if(!previous.components.length)break;
 }
 const snapshot=t=>{const s=section(t,true);return {time:out(t),areaM2:serial(q(s.area,den*den)),components:s.components.map(c=>({areaM2:serial(q(c.area,den*den)),rectangles:c.cells.map(b=>b.map(out)),boundary:c.boundary.map(e=>e.map(p=>p.map(out)))}))};};
 return {version:1,contract:'DIVISIO-orthogonal-inset-v1',metric:'unit-speed-orthogonal-regularized-erosion',events,snapshots:tt.map(t=>snapshot(integer(t))),physicalEvaluation:'not-performed'};
}
