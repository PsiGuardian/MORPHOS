// LOGISTICA C31 — native sampled transport of existing mapped solid bodies.
// No teleportation, invented container contents, locomotion controller or live admission.
import {projectPhysicalWorld,projectPhysicalTransition} from '../projection/physical-observation.js';
import {describeObservedComposition} from '../form/compositio.js';
import {canonical,id,fields,integer,number,vec} from '../core/validation.js';
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b),order=(a,b)=>a<b?-1:a>b?1:0;
const check=(x,m)=>{if(!x)throw Error('MORPHOS LOGISTICA: '+m);};
const nat=x=>Number.isSafeInteger(x)&&x>=0,uniq=a=>new Set(a).size===a.length;
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const close=(a,b)=>Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(a),Math.abs(b));
const sum=a=>a.reduce((n,x)=>{check(nat(x)&&nat(n+x),'integer ledger');return n+x;},0);
function ports(provider){const p=provider?.cinematicaPhysicalWorldPort,o=provider?.physicalObservationPortV5;check(p?.version===5&&o?.version===5,'native v5 required');return {p,o};}
function restore(provider,baseline){const {p}=ports(provider),s=p.restore(cp(baseline));check(eq(p.checkpoint(s),baseline),'baseline witness');p.audit(s);return s;}
function sample(worldId,v,cargoId,actorIds){
 projectPhysicalWorld(worldId,v);
 const b=v.bodies.find(b=>b.id===cargoId),slot=b&&v.slots.find(s=>s.id===b.materialSlotId);
 check(b&&!b.fixed&&slot&&b.massAuthority==='material-slot'&&eq(b.positionM,slot.positionM)&&eq(b.materialStocks,slot.materialStocks)&&close(b.massKg*1000,slot.massG)&&slot.massG>0,'mapped moving cargo');
 check(slot.materialStocks.every(m=>m.liquidG===0&&m.vapourG===0),'solid cargo only');
 const allOwned=new Set(v.actors.flatMap(a=>[a.mechanicalBodyId,...a.segmentBodyIds]));check(!allOwned.has(cargoId),'cargo is not anatomy');
 const actors=actorIds.map(actorId=>{const a=v.actors.find(x=>x.id===actorId);check(a&&a.mechanicalBodyId!==null,'bound actor');return {actorId,bodyIds:[a.mechanicalBodyId,...a.segmentBodyIds],positionM:cp(a.positionM),workRemainingUJ:a.workRemainingUJ};});
 const grips=v.grips.filter(g=>g.b===cargoId&&g.status==='active').map(g=>{
  const a=actors.find(a=>a.bodyIds.includes(g.a));check(a,'cargo grip outside participant scope');
  return {id:g.id,group:g.group,actorId:a.actorId,manipulatorBodyId:g.a,anchorALocalM:cp(g.anchorALocalM),anchorBLocalM:cp(g.anchorBLocalM),status:g.status};
 });
 return {revision:v.revision,physicalTimeS:v.physicalTimeS,cargo:{bodyId:cargoId,slotId:slot.id,massG:slot.massG,materialStocks:cp(slot.materialStocks),positionM:cp(b.positionM),orientationWXYZ:cp(b.orientationWXYZ),velocityMps:cp(b.velocityMps),shape:cp(b.shape)},actors,grips};
}
function scope(c){fields(c,['cargoId','actorIds']);id(c.cargoId);check(Array.isArray(c.actorIds)&&c.actorIds.length>=1&&c.actorIds.length<=8&&uniq(c.actorIds),'participant scope');c.actorIds.forEach(id);return cp(c);}
export function describeLogisticConfiguration(provider,worldId,baseline,configuration){
 id(worldId);const c=scope(configuration),{o}=ports(provider),s=restore(provider,baseline),v=o.world(s,{includeContacts:false}),observation=sample(worldId,v,c.cargoId,c.actorIds);
 return {version:1,contract:'LOG-C31-description',worldId,observation,geometry:describeObservedComposition(worldId,v,{rootRole:'cargo',bindings:[{role:'cargo',bodyId:c.cargoId},...observation.actors.flatMap((a,i)=>a.bodyIds.map((bodyId,j)=>({role:'actor-'+i+'-'+j,bodyId})))]}),containerCapacity:null,containedMatter:null,transportFunction:null};
}
function validatePlan(plan,c){
 fields(plan,['id','budgets','stages','goal']);id(plan.id);check(plan.id.length<=40,'plan id length');
 fields(plan.goal,['directionXYZ','minProgressM','requireReleased'],['destination']);vec(plan.goal.directionXYZ,3,-1,1,'goal direction');check(close(Math.hypot(...plan.goal.directionXYZ),1),'unit direction');number(plan.goal.minProgressM,1e-9,100,'progress');check(typeof plan.goal.requireReleased==='boolean','release goal');
 if(plan.goal.destination!==undefined){fields(plan.goal.destination,['positionM','toleranceM']);vec(plan.goal.destination.positionM,3,-1e4,1e4,'destination');number(plan.goal.destination.toleranceM,1e-9,100,'destination tolerance');}
 check(Array.isArray(plan.budgets)&&plan.budgets.length===c.actorIds.length&&uniq(plan.budgets.map(b=>b.actorId)),'participant budgets');
 for(const b of plan.budgets){fields(b,['actorId','maxWorkUJ']);check(c.actorIds.includes(b.actorId)&&nat(b.maxWorkUJ),'work budget');}
 check(Array.isArray(plan.stages)&&plan.stages.length>=1&&plan.stages.length<=32,'stage budget');
 const groups=new Map();let totalTime=0,moves=0;
 for(const t of plan.stages){
  if(t.kind==='load'){
   fields(t,['kind','actorId','manipulatorBodyId','group','grip']);[t.actorId,t.manipulatorBodyId,t.group].forEach(id);check(t.group.length<=32&&c.actorIds.includes(t.actorId)&&!groups.has(t.group),'unique load group');
   fields(t.grip,['contactIndices','preloadN','maxForceN','maxTorqueNm','releaseDistanceM']);
   check(Array.isArray(t.grip.contactIndices)&&t.grip.contactIndices.length>=1&&t.grip.contactIndices.length<=4&&uniq(t.grip.contactIndices)&&t.grip.contactIndices.every(i=>Number.isInteger(i)&&i>=0&&i<4),'grip indices');
   groups.set(t.group,{actorId:t.actorId,active:true});
  }else if(t.kind==='move'){
   fields(t,['kind','durationS','substeps','iterations','skinM','wrenches','requiredGroups']);number(t.durationS,.001,.1,'duration');totalTime+=t.durationS;moves++;
   integer(t.substeps,1,16,'substeps');integer(t.iterations,1,64,'iterations');number(t.skinM,1e-6,.01,'skin');
   check(Array.isArray(t.wrenches)&&t.wrenches.length>=1&&t.wrenches.length<=c.actorIds.length&&uniq(t.wrenches.map(x=>x.actor)),'wrenches');
   for(const w of t.wrenches){fields(w,['actor','forceN','torqueNm']);check(c.actorIds.includes(w.actor),'participant wrench');vec(w.forceN,3,-1e6,1e6,'force');vec(w.torqueNm,3,-1e6,1e6,'torque');}
   check(Array.isArray(t.requiredGroups)&&t.requiredGroups.length>=1&&uniq(t.requiredGroups)&&t.requiredGroups.every(g=>groups.get(g)?.active),'active planned groups');
  }else if(t.kind==='unload'){
   fields(t,['kind','actorId','group']);const g=groups.get(t.group);check(g?.active&&g.actorId===t.actorId,'release ownership');g.active=false;
  }else throw Error('MORPHOS LOGISTICA: unsupported stage');
 }
 check(moves>0&&totalTime<=1,'duration budget');
 return cp(plan);
}
export function trialLogisticTransport(provider,worldId,baseline,configuration,plan){
 const c=scope(configuration),protocol=validatePlan(plan,c),{p,o}=ports(provider),source=restore(provider,baseline);let s=source,v=o.world(s,{includeContacts:false});
 const initial=sample(worldId,v,c.cargoId,c.actorIds);
 check(initial.grips.length===0,'initial cargo must be ungripped');
 // This release tracks one existing solid load, not a joined cargo assembly.
 check(!v.joints.some(j=>j.a===c.cargoId||j.b===c.cargoId)&&!v.links.some(l=>!l.broken&&(l.a===c.cargoId||l.b===c.cargoId)),'independent cargo body');
 const groups=new Map(),journal=[],samples=[initial],interruptions=[],debits=new Map(c.actorIds.map(id=>[id,0]));let refusal=null;
 for(const [i,t] of protocol.stages.entries()){
  const before=samples.at(-1),tag='log:'+protocol.id+':'+i;let command;
  const group=g=>'log:'+protocol.id+':'+g;
  if(t.kind==='load'){
   check(before.actors.find(a=>a.actorId===t.actorId).bodyIds.includes(t.manipulatorBodyId),'owned manipulator');
   check(!v.grips.some(g=>g.group===group(t.group)),'fresh grip identity');
   command={id:tag,expectedRevision:v.revision,kind:'funded-constrain',actor:t.actorId,manipulatorBody:t.manipulatorBodyId,body:c.cargoId,group:group(t.group),constraintKind:'grip',...cp(t.grip)};
  }else if(t.kind==='unload'){
   if(!before.grips.some(g=>g.group===group(t.group)&&g.actorId===t.actorId)){interruptions.push({stage:i,kind:'grip-unavailable-before-release',group:t.group});break;}
   command={id:tag,expectedRevision:v.revision,kind:'release-constraint',actor:t.actorId,group:group(t.group)};
  }else{
   const absent=t.requiredGroups.filter(g=>!before.grips.some(x=>x.group===group(g)));
   if(absent.length){interruptions.push({stage:i,kind:'required-grip-unavailable',groups:absent});break;}
   command={id:tag,expectedRevision:v.revision,kind:'advance',durationS:t.durationS,substeps:t.substeps,iterations:t.iterations,skinM:t.skinM,wrenches:cp(t.wrenches)};
  }
  const saved=p.checkpoint(s);let r;
  try{r=o.stepWorld(s,command,{includeContacts:false});}catch(e){if(!(e instanceof RangeError))throw e;check(eq(p.checkpoint(s),saved),'native refusal mutated baseline');refusal={stage:i,reason:String(e.message),kind:'native-refused'};break;}
  const projected=projectPhysicalTransition(worldId,v,r),next=r.observation,after=sample(worldId,next,c.cargoId,c.actorIds),q=projected.receipt.result;
  check(projected.status==='committed'&&projected.receipt.id===tag&&projected.receipt.kind===command.kind,'native receipt');
  check(eq(v.balances.constituents,next.balances.constituents)&&eq(initial.cargo.materialStocks,after.cargo.materialStocks)&&eq(initial.cargo.shape,after.cargo.shape)&&initial.cargo.massG===after.cargo.massG&&initial.cargo.slotId===after.cargo.slotId,'cargo constituent continuity');
  const beforeActors=new Map(v.actors.map(a=>[a.id,a])),costs=next.actors.map(a=>({actorId:a.id,workUJ:beforeActors.get(a.id)?.workRemainingUJ-a.workRemainingUJ}));
  check(next.actors.length===v.actors.length&&costs.every(x=>nat(x.workUJ)&&(c.actorIds.includes(x.actorId)||x.workUJ===0)),'actor debit continuity');
  const paid=sum(costs.map(x=>x.workUJ));
  check(v.balances.workRemainingUJ-next.balances.workRemainingUJ===paid&&next.balances.workSpentUJ-v.balances.workSpentUJ===paid,'native work closure');
  check(t.kind==='move'?close(after.physicalTimeS-before.physicalTimeS,t.durationS):after.physicalTimeS===before.physicalTimeS&&eq(before.cargo.positionM,after.cargo.positionM),'native time and pose continuity');
  if(t.kind!=='move'&&q.workUJ!==undefined)check(q.workUJ===paid,'grip debit receipt');
  if(t.kind==='move')check(Array.isArray(q.actuationReceipts)&&sum(q.actuationReceipts.map(x=>x.workUJ))===paid,'actuation debit receipt');
  const excess=costs.filter(x=>c.actorIds.includes(x.actorId)&&sum([debits.get(x.actorId),x.workUJ])>protocol.budgets.find(b=>b.actorId===x.actorId).maxWorkUJ);
  if(excess.length){refusal={stage:i,kind:'declared-budget-exceeded',reason:'candidate stage discarded by experimental budget',actorIds:excess.map(x=>x.actorId)};break;}
  for(const x of costs)if(debits.has(x.actorId))debits.set(x.actorId,sum([debits.get(x.actorId),x.workUJ]));
  if(t.kind==='load'){check(after.grips.some(g=>g.group===group(t.group)&&g.actorId===t.actorId),'native loading witness');groups.set(t.group,t.actorId);}
  if(t.kind==='unload'){check(!after.grips.some(g=>g.group===group(t.group)),'native unloading witness');groups.delete(t.group);}
  journal.push({stage:i,command,receipt:cp(projected.receipt),workUJ:paid,actorDebits:costs.filter(x=>c.actorIds.includes(x.actorId))});samples.push(after);s=r.state;v=next;
  if(t.kind==='move'){
   const lost=t.requiredGroups.filter(g=>!after.grips.some(x=>x.group===group(g)));
   if(lost.length){interruptions.push({stage:i,kind:'required-grip-lost-at-sample',groups:lost});break;}
  }
 }
 const final=samples.at(-1),delta=final.cargo.positionM.map((x,i)=>x-initial.cargo.positionM[i]),progressM=delta.reduce((n,x,i)=>n+x*protocol.goal.directionXYZ[i],0),released=final.grips.length===0;
 const destinationDistanceM=protocol.goal.destination?dist(final.cargo.positionM,protocol.goal.destination.positionM):null;
 const met=progressM>=protocol.goal.minProgressM&&(!protocol.goal.requireReleased||released)&&(destinationDistanceM===null||destinationDistanceM<=protocol.goal.destination.toleranceM);
 const workUJ=sum([...debits.values()]),sampledPathM=samples.slice(1).reduce((n,x,i)=>n+dist(x.cargo.positionM,samples[i].cargo.positionM),0);
 const complete=journal.length===protocol.stages.length&&!refusal&&!interruptions.length;
 check(eq(p.checkpoint(source),baseline),'source changed');
 return {version:1,contract:'LOG-C31-trial',worldId,configuration:c,protocol,initial,final,samples,journal,interruptions,refusal,metrics:{progressM,displacementM:dist(initial.cargo.positionM,final.cargo.positionM),sampledPathM,destinationDistanceM,elapsedPhysicalS:final.physicalTimeS-initial.physicalTimeS,massG:final.cargo.massG,cargoMassLossG:initial.cargo.massG-final.cargo.massG,workUJ,workByActor:[...debits].map(([actorId,spentUJ])=>({actorId,spentUJ})),workPerSampledKgM:sampledPathM>0?workUJ/(final.cargo.massG/1000*sampledPathM):null,released},status:complete&&met?'goal-met-in-sandbox':refusal?'refused-partial-sandbox':interruptions.length?'interrupted-sandbox':'goal-unmet',checkpoint:p.checkpoint(s),liveAdmission:null};
}
export function compareLogisticPlans(provider,worldId,baseline,configuration,plans){
 check(Array.isArray(plans)&&plans.length>=2&&plans.length<=4&&uniq(plans.map(p=>p.id))&&plans.every(p=>eq(p.goal,plans[0].goal)),'matched comparison');
 return {version:1,contract:'LOG-C31-comparison',trials:plans.map(p=>trialLogisticTransport(provider,worldId,baseline,configuration,p)),selection:null};
}
export function verifyLogisticTransport(provider,worldId,baseline,configuration,plan,record){
 const r=trialLogisticTransport(provider,worldId,baseline,configuration,plan);check(eq(r,record),'transport evidence mismatch');return r;
}
// Sequential detached legs; an incomplete leg stops the chain, preserving its evidence.
export function replayLogisticChain(provider,worldId,baseline,configuration,plans){
 check(Array.isArray(plans)&&plans.length>=1&&plans.length<=8&&uniq(plans.map(p=>p.id)),'chain budget');let checkpoint=cp(baseline);const legs=[];
 for(const p of plans){const r=trialLogisticTransport(provider,worldId,checkpoint,configuration,p);legs.push(r);checkpoint=r.checkpoint;if(r.status!=='goal-met-in-sandbox'||!r.metrics.released)break;}
 return {version:1,contract:'LOG-C31-chain',worldId,legs,checkpoint,completed:legs.length===plans.length&&legs.every(r=>r.status==='goal-met-in-sandbox'),liveAdmission:null};
}
export function restoreLogisticChain(provider,worldId,baseline,configuration,plans,record){
 const r=replayLogisticChain(provider,worldId,baseline,configuration,plans);check(eq(r,record),'chain evidence mismatch');return r;
}
export function exportLogisticEvidence(provider,worldId,baseline,configuration,plan,record){
 const r=verifyLogisticTransport(provider,worldId,baseline,configuration,plan,record);
 return {version:1,contract:'LOG-C31-evidence',worldId,configuration:r.configuration,protocol:r.protocol,status:r.status,metrics:r.metrics,samples:r.samples,receiptIds:r.journal.map(j=>j.receipt.id),interruptions:r.interruptions,refusal:r.refusal,personalEvidence:false,recipientReevaluationRequired:true,liveAdmission:null};
}
