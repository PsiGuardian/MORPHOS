// SPECIATIO C17 — observed human anatomy census and native biological genealogy.
// Host must authenticate a common published barrier and explicit actor associations.
import {BiologicalEventProjection} from '../projection/biological-events.js';
import {projectPhysicalWorld} from '../projection/physical-observation.js';
import {canonical,id,fields} from '../core/validation.js';
const check=(x,m)=>{if(!x)throw Error('MORPHOS SPECIATIO: '+m);};
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b),order=(a,b)=>a<b?-1:a>b?1:0;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const sorted=a=>[...a].sort((a,b)=>order(a.id,b.id));
const index=(a,k='id')=>new Map(a.map(r=>[r[k],r]));
const increment=(m,k,n=1)=>m.set(k,(m.get(k)??0)+n);
function bounds(t){
 fields(t,['maxExtentDistanceM','maxTopologyDistance']);
 check(finite(t.maxExtentDistanceM)&&t.maxExtentDistanceM>=0&&nat(t.maxTopologyDistance),'classification thresholds');
 return cp(t);
}
function shapeDescriptor(b){
 const g=b.geometry,s=b.native.shape;
 let extentM,volumeM3;
 if(s.kind==='box'){extentM=s.halfM.map(x=>2*x);volumeM3=extentM.reduce((a,x)=>a*x,1);}
 else if(s.kind==='sphere'){extentM=Array(3).fill(2*s.radiusM);volumeM3=4*Math.PI*s.radiusM**3/3;}
 else{extentM=[0,1,2].map(i=>Math.max(...g.verticesM.map(v=>v[i]))-Math.min(...g.verticesM.map(v=>v[i])));volumeM3=g.polyhedralVolumeM3;}
 check(extentM.every(x=>finite(x)&&x>0)&&finite(volumeM3)&&volumeM3>0,'shape descriptor');
 return {kind:s.kind,extentM:extentM.sort((a,b)=>a-b),volumeM3};
}
function descriptor(p,actorId){
 const a=p.actors.find(x=>x.id===actorId);
 check(a&&a.mechanicalBodyId!==null,'associated native actor');
 const owned=new Set([a.mechanicalBodyId,...a.segmentBodyIds]),bs=p.bodies.filter(b=>owned.has(b.native.id));
 check(owned.size===1+a.segmentBodyIds.length&&bs.length===owned.size&&bs.every(b=>!b.native.fixed&&b.native.massAuthority==='material-slot'),'complete material anatomy');
 const joints=p.joints.filter(j=>owned.has(j.native.a)||owned.has(j.native.b)).map(j=>j.native);
 check(joints.every(j=>owned.has(j.a)&&owned.has(j.b)&&j.ownerBody===a.mechanicalBodyId),'internal articular scope');
 const degrees=new Map([...owned].map(k=>[k,0])),topology=new Map(),geometry=new Map();
 for(const j of joints){increment(degrees,j.a);increment(degrees,j.b);increment(topology,'joint:'+j.kind);}
 for(const b of bs){
  const role=b.native.id===a.mechanicalBodyId?'primary':'segment',g=shapeDescriptor(b);
  increment(topology,role+':degree:'+degrees.get(b.native.id));
  const k=role+':'+g.kind;
  if(!geometry.has(k))geometry.set(k,[]);
  geometry.get(k).push(g);
 }
 const shapes=[...geometry].sort(([a],[b])=>order(a,b)).map(([key,rows])=>({key,extentsByRank:[0,1,2].map(i=>rows.map(r=>r.extentM[i]).sort((a,b)=>a-b)),volumesByRank:rows.map(r=>r.volumeM3).sort((a,b)=>a-b)}));
 return {version:1,contract:'SPC-C17-descriptor',bodyCount:bs.length,jointCount:joints.length,massKg:bs.reduce((s,b)=>s+b.native.massKg,0),topology:[...topology].sort(([a],[b])=>order(a,b)).map(([key,count])=>({key,count})),shapes};
}
export function describeExpressedMorphology(worldId,observation,actorId){
 check(observation?.schemaVersion===5,'physical v5 required');id(actorId);
 return descriptor(projectPhysicalWorld(worldId,observation),actorId);
}
function l1(a,b){const n=Math.max(a.length,b.length);let d=0;for(let i=1;i<=n;i++)d+=Math.abs((a.at(-i)??0)-(b.at(-i)??0));return d;}
export function compareExpressedMorphologies(a,b){
 check(a?.contract==='SPC-C17-descriptor'&&b?.contract==='SPC-C17-descriptor','descriptor contract');
 const x=index(a.topology,'key'),y=index(b.topology,'key'),g=index(a.shapes,'key'),h=index(b.shapes,'key');
 let topologyDistance=0,extentDistanceM=0,volumeDistanceM3=0;
 for(const k of new Set([...x.keys(),...y.keys()]))topologyDistance+=Math.abs((x.get(k)?.count??0)-(y.get(k)?.count??0));
 for(const k of new Set([...g.keys(),...h.keys()])){
  for(let i=0;i<3;i++)extentDistanceM+=l1(g.get(k)?.extentsByRank[i]??[],h.get(k)?.extentsByRank[i]??[]);
  volumeDistanceM3+=l1(g.get(k)?.volumesByRank??[],h.get(k)?.volumesByRank??[]);
 }
 check(nat(topologyDistance)&&finite(extentDistanceM)&&finite(volumeDistanceM3),'finite distances');
 return {topologyDistance,extentDistanceM,volumeDistanceM3,massDifferenceKg:Math.abs(a.massKg-b.massKg)};
}
function groups(rows,thresholds,population){
 const adj=rows.map(()=>[]),distances=[];
 for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
  const d=compareExpressedMorphologies(rows[i].descriptor,rows[j].descriptor);
  distances.push({a:rows[i].organismId,b:rows[j].organismId,...d});
  if(d.topologyDistance<=thresholds.maxTopologyDistance&&d.extentDistanceM<=thresholds.maxExtentDistanceM){adj[i].push(j);adj[j].push(i);}
 }
 const seen=new Set(),out=[];
 for(let i=0;i<rows.length;i++)if(!seen.has(i)){
  const todo=[i],members=[];seen.add(i);
  while(todo.length){const j=todo.pop();members.push(rows[j].organismId);for(const k of adj[j])if(!seen.has(k)){seen.add(k);todo.push(k);}}
  members.sort(order);out.push({members,count:members.length,shareOfObserved:members.length/rows.length,shareOfLiving:members.length/population});
 }
 return {method:'threshold-connected-components',thresholds,groups:out,distances,species:null};
}
function biological(worldId,view,lifecycle,includeAnimals=false){
 check(lifecycle?.afterTick===-1&&lifecycle.capabilities?.humanLineage===true,'full native human lineage required');
 check(!includeAnimals||lifecycle.capabilities.animalLineage===true,'full native animal lineage required');
 const p=new BiologicalEventProjection({worldId});p.apply({view,lifecycle});
 const origins=new Map(),deaths=new Map(),events=lifecycle.events.filter(e=>e.kind==='human'||includeAnimals&&e.kind==='animal');
 for(const e of events){if(e.type==='death')deaths.set(e.organismId,e);else origins.set(e.organismId,e);}
 const genealogy=[];
 for(const e of [...origins.values()].sort((a,b)=>a.tick-b.tick||order(a.organismId,b.organismId))){
  const parents=e.parents.map(k=>genealogy.find(r=>r.organismId===k));
  check(e.type==='founder'?e.tick===0&&parents.length===0:parents.length===2&&new Set(e.parents).size===2&&parents.every(r=>r&&r.bornTick<e.tick&&origins.get(r.organismId).kind===e.kind&&origins.get(r.organismId).species===e.species),'native parent chronology');
  const death=deaths.get(e.organismId);
  genealogy.push({organismId:e.organismId,bornTick:e.tick,deathTick:death?.tick??null,parents:cp(e.parents),generation:parents.length?1+Math.max(...parents.map(r=>r.generation)):0});
 }
 const live=view.organisms.filter(r=>r.kind==='human'||includeAnimals&&r.kind==='animal'),living=new Set(live.map(r=>r.id));
 check(living.size===live.length&&genealogy.filter(r=>r.deathTick===null).length===live.length&&genealogy.every(r=>living.has(r.organismId)===(r.deathTick===null)),'complete living human roster');
 for(const r of live){const e=origins.get(r.id);check(e&&eq(e.parents,r.parents)&&e.sex===r.sex,'native parent/sex observation');}
 return {genealogy,live,events};
}
export function initialSpeciatio(worldId,{includeAnimals=false}={}){
 id(worldId);check(typeof includeAnimals==='boolean','animal mode');return {version:1,contract:'SPC-C17',worldId,...(includeAnimals?{includeAnimals:true}:{}),frames:[],associations:[],genealogy:[],events:[],nativeHead:null,birthObservations:[]};
}
export function advanceSpeciatio(head,frame){
 check(head?.version===1&&head.contract==='SPC-C17'&&Array.isArray(head.frames)&&head.frames.length<128,'census history budget');
 fields(frame,['barrier','view','lifecycle','observation','associations','thresholds']);
 check(nat(frame.barrier)&&frame.barrier>0&&frame.view?.worldId===head.worldId&&frame.observation?.schemaVersion===5,'barrier scope');
 const {view,lifecycle,observation}=frame,t=bounds(frame.thresholds),previous=head.frames.at(-1),s=cp(head);
 if(previous){
  check(frame.barrier>previous.barrier&&view.tick>=previous.tick&&observation.revision>=previous.physicalRevision&&observation.physicalTimeS>=previous.physicalTimeS&&(view.tick>previous.tick||observation.revision>previous.physicalRevision),'monotone native boundary');
  if(view.tick===previous.tick)check(eq(view,head.nativeHead.view)&&eq(lifecycle,head.nativeHead.lifecycle),'same-tick biology changed');
  if(observation.revision===previous.physicalRevision)check(eq(observation,head.nativeHead.observation),'same-revision physics changed');
 }
 const {genealogy,live,events}=biological(head.worldId,view,lifecycle,head.includeAnimals===true);
 const byEvent=index(events,'eventId');check(head.events.every(e=>eq(e,byEvent.get(e.eventId))),'native history rewritten');
 if(previous)check(events.filter(e=>!head.events.some(x=>x.eventId===e.eventId)).every(e=>e.tick>previous.tick),'backdated lifecycle event');
 const living=index(live),p=projectPhysicalWorld(head.worldId,observation);
 check(Array.isArray(frame.associations)&&frame.associations.length<=128,'association budget');
 const binds=new Map(),actors=new Set(),bodies=new Set();
 for(const a of frame.associations){
  fields(a,['organismId','actorId']);id(a.actorId);check(living.has(a.organismId)&&!binds.has(a.organismId)&&!actors.has(a.actorId),'unique living association');
  const native=p.actors.find(x=>x.id===a.actorId);check(native&&native.mechanicalBodyId!==null,'native actor association');
  for(const body of [native.mechanicalBodyId,...native.segmentBodyIds]){check(!bodies.has(body),'shared physical body');bodies.add(body);}
  binds.set(a.organismId,a.actorId);actors.add(a.actorId);
  const old=s.associations.find(x=>x.organismId===a.organismId);
  if(old)check(old.actorId===a.actorId&&old.retiredTick===null,'association identity');
  else{check(!s.associations.some(x=>x.actorId===a.actorId),'historical actor reuse');s.associations.push({...cp(a),firstBarrier:frame.barrier,retiredTick:null});}
 }
 const lineage=index(genealogy,'organismId');
 for(const a of s.associations)if(a.retiredTick===null){
  if(living.has(a.organismId))check(binds.get(a.organismId)===a.actorId,'living association disappeared');
  else{const r=lineage.get(a.organismId);check(r&&r.deathTick!==null,'absence is not death');a.retiredTick=r.deathTick;}
 }
 const rows=[...binds].sort(([a],[b])=>order(a,b)).map(([organismId,actorId])=>{
  const a=p.actors.find(x=>x.id===actorId),body=p.bodies.find(b=>b.native.id===a.mechanicalBodyId),r=living.get(organismId);
  return {organismId,actorId,stage:r.stage??null,positionM:cp(body.native.positionM),descriptor:descriptor(p,actorId)};
 });
 const census={barrier:frame.barrier,tick:view.tick,physicalRevision:observation.revision,physicalTimeS:observation.physicalTimeS,gravityMps2:cp(observation.gravityMps2),livingCount:live.length,observedCount:rows.length,unobserved:live.filter(r=>!binds.has(r.id)).map(r=>r.id).sort(order),rows,classification:groups(rows,t,live.length),ecologicalDifferentiation:null};
 for(const r of genealogy.filter(r=>r.parents.length&&!head.genealogy.some(x=>x.organismId===r.organismId))){
  // Only a jointly observed earlier frame; never infer morphology at conception.
  const prior=[...head.frames].reverse().find(f=>f.tick<r.bornTick&&r.parents.every(k=>f.rows.some(x=>x.organismId===k)));
  const parentDistance=prior?compareExpressedMorphologies(...r.parents.map(k=>prior.rows.find(x=>x.organismId===k).descriptor)):null;
  s.birthObservations.push({child:r.organismId,parents:cp(r.parents),bornTick:r.bornTick,parentObservationBarrier:prior?.barrier??null,parentObservationTick:prior?.tick??null,parentDistance,meaning:'native-birth-not-reproductive-compatibility-estimate'});
 }
 s.frames.push(census);s.genealogy=genealogy;s.events=events;s.nativeHead={view:cp(view),lifecycle:cp(lifecycle),observation:cp(observation)};
 return s;
}
export function replaySpeciatio(worldId,frames,options){
 check(Array.isArray(frames)&&frames.length<=128,'census history budget');let s=initialSpeciatio(worldId,options);
 for(const frame of frames)s=advanceSpeciatio(s,frame);return s;
}
export function restoreSpeciatio(checkpoint,worldId,frames,options){
 const r=replaySpeciatio(worldId,frames,options);check(eq(r,checkpoint),'historical checkpoint mismatch');return r;
}
