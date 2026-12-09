// CONNECTIVITAS: bounded kinetic cycles, isolated reflex splits and edge collapses.
import {preparePolygonalFootprint} from '../form/polygonum.js';
import {detectFrontContacts} from './polygonal-division.js';
import {binary,binaryRound,rational as q,plus as add,minus as sub,times as mul,compareRational as cmp,vectorDot as dot,vectorMinus as diff} from './exact-rational.js';
const z=q(0n),half=q(1n,2n),div=(a,b)=>q(a.n*b.d,a.d*b.n),neg=a=>q(-a.n,a.d),cross=(a,b)=>sub(mul(a[0],b[1]),mul(a[1],b[0]));
const turn=(a,b,c)=>cross(diff(b,a),diff(c,a)),sumArea=r=>r.reduce((s,p,i)=>add(s,cross(p,r[(i+1)%r.length])),z);
const serial=v=>({n:String(v.n),d:String(v.d)}),pt=p=>p.map(serial),eq=(a,b)=>a.every((v,i)=>cmp(v,b[i])===0),mid=(a,b)=>mul(half,add(a,b));
const check=(v,m)=>{if(!v)throw new TypeError('CONNECTIVITAS '+m);};
// Collapse collinear runs only if they move together. Preserve original edge IDs.
function supports(ring,speeds){
 const r=ring.map(p=>p.map(binary)),ccw=sumArea(r).n>0n,es=r.map((a,i)=>({a,b:r[(i+1)%r.length],speed:speeds[i],sources:[i]}));
 if(!ccw){es.reverse();for(const e of es)[e.a,e.b]=[e.b,e.a];}
 for(let changed=true;changed;){changed=false;for(let i=0;i<es.length;i++){const j=(i+1)%es.length,a=es[i],b=es[j],u=diff(a.b,a.a),v=diff(b.b,b.a);if(cross(u,v).n!==0n)continue;check(dot(u,v).n>0n&&a.speed===b.speed,'incompatible collinear supports');a.b=b.b;a.sources.push(...b.sources);es.splice(j,1);changed=true;break;}}
 return es.map(e=>{const d=diff(e.b,e.a),len=binary(Math.hypot(...d.map(x=>binaryRound(x,64)))),n=[neg(d[1]),d[0]];return {d,n,c:dot(n,e.a),v:mul(len,binary(e.speed)),sources:e.sources};});
}
function graph(cycles){const edges=[],vertices=[];for(const [ring,r] of cycles.entries()){const first=edges.length;for(const [edge,e] of r.entries())edges.push({...e,ring,edge,a:first+edge,b:first+(edge+1)%r.length});for(let i=0;i<r.length;i++){const a=r[(i+r.length-1)%r.length],b=r[i],det=cross(a.n,b.n);check(det.n!==0n,'parallel new neighbours');const solve=(u,v)=>[div(sub(mul(u,b.n[1]),mul(a.n[1],v)),det),div(sub(mul(a.n[0],v),mul(u,b.n[0])),det)];vertices.push({ring,vertex:i,p:solve(a.c,b.c),v:solve(a.v,b.v),reflex:cross(a.d,b.d).n<0n,incident:[first+(i+r.length-1)%r.length,first+i]});}}return {edges,vertices};}
const positions=(g,t)=>g.vertices.map(v=>v.p.map((x,i)=>add(x,mul(v.v[i],t))));
function section(g,t){const p=positions(g,t),rings=[];for(const e of g.edges)(rings[e.ring]??=[]).push(p[e.a]);return rings;}
// Check the open interval after surgery: positive directed edges, simple disjoint
// cycles, nonnested components. Event detection excludes further contacts until the next date.
function certify(g,t){const p=positions(g,t),rs=section(g,t);if(rs.some(r=>sumArea(r).n<=0n)||g.edges.some(e=>dot(diff(p[e.b],p[e.a]),e.d).n<=0n))return false;
 const between=(x,a,b)=>cmp(x,a)>=0&&cmp(x,b)<=0||cmp(x,b)>=0&&cmp(x,a)<=0,on=(p,a,b)=>p.every((v,i)=>between(v,a[i],b[i]));
 const sign=q=>q.n>0n?1:q.n<0n?-1:0;
 for(let i=0;i<g.edges.length;i++)for(let j=i+1;j<g.edges.length;j++){const e=g.edges[i],f=g.edges[j];if(e.a===f.b||e.b===f.a)continue;const [a,b,c,d]=[p[e.a],p[e.b],p[f.a],p[f.b]];const u=sign(turn(a,b,c)),v=sign(turn(a,b,d)),w=sign(turn(c,d,a)),x=sign(turn(c,d,b));if(u*v<0&&w*x<0||!u&&on(c,a,b)||!v&&on(d,a,b)||!w&&on(a,c,d)||!x&&on(b,c,d))return false;}
 const inside=(p,r)=>{let odd=false;for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length];if((cmp(a[1],p[1])>0)!==(cmp(b[1],p[1])>0)&&sign(turn(a,b,p))===cmp(b[1],a[1]))odd=!odd;}return odd;};
 return rs.every((r,i)=>rs.every((s,j)=>i===j||!inside(r[0],s)));
}
// Compare oriented boundary chains at the event, subdividing at all known endpoints.
// This also verifies cancellation of degenerate terminal cycles.
function sameBoundary(before,after){
 const points=[...before.flat(),...after.flat()],key=p=>p.map(v=>v.n+'/'+v.d).join(','),balances=new Map();
 for(const [rs,sign] of [[before,1],[after,-1]])for(const r of rs)for(let i=0;i<r.length;i++){
  const a=r[i],b=r[(i+1)%r.length];if(eq(a,b))continue;const d=diff(b,a),len=dot(d,d);
  const nodes=[...new Map(points.filter(p=>turn(a,b,p).n===0n&&dot(diff(p,a),d).n>=0n&&cmp(dot(diff(p,a),d),len)<=0).map(p=>[key(p),p])).values()].sort((p,v)=>cmp(dot(diff(p,a),d),dot(diff(v,a),d)));
  for(let j=1;j<nodes.length;j++){const u=key(nodes[j-1]),v=key(nodes[j]),k=u<v?u+'|'+v:v+'|'+u;balances.set(k,(balances.get(k)??0)+(u<v?sign:-sign));}
 }return [...balances.values()].every(n=>n===0);
}
export function computeKineticFront({ring,speeds,times=[],maxEvents=64}={}){
 check(Array.isArray(ring)&&ring.length>=3&&ring.length<=40&&ring.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)),'ring budget');preparePolygonalFootprint([ring]);
 speeds=speeds??ring.map(()=>1);check(Array.isArray(speeds)&&speeds.length===ring.length&&speeds.every(v=>Number.isFinite(v)&&v>0),'speeds');check(Array.isArray(times)&&times.length<=128&&times.every(t=>Number.isFinite(t)&&t>=0)&&Number.isInteger(maxEvents)&&maxEvents>=1&&maxEvents<=64,'query budget');
 const initial=supports(ring,speeds);let cycles=[initial],g=graph(cycles),now=z,status='complete',reason=null;const events=[],phases=[],traces=[];
 while(cycles.length){const {first,contacts}=detectFrontContacts(g.edges,g.vertices,now);if(!first){status='stopped';reason='no future event';break;}if(!certify(g,mid(now,first))){status='stopped';reason='uncertified open interval';break;}
  phases.push({from:now,to:first,g});const before=section(g,now),at=section(g,first);for(const v of g.vertices){const a=before[v.ring][v.vertex],b=at[v.ring][v.vertex];if(!eq(a,b))traces.push({a:pt(a),b:pt(b),from:serial(now),to:serial(first),sources:v.incident.map(i=>g.edges[i].sources)});}
  const terminal=new Set(at.flatMap((r,i)=>r.every(p=>turn(r[0],r.find(p=>!eq(p,r[0]))??r[0],p).n===0n)?[i]:[]));
  let next=cycles.filter((_,i)=>!terminal.has(i)),kind='terminal',failure=null;
  const relevant=contacts.filter(c=>c.kind==='edge-collapse'?!terminal.has(c.ring):!(terminal.has(c.vertex.ring)&&terminal.has(c.edge.ring)&&c.vertex.ring===c.edge.ring));
  const collapses=relevant.filter(c=>c.kind==='edge-collapse'),hits=relevant.filter(c=>c.kind==='vertex-edge-contact'&&c.interior);
  if(relevant.some(c=>c.kind==='vertex-edge-contact'&&c.vertex.ring!==c.edge.ring))failure='inter-component contact';
  else if(hits.length===1&&collapses.length===0&&relevant.length===1&&hits[0].vertex.reflex){const h=hits[0],i=h.vertex.ring,r=cycles[i],v=h.vertex.index,k=h.edge.index,ordered=r.slice(v).concat(r.slice(0,v)),j=(k-v+r.length)%r.length;const a=ordered.slice(0,j+1),b=ordered.slice(j);if(a.length<3||b.length<3)failure='degenerate split';else{next=cycles.flatMap((s,l)=>terminal.has(l)?[]:l===i?[a,b]:[s]);kind='split';}}
  else if(!hits.length&&collapses.length){const removed=new Map();for(const c of collapses){if(!removed.has(c.ring))removed.set(c.ring,new Set());removed.get(c.ring).add(c.edge);}
   // Endpoint contacts must involve an actually collapsed edge at the same point.
   if(relevant.some(c=>c.kind==='vertex-edge-contact'&&!collapses.some(e=>e.ring===c.vertex.ring&&JSON.stringify(e.point)===JSON.stringify(c.point))))failure='unresolved endpoint contact';
   else{next=cycles.flatMap((r,i)=>terminal.has(i)?[]:[r.filter((_,j)=>!removed.get(i)?.has(j))]);kind='collapse';if(next.some(r=>r.length<3))failure='degenerate collapse';}}
  else if(relevant.length)failure='unresolved simultaneous contact';
  let candidate;if(!failure&&next.length){try{candidate=graph(next);const future=detectFrontContacts(candidate.edges,candidate.vertices,first).first;if(!sameBoundary(at,section(candidate,first))||!future||!certify(candidate,mid(first,future)))failure='uncertified transaction';}catch(e){failure=e.message;}}
  if(!failure&&!next.length&&!sameBoundary(at,[]))failure='uncancelled terminal boundary';
  now=first;events.push({time:serial(now),kind:failure?'unresolved':kind,before:cycles.length,after:failure?null:next.length,contacts,removedSources:collapses.map(c=>cycles[c.ring][c.edge].sources)});
  if(failure){status='stopped';reason=failure;break;}cycles=next;g=candidate;if(events.length>=maxEvents&&cycles.length){status='stopped';reason='event budget';break;}
 }
 const snapshots=times.map(t=>{const x=binary(t),p=phases.find(p=>cmp(x,p.from)>=0&&cmp(x,p.to)<0);if(p)return {time:serial(x),status:cmp(x,p.from)===0&&p.from.n>0n?'contact':'front',rings:section(p.g,x).map(r=>r.map(pt)),edgeSources:p.g.edges.map(e=>({ring:e.ring,edge:e.edge,sources:e.sources}))};if(status==='complete'&&cmp(x,now)>=0)return {time:serial(x),status:'extinct',rings:[]};if(cmp(x,now)===0&&events.at(-1)?.kind!=='unresolved'&&g)return {time:serial(x),status:'contact',rings:section(g,x).map(r=>r.map(pt))};return {time:serial(x),status:'unresolved',rings:null};});
 return {version:1,contract:'CONNECTIVITAS-v1',status,reason,reachedTime:serial(now),initialSources:initial.map(e=>e.sources),events,traces,snapshots,physicalEvaluation:'not-performed'};
}
