// PROPAGATIO: weighted inward wavefront on strictly convex open rings.
import {triangulateSimpleLowerEnvelope} from './exact-planar.js';
import {binary,binaryRound,rational as q,plus as add,minus as sub,times as mul,compareRational as cmp,vectorDot as dot,vectorMinus as diff} from './exact-rational.js';
const zero=q(0n),half=q(1n,2n),div=(a,b)=>q(a.n*b.d,a.d*b.n),neg=a=>q(-a.n,a.d);
const cross=(a,b)=>sub(mul(a[0],b[1]),mul(a[1],b[0]));
const turn=(a,b,c)=>cross(diff(b,a),diff(c,a));
const key=a=>a.n+'/'+a.d,pk=p=>p.map(key).join(','),serial=a=>({n:String(a.n),d:String(a.d)});
const point=p=>p.map(serial),min=xs=>xs.reduce((a,b)=>cmp(a,b)<=0?a:b),max=xs=>xs.reduce((a,b)=>cmp(a,b)>=0?a:b);
const check=(ok,message)=>{if(!ok)throw new TypeError('PROPAGATIO '+message);};
// Strict support test also excludes self-crossing and duplicate vertices.
export function supportsConvexFront(ring){
 if(!Array.isArray(ring)||ring.length<3||ring.length>16||!ring.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)))return false;
 const r=ring.map(p=>p.map(binary)),s=turn(r[0],r[1],r[2]).n;
 return s!==0n&&r.every((a,i)=>r.every((p,j)=>j===i||j===(i+1)%r.length||turn(a,r[(i+1)%r.length],p).n*s>0n));
}
function hull(points){
 const a=[...new Map(points.map(p=>[pk(p),p])).values()].sort((a,b)=>cmp(a[0],b[0])||cmp(a[1],b[1]));
 if(a.length<3)return a;
 const chain=ps=>{const out=[];for(const p of ps){while(out.length>=2&&turn(out.at(-2),out.at(-1),p).n<=0n)out.pop();out.push(p);}return out;};
 return [...chain(a).slice(0,-1),...chain(a.slice().reverse()).slice(0,-1)];
}
// All event times and coordinates are exact for the represented metric coefficients.
// A snapshot is an explicit query, never a hidden time loop.
export function computeConvexFront({ring,speeds,times=[]}={}){
 check(supportsConvexFront(ring),'unsupported ring (strict convexity, 3..16 edges)');
 speeds=speeds??ring.map(()=>1);
 check(Array.isArray(speeds)&&speeds.length===ring.length&&speeds.every(v=>Number.isFinite(v)&&v>0),'positive edge speeds');
 check(Array.isArray(times)&&times.length<=128&&times.every(t=>Number.isFinite(t)&&t>=0),'snapshot times');
 const r=ring.map(p=>p.map(binary)),sign=turn(r[0],r[1],r[2]).n>0n?1:-1;
 const planes=r.map((a,i)=>{const d=diff(r[(i+1)%r.length],a),length=Math.hypot(...d.map(x=>binaryRound(x,64)));check(Number.isFinite(length)&&length>0,'edge length');const scale=mul(binary(length),binary(speeds[i])),n=[neg(d[1]),d[0]].map(x=>div(sign>0?x:neg(x),scale));return {n,c:neg(dot(n,a))};});
 const at=(f,p)=>add(dot(f.n,p),f.c),active=(p,t)=>planes.flatMap((f,i)=>cmp(at(f,p),t)===0?[i]:[]);
 const mesh=triangulateSimpleLowerEnvelope(ring,planes);check(mesh,'uncertified arrival partition');
 const coords=new Map(mesh.vertices.map(v=>[v.id,v.coordinates])),height=new Map([...coords].map(([id,p])=>[id,min(planes.map(f=>at(f,p)))]));
 const peak=max([...height.values()]);check(peak.n>0n,'empty positive front');
 const edges=new Map();for(const t of mesh.triangles){const face=planes.findIndex(f=>t.vertices.every(id=>cmp(at(f,coords.get(id)),height.get(id))===0));check(face>=0,'unresolved arrival facet');for(let i=0;i<3;i++){const a=t.vertices[i],b=t.vertices[(i+1)%3],k=[a,b].sort().join('|');if(edges.has(k))edges.get(k).faces.push(face);else edges.set(k,{a,b,faces:[face]});}}
 function section(t){
  if(cmp(t,peak)>0)return {points:[],sources:[],dimension:-1};
  const ps=[];for(const [id,p] of coords)if(cmp(height.get(id),t)===0)ps.push(p);
  for(const {a,b} of edges.values()){const u=height.get(a),v=height.get(b);if(cmp(u,t)*cmp(v,t)<0){const f=div(sub(t,u),sub(v,u)),p=coords.get(a),z=coords.get(b);ps.push(p.map((x,i)=>add(x,mul(f,sub(z[i],x)))));}}
  const poly=hull(ps),dimension=poly.length>2?2:poly.length-1;
  const sources=dimension===2?poly.map((a,i)=>active(a.map((x,j)=>mul(half,add(x,poly[(i+1)%poly.length][j]))),t)):[];
  check(dimension!==2||sources.every(s=>s.length===1),'uncertified section edge');
  return {points:poly,sources,dimension};
 }
 const serializeSection=s=>({points:s.points.map(point),edgeSources:s.sources,dimension:s.dimension});
 const eventTimes=new Map([[key(peak),peak]]);for(const [id,p] of coords){const t=height.get(id);if(t.n>0n&&active(p,t).length>=3)eventTimes.set(key(t),t);}
 const ordered=[...eventTimes.values()].sort(cmp),events=[];let previous=zero;
 for(let i=0;i<ordered.length;i++){const t=ordered[i],before=section(mul(half,add(previous,t))),after=i+1<ordered.length?section(mul(half,add(t,ordered[i+1]))):{sources:[]};const gone=before.sources.flat().filter(id=>!after.sources.flat().includes(id));
  if(gone.length||cmp(t,peak)===0)events.push({time:serial(t),kind:cmp(t,peak)===0?'terminal':'edge-collapse',disappearedEdges:gone.sort((a,b)=>a-b),front:serializeSection(section(t)),contacts:[...coords].filter(([id,p])=>cmp(height.get(id),t)===0&&active(p,t).length>=3).map(([,p])=>({point:point(p),edges:active(p,t)}))});previous=t;
 }
 const skeleton=[...edges.values()].filter(e=>e.faces.length===2&&e.faces[0]!==e.faces[1]).map(e=>({a:point(coords.get(e.a)),b:point(coords.get(e.b)),timeA:serial(height.get(e.a)),timeB:serial(height.get(e.b)),edges:e.faces.slice().sort((a,b)=>a-b)}));
 return {version:1,contract:'PROPAGATIO-convex-v1',metric:'binary64-length-rational-events',terminalTime:serial(peak),events,skeleton,snapshots:times.map(t=>({time:serial(binary(t)),...serializeSection(section(binary(t)))})),physicalEvaluation:'not-performed'};
}
