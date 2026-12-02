// METAMORPHOSIS C11: native equal partition/fusion, derived lineage only.
import {initialPlasticitas,advancePlasticitas,projectPlasticitas} from './plasticitas.js';
import {projectPhysicalTransition} from '../projection/physical-observation.js';
import {canonical,id,fields} from '../core/validation.js';
const check=(x,m)=>{if(!x)throw Error('MORPHOS METAMORPHOSIS: '+m);};
const eq=(a,b)=>canonical(a)===canonical(b),copy=structuredClone;
const idx=a=>new Map(a.map(r=>[r.id,r]));
const key=(...x)=>JSON.stringify(x);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const near=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-10*Math.max(1,Math.abs(a),Math.abs(b));
const vec=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===3&&b.length===3&&a.every((x,i)=>near(x,b[i]));
const sort=a=>[...a].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
const own=(o,a)=>o.actors.find(x=>x.id===a);
const nets=(o,a)=>own(o,a).metabolism?.vascularNetworks??[];
const phases=['solidG','liquidG','vapourG'];
const stock=s=>new Map(s.materialStocks.flatMap(m=>phases.map(p=>[key(m.ref.id,m.ref.revision,p),BigInt(m[p])])));
const read=(m,k)=>m.get(k)??0n;
const scope=input=>({worldId:input.worldId,organismId:input.organismId,actorId:input.actorId,graph:copy(input.graph),bindings:copy(input.bindings),conduitBindings:copy(input.conduitBindings??[])});
const nextInput=(input,o,s)=>({...input,...s,observation:o,expectedRevision:o.revision});
const binding=(input,bodyId)=>input.bindings.find(b=>b.slotId===bodyId);
function regionKey(input,r){return key(input.worldId,input.organismId,r,'root');}
function freshRecord(regionId,bodyId,revision,parents){return {id:key(regionId,revision),regionId,bodyId,bornRevision:revision,retiredRevision:null,parents};}
function grammar(input,command){
 const o=input.observation,a=own(o,input.actorId),s=scope(input),b=binding(input,command.bodyId);
 check(a&&b&&a.segmentBodyIds.includes(command.bodyId)&&a.mechanicalBodyId!==command.bodyId,'bound secondary body required');
 check(command.actor===input.actorId&&command.expectedRevision===o.revision,'command scope');
 id(command.id);const split=command.kind==='split-anatomical-body';
 const other=split?command.newBodyId:command.otherBodyId;id(other);id(command.seamJointId);
 const r=s.graph.regions.find(x=>x.id===b.regionId);check(r,'region binding');
 if(split){
  check([0,1,2].includes(command.axis)&&!o.bodies.some(x=>x.id===other)&&!o.slots.some(x=>x.id===other)&&!s.graph.regions.some(x=>x.id===other||x.attachment===other)&&!o.joints.some(x=>x.id===command.seamJointId),'fresh split identity');
  s.graph.regions.push({...copy(r),id:other,attachment:other,parent:r.id});
  s.bindings.push({...copy(b),regionId:other,attachmentId:other,slotId:other});
 }else{
  check(command.kind==='merge-anatomical-bodies','grammar operation');
  const child=binding(input,other),cr=s.graph.regions.find(x=>x.id===child?.regionId);
  check(child&&cr?.parent===r.id&&!s.graph.regions.some(x=>x.parent===cr.id),'merge requires leaf sibling');
  s.graph.regions=s.graph.regions.filter(x=>x.id!==cr.id);s.bindings=s.bindings.filter(x=>x.regionId!==cr.id);
 }
 check(!(s.conduitBindings??[]).some(x=>[command.bodyId,other].includes(x.slotId)),'allocated conduit topology unsupported');
 return s;
}
export function proposeMetamorphosis(input,command){
 projectPlasticitas(input);
 const split=command?.kind==='split-anatomical-body';
 fields(command,split?['id','kind','expectedRevision','actor','bodyId','newBodyId','axis','seamJointId']:['id','kind','expectedRevision','actor','bodyId','otherBodyId','seamJointId'],split?['vascularPartition']:[]);
 const s=grammar(input,command);
 const o=input.observation,b=o.bodies.find(x=>x.id===command.bodyId),a=o.slots.find(x=>x.id===command.bodyId);
 check(b?.shape.kind==='box'&&a?.porosity===0&&a.geometryModel==='reduced-column-volume','condensed box required');
 if(split)check([...stock(a).values()].every(g=>g%2n===0n),'integer half stocks required');
 return {version:1,contract:'MTA-C11-proposal',command:copy(command),nextScope:s,status:'proposal-not-admitted'};
}
function verifyVascular(before,after,r,split,actorId,other){
 const a=nets(before,actorId),b=nets(after,actorId),m=r.vascularMigration;
 check(a.length===b.length,'network count');
 const declC=c=>({bodyId:c.bodyId,role:c.role,referenceG:c.referenceG,referencePressurePa:c.referencePressurePa,stiffnessPaPerG:c.stiffnessPaPerG,minG:c.minG,maxG:c.maxG});
 const declE=e=>({id:e.id,a:e.a,b:e.b,conductanceGPerPaS:e.conductanceGPerPaS,maxRateGps:e.maxRateGps});
 for(const x of a){
  const y=b.find(n=>n.networkId===x.networkId);check(y,'network identity');
  if(m?.networkId!==x.networkId){check(eq(x,y),'unrelated network mutation');continue;}
  check(!x.pump&&!y.pump&&!x.perfusion&&!y.perfusion&&!x.regeneration&&!y.regeneration&&!x.aeternitas&&!y.aeternitas&&!x.perturbation&&!y.perturbation&&x.elapsedS===0&&y.elapsedS===0&&eq(x.constituent,y.constituent),'passive network required');
  check(m.kind===(split?'partition':'fusion')&&m.partition?.bodyId===r.bodyId&&m.partition?.newBodyId===other&&m.partition.networkId===x.networkId&&m.physicalTimeDeltaS===0,'vascular migration scope');
  check(eq(x.compartments.map(declC),m.compartmentsBefore)&&eq(y.compartments.map(declC),m.compartmentsAfter)&&eq(x.edges.map(declE),m.edgesBefore)&&eq(y.edges.map(declE),m.edgesAfter),'vascular declarations');
  const p=(split?x:y).compartments.find(c=>c.bodyId===r.bodyId),d=(split?y:x).compartments.filter(c=>[r.bodyId,other].includes(c.bodyId));
  check(p&&d.length===2&&d.every(c=>c.referenceG*2===p.referenceG&&c.minG*2===p.minG&&c.maxG*2===p.maxG&&c.stiffnessPaPerG===p.stiffnessPaPerG*2&&c.referencePressurePa===p.referencePressurePa&&c.liquidG*2===p.liquidG&&near(c.pressurePa,p.pressurePa)),'pressure partition');
  const {fractions:f,...l}=x.ledger,{fractions:g,...q}=y.ledger;
  check(eq(l,q)&&m.retainedTransportG===l.transportedG&&m.retainedHandlingWorkUJ===l.handlingWorkUJ&&near(m.storageBeforeJ,m.storageAfterJ)&&near(m.pressureBeforePa,p.pressurePa)&&Array.isArray(m.pressureAfterPa)&&m.pressureAfterPa.length===(split?2:1)&&m.pressureAfterPa.every(v=>near(v,p.pressurePa)),'vascular ledger/pressure closure');
  check((split?y:x).edges.some(e=>e.id===m.partition.seamEdgeId&&e.a===r.bodyId&&e.b===other),'vascular seam');
 }
 check(!m||a.some(n=>n.networkId===m.networkId),'unknown vascular migration');
}
function verifyTopology(input,result,t){
 const a=input.observation,b=result.observation,r=t.receipt.result,split=t.receipt.kind==='split-anatomical-body',other=split?r.newBodyId:r.removedBodyId,seam=split?r.seamJointId:r.removedSeamJointId;
 check(r?.contractVersion===1&&r.actorId===input.actorId&&r.physicalTimeDeltaS===0&&r.workUJ===0&&a.physicalTimeS===b.physicalTimeS&&eq(a.balances,b.balances)&&eq(a.links,b.links)&&eq(a.grips,b.grips),'native material/work/clock closure');
 const old=idx(a.bodies),now=idx(b.bodies),as=idx(a.slots),bs=idx(b.slots),left=r.bodyId;
 check(now.size===old.size+(split?1:-1)&&bs.size===as.size+(split?1:-1)&&old.has(left)&&now.has(left)&&(split?!old.has(other)&&now.has(other):old.has(other)&&!now.has(other)),'body topology');
 for(const [k,v] of old)if(k!==left&&k!==other)check(eq(v,now.get(k))&&eq(as.get(k),bs.get(k)),'unrelated body or stock mutation');
 for(const [k,v] of as)if(k!==left&&k!==other)check(eq(v,bs.get(k)),'unrelated stock mutation');
 const big=split?old.get(left):now.get(left),small=split?[now.get(left),now.get(other)]:[old.get(left),old.get(other)];
 check([big,...small].every(x=>x.shape.kind==='box'&&!x.fixed&&eq(x.orientationWXYZ,[1,0,0,0])&&eq(x.angularMomentumKgM2ps,[0,0,0])&&vec(x.velocityMps,big.velocityMps)),'co-translating box geometry');
 const axis=big.shape.halfM.findIndex((v,i)=>small[0].shape.halfM[i]*2===v);
 check(axis>=0&&(!split||axis===r.axis)&&small.every(x=>x.shape.halfM.every((v,i)=>v*(i===axis?2:1)===big.shape.halfM[i]))&&small.every((x,j)=>vec(x.positionM,big.positionM.map((v,i)=>v+(i===axis?(j?1:-1)*x.shape.halfM[i]:0)))),'equal partition geometry');
 const whole=stock((split?as:bs).get(left)),parts=[stock((split?bs:as).get(left)),stock((split?bs:as).get(other))];
 for(const k of new Set([...whole.keys(),...parts.flatMap(x=>[...x.keys()])]))check(read(parts[0],k)===read(parts[1],k)&&read(whole,k)===read(parts[0],k)+read(parts[1],k),'constituent partition');
 check(near(big.massKg,small[0].massKg+small[1].massKg)&&near(r.massKg,big.massKg)&&Array.isArray(r.constituentDeltaG)&&r.constituentDeltaG.length===a.balances.constituents.length&&r.constituentDeltaG.every(x=>x===0),'mass witness');
 for(const [pre,post,d] of [['momentumBeforeKgMps','momentumAfterKgMps','momentumDeltaKgMps'],['angularMomentumBeforeKgM2ps','angularMomentumAfterKgM2ps','angularMomentumDeltaKgM2ps']])check(vec(r[pre],r[post])&&vec(r[d],r[post].map((x,i)=>x-r[pre][i])),'momentum receipt');
 check(near(r.mechanicalEnergyBeforeJ,r.mechanicalEnergyAfterJ)&&near(r.mechanicalEnergyChangeJ,r.mechanicalEnergyAfterJ-r.mechanicalEnergyBeforeJ),'mechanical energy receipt');
 const x=own(a,input.actorId),y=own(b,input.actorId),expected=split?[...x.segmentBodyIds,other]:x.segmentBodyIds.filter(id=>id!==other);
 const strip=z=>{const {segmentBodyIds,metabolism,...rest}=z;return rest;};
 check(eq(strip(x),strip(y))&&eq([...expected].sort(),[...y.segmentBodyIds].sort())&&eq(a.actors.filter(z=>z.id!==x.id),b.actors.filter(z=>z.id!==x.id)),'actor continuity');
 const ja=idx(a.joints),jb=idx(b.joints),seamView=(split?jb:ja).get(seam);
 check(jb.size===ja.size+(split?1:-1)&&seamView?.kind==='ball'&&seamView.a===left&&seamView.b===other&&seamView.ownerBody===x.mechanicalBodyId&&(split?!ja.has(seam):!jb.has(seam)),'joint seam');
 check(Array.isArray(r.migratedJoints)&&new Set(r.migratedJoints.map(j=>j.jointId)).size===r.migratedJoints.length,'joint witnesses');
 const touched=[...ja.values()].filter(j=>j.id!==seam&&[j.a,j.b].some(k=>k===left||k===other));
 check(touched.length===r.migratedJoints.length,'joint witness coverage');
 for(const j of ja.values()){
  if(j.id===seam)continue;
  const n=jb.get(j.id),w=r.migratedJoints.find(w=>w.jointId===j.id);check(n,'retained joint');
  if(!w){check(eq(j,n),'unrelated joint mutation');continue;}
  check(eq(w.before,{a:j.a,b:j.b})&&eq(w.after,{a:n.a,b:n.b})&&j.ownerBody===n.ownerBody&&j.kind===n.kind&&vec(j.anchorAWorldM,n.anchorAWorldM)&&vec(j.anchorBWorldM,n.anchorBWorldM)&&vec(w.anchorAWorldM,n.anchorAWorldM)&&vec(w.anchorBWorldM,n.anchorBWorldM),'joint migration');
 }
 verifyVascular(a,b,r,split,input.actorId,other);
 return {r,split,other,seam,axis};
}
export function initialMetamorphosis(input){
 const current=initialPlasticitas(input),s=scope(input);
 return {version:1,contract:'MTA-C11',scope:s,current,regions:s.bindings.map(b=>freshRecord(regionKey(input,b.regionId),b.slotId,input.expectedRevision,[])),partitions:[],epochs:[],transformations:[]};
}
export function advanceMetamorphosis(checkpoint,input,result){
 check(checkpoint?.contract==='MTA-C11'&&checkpoint.version===1&&eq(checkpoint.scope,scope(input))&&eq(checkpoint.current.current,projectPlasticitas(input)),'checkpoint head');
 const t=projectPhysicalTransition(input.worldId,input.observation,result);check(t.status==='committed','committed revision required');
 const kind=t.receipt.kind;
 if(!['split-anatomical-body','merge-anatomical-bodies'].includes(kind))return {...copy(checkpoint),current:advancePlasticitas(checkpoint.current,input,result)};
 const {r,split,other,seam,axis}=verifyTopology(input,result,t),revision=result.observation.revision;
 const command={id:t.receipt.id,kind,actor:r.actorId,expectedRevision:input.expectedRevision,bodyId:r.bodyId,...(split?{newBodyId:other,axis,seamJointId:seam}:{otherBodyId:other,seamJointId:seam})};
 const s=grammar(input,command),c=copy(checkpoint);
 check(c.transformations.length<128&&!c.transformations.some(x=>x.transactionId===t.receipt.id),'transformation history budget');
 const parents=c.regions.filter(x=>x.retiredRevision===null&&[r.bodyId,...(split?[]:[other])].includes(x.bodyId));
 check(parents.length===(split?1:2),'active lineage');
 if(split){
  check(!c.regions.some(x=>x.bodyId===other)&&!c.partitions.some(x=>x.seamJointId===seam),'historical identity reuse');
  c.partitions.push({bodyId:r.bodyId,childBodyId:other,seamJointId:seam,axis,splitRevision:revision,mergedRevision:null});
 }else{
  const p=c.partitions.find(x=>x.bodyId===r.bodyId&&x.childBodyId===other&&x.seamJointId===seam&&x.mergedRevision===null);
  check(p&&p.axis===axis&&!c.partitions.some(x=>x.mergedRevision===null&&x!==p&&[r.bodyId,other].includes(x.bodyId)),'registered leaf partition');p.mergedRevision=revision;
 }
 for(const p of parents)p.retiredRevision=revision;
 const children=s.bindings.filter(b=>[r.bodyId,...(split?[other]:[])].includes(b.slotId)).map(b=>freshRecord(regionKey(input,b.regionId),b.slotId,revision,parents.map(p=>p.id)));
 check(children.length===(split?2:1),'new lineage');
 c.regions.push(...children);
 // Archive prior epoch exactly; topology changes never masquerade as ordinary transport.
 c.epochs.push({endRevision:input.expectedRevision,scope:c.scope,checkpoint:c.current});
 c.scope=s;c.current=initialPlasticitas(nextInput(input,result.observation,s));
 c.transformations.push({transactionId:t.receipt.id,revision,kind,parents:parents.map(p=>p.id),children:children.map(p=>p.id),receipt:copy(t.receipt)});
 return c;
}
export function replayMetamorphosis(initial,results=[]){
 let c=initialMetamorphosis(initial),input=initial;
 for(const r of results){c=advanceMetamorphosis(c,input,r);input=nextInput(input,r.observation,c.scope);}return c;
}
export function restoreMetamorphosis(checkpoint,initial,results=[]){
 const c=replayMetamorphosis(initial,results);check(eq(c,checkpoint),'historical checkpoint mismatch');return c;
}
