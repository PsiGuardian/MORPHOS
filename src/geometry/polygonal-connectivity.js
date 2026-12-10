// CONNECTIVITAS: bounded kinetic cycles, isolated reflex splits and edge collapses.
import {preparePolygonalFootprint} from '../form/polygonum.js';
import {detectFrontContacts} from './polygonal-division.js';
import {binary,binaryRound,rational as q,plus as add,minus as sub,times as mul,compareRational as cmp,vectorDot as dot,vectorMinus as diff} from './exact-rational.js';
const z=q(0n),half=q(1n,2n),div=(a,b)=>q(a.n*b.d,a.d*b.n),neg=a=>q(-a.n,a.d),cross=(a,b)=>sub(mul(a[0],b[1]),mul(a[1],b[0]));
const turn=(a,b,c)=>cross(diff(b,a),diff(c,a)),sumArea=r=>r.reduce((s,p,i)=>add(s,cross(p,r[(i+1)%r.length])),z);
const serial=v=>({n:String(v.n),d:String(v.d)}),pt=p=>p.map(serial),eq=(a,b)=>a.every((v,i)=>cmp(v,b[i])===0),mid=(a,b)=>mul(half,add(a,b));
const check=(v,m)=>{if(!v)throw new TypeError('CONNECTIVITAS '+m);};
// Collapse collinear runs only if they move together. Preserve original edge IDs.
function supports(ring,speeds,outer=true,offset=0){
 const r=ring.map(p=>p.map(binary)),ccw=sumArea(r).n>0n,es=r.map((a,i)=>({a,b:r[(i+1)%r.length],speed:speeds[i],sources:[offset+i]}));
 if(ccw!==outer){es.reverse();for(const e of es)[e.a,e.b]=[e.b,e.a];}
 for(let changed=true;changed;){changed=false;for(let i=0;i<es.length;i++){const j=(i+1)%es.length,a=es[i],b=es[j],u=diff(a.b,a.a),v=diff(b.b,b.a);if(cross(u,v).n!==0n)continue;check(dot(u,v).n>0n&&a.speed===b.speed,'incompatible collinear supports');a.b=b.b;a.sources.push(...b.sources);es.splice(j,1);changed=true;break;}}
 return es.map(e=>{const d=diff(e.b,e.a),len=binary(Math.hypot(...d.map(x=>binaryRound(x,64)))),n=[neg(d[1]),d[0]];return {d,n,c:dot(n,e.a),v:mul(len,binary(e.speed)),sources:e.sources};});
}
function graph(cycles,identity){const edges=[],vertices=[];for(const [ring,r] of cycles.entries()){const first=edges.length;for(const [edge,e] of r.entries())edges.push({...e,ring,edge,a:first+edge,b:first+(edge+1)%r.length});for(let i=0;i<r.length;i++){const a=r[(i+r.length-1)%r.length],b=r[i],det=cross(a.n,b.n);check(det.n!==0n,'parallel new neighbours');const solve=(u,v)=>[div(sub(mul(u,b.n[1]),mul(a.n[1],v)),det),div(sub(mul(a.n[0],v),mul(u,b.n[0])),det)];vertices.push({cacheKey:identity?identity(a)+':'+identity(b):null,ring,vertex:i,p:solve(a.c,b.c),v:solve(a.v,b.v),reflex:cross(a.d,b.d).n<0n,incident:[first+(i+r.length-1)%r.length,first+i]});}}if(identity)for(const e of edges)e.cacheKey=vertices[e.a].cacheKey+'>'+vertices[e.b].cacheKey;return {edges,vertices};}
const positions=(g,t)=>g.vertices.map(v=>v.p.map((x,i)=>add(x,mul(v.v[i],t))));
function section(g,t){const p=positions(g,t),rings=[];for(const e of g.edges)(rings[e.ring]??=[]).push(p[e.a]);return rings;}
// Check the open interval after surgery: positive directed edges, simple disjoint
// cycles with alternating nesting orientation. Event detection excludes further contacts until the next date.
function certify(g,t){const p=positions(g,t),rs=section(g,t);if(rs.some(r=>sumArea(r).n===0n)||g.edges.some(e=>dot(diff(p[e.b],p[e.a]),e.d).n<=0n))return false;
 const between=(x,a,b)=>cmp(x,a)>=0&&cmp(x,b)<=0||cmp(x,b)>=0&&cmp(x,a)<=0,on=(p,a,b)=>p.every((v,i)=>between(v,a[i],b[i]));
 const sign=q=>q.n>0n?1:q.n<0n?-1:0;
 for(let i=0;i<g.edges.length;i++)for(let j=i+1;j<g.edges.length;j++){const e=g.edges[i],f=g.edges[j];if(e.a===f.b||e.b===f.a)continue;const [a,b,c,d]=[p[e.a],p[e.b],p[f.a],p[f.b]];const u=sign(turn(a,b,c)),v=sign(turn(a,b,d)),w=sign(turn(c,d,a)),x=sign(turn(c,d,b));if(u*v<0&&w*x<0||!u&&on(c,a,b)||!v&&on(d,a,b)||!w&&on(a,c,d)||!x&&on(b,c,d))return false;}
 const inside=(p,r)=>{let odd=false;for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length];if((cmp(a[1],p[1])>0)!==(cmp(b[1],p[1])>0)&&sign(turn(a,b,p))===cmp(b[1],a[1]))odd=!odd;}return odd;};
 return rs.every((r,i)=>{const depth=rs.filter((s,j)=>i!==j&&inside(r[0],s)).length;return (sumArea(r).n>0n)===(depth%2===0);});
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
// Rebuild the regularized oriented boundary at a common event time. No mutation
// of the previous cycles. Ambiguous or noncertifiable arrangements are rejected.
function collectiveBoundary(g,t){
 const p=positions(g,t),key=p=>p.map(v=>v.n+'/'+v.d).join(','),points=[...new Map(p.map(p=>[key(p),p])).values()],fragments=new Map();
 for(const e of g.edges){const a=p[e.a],b=p[e.b];if(eq(a,b))continue;const d=diff(b,a),len=dot(d,d);
  const nodes=points.filter(x=>turn(a,b,x).n===0n&&dot(diff(x,a),d).n>=0n&&cmp(dot(diff(x,a),d),len)<=0).sort((x,y)=>cmp(dot(diff(x,a),d),dot(diff(y,a),d)));
  for(let i=1;i<nodes.length;i++){const u=key(nodes[i-1]),v=key(nodes[i]),k=u<v?u+'|'+v:v+'|'+u,f={u,v,a:nodes[i-1],b:nodes[i],support:e};if(!fragments.has(k))fragments.set(k,[]);fragments.get(k).push(f);}
 }
 const remain=[];for(const fs of fragments.values()){const a=fs[0],forward=fs.filter(f=>f.u===a.u),reverse=fs.filter(f=>f.u!==a.u);if(forward.length===reverse.length)continue;if(fs.length!==1)return null;remain.push(a);}
 const outgoing=new Map(),incoming=new Map();for(const f of remain){for(const [m,k] of [[outgoing,f.u],[incoming,f.v]]){if(!m.has(k))m.set(k,[]);m.get(k).push(f);}}
 const successor=new Map();
 // The occupied region lies to the left: follow the first clockwise ray
 // from the reversed incoming ray. Compare angular sectors using rationals.
 for(const [k,ins] of incoming){const outs=outgoing.get(k);if(!outs||outs.length!==ins.length)return null;
  for(const a of ins){const ref=diff(a.a,a.b),coords=f=>{const d=diff(f.b,f.a);return [dot(ref,d),neg(cross(ref,d))];},sector=v=>v[1].n>0n||v[1].n===0n&&v[0].n>=0n?0:1;
   const sorted=outs.map(f=>({f,v:coords(f)})).sort((a,b)=>sector(a.v)-sector(b.v)||-Math.sign(Number(cross(a.v,b.v).n)));
   if(sorted.length>1&&sector(sorted[0].v)===sector(sorted[1].v)&&cross(sorted[0].v,sorted[1].v).n===0n)return null;
   successor.set(a,sorted[0].f);
  }
 }
 if(new Set(successor.values()).size!==remain.length)return null;
 const seen=new Set(),cycles=[];for(const f of remain){if(seen.has(f))continue;let cur=f;const r=[];while(!seen.has(cur)){seen.add(cur);r.push(cur.support);cur=successor.get(cur);if(!cur)return null;}if(cur!==f)return null;
  // Co-moving collinear supports can be fused without losing source IDs.
  for(let change=true;change&&r.length>1;){change=false;for(let i=0;i<r.length;i++){const j=(i+1)%r.length,a=r[i],b=r[j];if(cross(a.n,b.n).n!==0n)continue;const k=a.n[0].n!==0n?0:1;if(dot(a.n,b.n).n<=0n||cmp(mul(a.c,b.n[k]),mul(b.c,a.n[k]))!==0||cmp(mul(a.v,b.n[k]),mul(b.v,a.n[k]))!==0)return null;r[i]={...a,sources:[...new Set([...a.sources,...b.sources])].sort((a,b)=>a-b)};r.splice(j,1);change=true;break;}}
  if(r.length<3)return null;cycles.push(r);
 }
 return cycles;
}
// Reconstruct positively oriented strips over the certified kinetic intervals.
// A strip carries its support and exact arrival time at every corner. The
// boundary chain telescopes through certified transactions; positive winding
// of every convex strip establishes exclusive coverage of the original region.
function sweptSurface(phases,expected){
 const faces=[],creases=[];let area=z,integral=z;
 for(const {from,to,g} of phases){
  const a=positions(g,from),b=positions(g,to);let phaseArea=z;
  for(const e of g.edges){
   const raw=[{p:a[e.a],t:from},{p:a[e.b],t:from},{p:b[e.b],t:to},{p:b[e.a],t:to}];
   const r=raw.filter((v,i)=>!eq(v.p,raw[(i+3)%4].p));
   check(r.length>=3&&r.every((v,i)=>turn(v.p,r[(i+1)%r.length].p,r[(i+2)%r.length].p).n>=0n),'nonconvex swept strip');
   check(r.every(({p,t})=>cmp(dot(e.n,p),add(e.c,mul(e.v,t)))===0),'swept support');
   const ar=mul(half,sumArea(r.map(v=>v.p)));check(ar.n>0n,'nonpositive swept strip');phaseArea=add(phaseArea,ar);
   for(let i=1;i<r.length-1;i++){const u=r[0],v=r[i],w=r[i+1],twice=turn(u.p,v.p,w.p);check(twice.n>=0n,'inverted swept triangle');integral=add(integral,div(mul(twice,add(add(u.t,v.t),w.t)),q(6n)));}
   faces.push({sources:e.sources.slice(),areaM2:serial(ar),corners:r.map(({p,t})=>({point:pt(p),time:serial(t)}))});
  }
  const balance=mul(half,sub(section(g,from).reduce((s,r)=>add(s,sumArea(r)),z),section(g,to).reduce((s,r)=>add(s,sumArea(r)),z)));
  check(cmp(phaseArea,balance)===0,'swept phase area');area=add(area,phaseArea);
  for(const v of g.vertices){const u=a[v.incident[1]],w=b[v.incident[1]];if(!eq(u,w))creases.push({a:pt(u),b:pt(w),from:serial(from),to:serial(to),kind:v.reflex?'valley':'hip',sources:v.incident.map(i=>g.edges[i].sources)});}
 }
 check(cmp(area,expected)===0,'swept footprint area');
 return {version:1,contract:'SUPERFICIES-v1',exactAreaM2:serial(area),arrivalIntegral:serial(integral),faces,creases,coverage:'oriented-strip-partition',physicalEvaluation:'not-performed'};
}
export function computeKineticFront({ring,rings,speeds,times=[],maxEvents=64,transactions='collective',schedule='cached',swept=false}={}){
 check(typeof swept==='boolean','swept option');check(transactions==='collective'||transactions==='legacy','transaction mode');check(schedule==='cached'||schedule==='scan','schedule mode');
 const multi=rings!==undefined;check(!multi||ring===undefined,'provide ring or rings');rings=multi?rings:[ring];
 check(Array.isArray(rings)&&rings.length>=1&&rings.length<=8&&rings.every(r=>Array.isArray(r)&&r.length>=3&&r.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)))&&rings.reduce((s,r)=>s+r.length,0)<=40,'ring budget');const expected=preparePolygonalFootprint(rings).mesh.exactArea;
 speeds=speeds===undefined?rings.map(r=>r.map(()=>1)):multi?speeds:[speeds];check(Array.isArray(speeds)&&speeds.length===rings.length&&speeds.every((v,i)=>Array.isArray(v)&&v.length===rings[i].length&&v.every(x=>Number.isFinite(x)&&x>0)),'speeds');check(Array.isArray(times)&&times.length<=128&&times.every(t=>Number.isFinite(t)&&t>=0)&&Number.isInteger(maxEvents)&&maxEvents>=1&&maxEvents<=64,'query budget');
 let offset=0;const initial=rings.map((r,i)=>{const e=supports(r,speeds[i],i===0,offset);offset+=r.length;return e;});const ids=new WeakMap();let uid=0;const identity=schedule==='cached'?e=>{if(!ids.has(e))ids.set(e,++uid);return ids.get(e);}:null,rootCache=identity?new Map():null;let cycles=initial,g=graph(cycles,identity),now=z,status='complete',reason=null;const events=[],phases=[],traces=[];let pending=null;
 while(cycles.length){const {first,contacts}=pending??detectFrontContacts(g.edges,g.vertices,now,rootCache);pending=null;if(!first){status='stopped';reason='no future event';break;}if(!certify(g,mid(now,first))){status='stopped';reason='uncertified open interval';break;}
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
  if(failure&&transactions==='collective'){try{const rebuilt=collectiveBoundary(g,first);if(rebuilt!==null){next=rebuilt;kind='collective';failure=null;}}catch(e){failure=e.message;}}
  let candidate;if(!failure&&next.length){try{candidate=graph(next,identity);pending=detectFrontContacts(candidate.edges,candidate.vertices,first,rootCache);const future=pending.first;if(!sameBoundary(at,section(candidate,first))||!future||!certify(candidate,mid(first,future)))failure='uncertified transaction';}catch(e){failure=e.message;}}
  if(!failure&&!next.length&&!sameBoundary(at,[]))failure='uncancelled terminal boundary';
  now=first;events.push({time:serial(now),kind:failure?'unresolved':kind,before:cycles.length,after:failure?null:next.length,contacts,removedSources:collapses.map(c=>cycles[c.ring][c.edge].sources)});
  if(failure){status='stopped';reason=failure;break;}cycles=next;g=candidate;if(events.length>=maxEvents&&cycles.length){status='stopped';reason='event budget';break;}
 }
 const snapshots=times.map(t=>{const x=binary(t),p=phases.find(p=>cmp(x,p.from)>=0&&cmp(x,p.to)<0);if(p)return {time:serial(x),status:cmp(x,p.from)===0&&p.from.n>0n?'contact':'front',rings:section(p.g,x).map(r=>r.map(pt)),edgeSources:p.g.edges.map(e=>({ring:e.ring,edge:e.edge,sources:e.sources}))};if(status==='complete'&&cmp(x,now)>=0)return {time:serial(x),status:'extinct',rings:[]};if(cmp(x,now)===0&&events.at(-1)?.kind!=='unresolved'&&g)return {time:serial(x),status:'contact',rings:section(g,x).map(r=>r.map(pt))};return {time:serial(x),status:'unresolved',rings:null};});
 return {version:1,contract:'CONNECTIVITAS-v1',status,reason,reachedTime:serial(now),initialSources:initial.flat().map(e=>e.sources),...(multi?{sourceRings:rings.flatMap((r,j)=>r.map((_,i)=>({ring:j,edge:i})))}:{}),events,traces,snapshots,...(swept?{surface:status==='complete'?sweptSurface(phases,expected):null}:{}),physicalEvaluation:'not-performed'};
}
