// VEHICULUM C32 — observation and bounded native mobility experiments.
// Role bindings and objectives are hypotheses, not vehicle classes or physical authority.
import {projectPhysicalWorld,projectPhysicalTransition} from '../projection/physical-observation.js';
import {describeObservedComposition} from './compositio.js';
import {canonical,id,fields,integer,number,vec} from '../core/validation.js';
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b),order=(a,b)=>a<b?-1:a>b?1:0;
const check=(x,m)=>{if(!x)throw Error('MORPHOS VEHICULUM: '+m);};
const nat=x=>Number.isSafeInteger(x)&&x>=0,uniq=a=>new Set(a).size===a.length;
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i])),close=(a,b)=>Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(a),Math.abs(b));
const sum=a=>a.reduce((n,x)=>{check(nat(x)&&nat(n+x),'integer work ledger');return n+x;},0);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
function ports(provider){const p=provider?.cinematicaPhysicalWorldPort,o=provider?.physicalObservationPortV5;check(p?.version===5&&o?.version===5,'native v5 required');return {p,o};}
function restore(provider,baseline){const {p}=ports(provider),s=p.restore(cp(baseline));check(eq(p.checkpoint(s),baseline),'baseline witness');p.audit(s);return s;}
function scope(c){
 fields(c,['supportBodyIds','cargoBodyIds','actorIds','referenceBodyId']);
 for(const [a,limit] of [[c.supportBodyIds,16],[c.cargoBodyIds,16],[c.actorIds,8]]){check(Array.isArray(a)&&a.length>=1&&a.length<=limit&&uniq(a),'role budget');a.forEach(id);}
 check(uniq([...c.supportBodyIds,...c.cargoBodyIds])&&c.supportBodyIds.includes(c.referenceBodyId),'disjoint roles and reference body');
 return cp(c);
}
function observe(worldId,v,c){
 const projection=projectPhysicalWorld(worldId,v),ids=[...c.supportBodyIds,...c.cargoBodyIds],set=new Set(ids);
 check(v.contacts.status==='available','native contact observation required');
 const owned=new Set(v.actors.flatMap(a=>[a.mechanicalBodyId,...a.segmentBodyIds]));
 const bodies=ids.map(id=>{
  const b=v.bodies.find(b=>b.id===id),s=b&&v.slots.find(s=>s.id===b.materialSlotId);
  check(b&&!b.fixed&&!owned.has(id)&&b.massAuthority==='material-slot'&&s&&s.massG>0&&eq(b.positionM,s.positionM)&&eq(b.materialStocks,s.materialStocks)&&close(b.massKg*1000,s.massG)&&s.materialStocks.every(m=>m.liquidG===0&&m.vapourG===0),'observed mapped solid member');
  return {id,role:c.cargoBodyIds.includes(id)?'cargo':'support',slotId:s.id,massG:s.massG,materialStocks:cp(s.materialStocks),positionM:cp(b.positionM),orientationWXYZ:cp(b.orientationWXYZ),velocityMps:cp(b.velocityMps),angularVelocityRadps:cp(b.angularVelocityRadps),shape:cp(b.shape)};
 });
 check(uniq(bodies.map(b=>b.slotId)),'unique mapped stocks');
 const actors=c.actorIds.map(id=>{const a=v.actors.find(x=>x.id===id);check(a&&a.mechanicalBodyId!==null,'bound actor');return {actorId:id,bodyIds:[a.mechanicalBodyId,...a.segmentBodyIds],positionM:cp(a.positionM),workRemainingUJ:a.workRemainingUJ};});
 const actorFor=k=>actors.find(a=>a.bodyIds.includes(k))?.actorId??null;
 const contacts=v.contacts.points.filter(p=>set.has(p.a)||set.has(p.b)).map(p=>{
  const a=v.bodies.find(b=>b.id===p.a),b=v.bodies.find(b=>b.id===p.b);
  return {...cp(p),relation:set.has(p.a)&&set.has(p.b)?'internal':(a.fixed||b.fixed)?'fixed-boundary':actorFor(p.a)||actorFor(p.b)?'participant':'other-body',normalForceN:null};
 });
 const grips=v.grips.filter(g=>g.status==='active'&&set.has(g.b)).map(g=>{const actorId=actorFor(g.a);check(actorId,'unscoped active grip');return {...cp(g),actorId};});
 const joints=v.joints.filter(j=>set.has(j.a)&&set.has(j.b)).map(j=>({id:j.id,a:j.a,b:j.b,kind:j.kind,axisWorld:cp(j.axisWorld),angleRad:j.angleRad,displacementM:j.displacementM,min:j.min,max:j.max,axisErrorRad:j.axisErrorRad,anchorALocalM:cp(j.anchorALocalM),anchorBLocalM:cp(j.anchorBLocalM)}));
 const links=v.links.filter(l=>set.has(l.a)&&set.has(l.b)).map(cp);
 const externalConstraints=v.joints.filter(j=>set.has(j.a)!==set.has(j.b)).length+v.links.filter(l=>!l.broken&&set.has(l.a)!==set.has(l.b)).length;
 check(externalConstraints===0,'external mechanical constraints outside mobile scope');
 return {revision:v.revision,physicalTimeS:v.physicalTimeS,gravityMps2:cp(v.gravityMps2),bodies,actors,contacts,grips,joints,links,geometry:describeObservedComposition(worldId,v,{rootRole:'reference',bindings:ids.map((bodyId,i)=>({bodyId,role:bodyId===c.referenceBodyId?'reference':'part-'+i}))}),massG:sum(bodies.map(b=>b.massG)),cargoMassG:sum(bodies.filter(b=>b.role==='cargo').map(b=>b.massG)),supportMassG:sum(bodies.filter(b=>b.role==='support').map(b=>b.massG)),rollingFunction:null,loadBearingCapacityN:null,propulsionEfficiency:null};
}
export function describeMobileConfiguration(provider,worldId,baseline,configuration){
 id(worldId);const c=scope(configuration),{o}=ports(provider),s=restore(provider,baseline);
 return {version:1,contract:'VEH-C32-description',worldId,configuration:c,observation:observe(worldId,o.world(s,{includeContacts:true}),c),vehicleClass:null};
}
function validatePlan(plan,c){
 fields(plan,['id','budgets','stages','goal']);id(plan.id);check(plan.id.length<=32,'plan id');
 fields(plan.goal,['directionXYZ','minCargoProgressM','requireReleased']);
 vec(plan.goal.directionXYZ,3,-1,1,'goal direction');check(close(Math.hypot(...plan.goal.directionXYZ),1),'unit direction');number(plan.goal.minCargoProgressM,1e-9,100,'progress');check(typeof plan.goal.requireReleased==='boolean','release goal');
 check(Array.isArray(plan.budgets)&&plan.budgets.length===c.actorIds.length&&uniq(plan.budgets.map(b=>b.actorId)),'participant budgets');
 for(const b of plan.budgets){fields(b,['actorId','maxWorkUJ']);check(c.actorIds.includes(b.actorId)&&nat(b.maxWorkUJ),'work budget');}
 check(Array.isArray(plan.stages)&&plan.stages.length>=1&&plan.stages.length<=32,'stage budget');
 let time=0,moves=0;const members=[...c.supportBodyIds,...c.cargoBodyIds];
 const groups=new Map(),jointNames=new Set();
 for(const t of plan.stages){
  if(t.kind==='grip'){
   fields(t,['kind','actorId','manipulatorBodyId','bodyId','group','grip']);[t.actorId,t.manipulatorBodyId,t.bodyId,t.group].forEach(id);check(c.actorIds.includes(t.actorId)&&members.includes(t.bodyId)&&t.group.length<=32&&!groups.has(t.group),'grip scope');
   fields(t.grip,['contactIndices','preloadN','maxForceN','maxTorqueNm','releaseDistanceM']);
   check(Array.isArray(t.grip.contactIndices)&&t.grip.contactIndices.length>=1&&t.grip.contactIndices.length<=4&&uniq(t.grip.contactIndices)&&t.grip.contactIndices.every(i=>Number.isInteger(i)&&i>=0&&i<4),'grip indices');
   groups.set(t.group,{actorId:t.actorId,bodyId:t.bodyId,active:true});
  }else if(t.kind==='connect'){
   fields(t,['kind','actorId','group','jointId','a','b','connectorBodyId','jointKind','contactIndex','limits']);[t.actorId,t.group,t.jointId,t.a,t.b,t.connectorBodyId].forEach(id);
   const g=groups.get(t.group);check(g?.active&&g.actorId===t.actorId&&g.bodyId===t.connectorBodyId&&[t.a,t.b].includes(t.connectorBodyId)&&members.includes(t.a)&&members.includes(t.b)&&t.a!==t.b&&!jointNames.has(t.jointId)&&t.jointId.length<=32,'passive connection scope');
   check(['ball','hinge','slider'].includes(t.jointKind)&&(t.contactIndex==='centroid'||Number.isInteger(t.contactIndex)&&t.contactIndex>=0&&t.contactIndex<4),'joint geometry');
   fields(t.limits,['maxGapM','maxForceN','maxTorqueNm'],t.jointKind==='ball'?[]:['axisWorld','min','max','limitTolerance','maxAxisErrorRad']);
   if(t.jointKind!=='ball'){vec(t.limits.axisWorld,3,-1,1,'joint axis');check(close(Math.hypot(...t.limits.axisWorld),1),'joint unit axis');number(t.limits.min,-100,100,'minimum');number(t.limits.max,-100,100,'maximum');check(t.limits.min<t.limits.max,'joint interval');number(t.limits.limitTolerance,0,1,'limit tolerance');number(t.limits.maxAxisErrorRad,0,Math.PI,'axis error');}
   jointNames.add(t.jointId);
  }else if(t.kind==='advance'){
   fields(t,['kind','durationS','substeps','iterations','skinM','wrenches','requiredGroups','requiredJoints']);number(t.durationS,.001,.1,'duration');time+=t.durationS;moves++;
   integer(t.substeps,1,16,'substeps');integer(t.iterations,1,64,'iterations');number(t.skinM,1e-6,.01,'skin');
   check(Array.isArray(t.wrenches)&&t.wrenches.length>=1&&t.wrenches.length<=c.actorIds.length&&uniq(t.wrenches.map(x=>x.actor)),'wrenches');
   for(const w of t.wrenches){fields(w,['actor','forceN','torqueNm']);check(c.actorIds.includes(w.actor),'participant wrench');vec(w.forceN,3,-1e6,1e6,'force');vec(w.torqueNm,3,-1e6,1e6,'torque');}
   check(Array.isArray(t.requiredGroups)&&t.requiredGroups.length>=1&&uniq(t.requiredGroups)&&t.requiredGroups.every(g=>groups.get(g)?.active),'required grip groups');
   check(Array.isArray(t.requiredJoints)&&t.requiredJoints.length<=16&&uniq(t.requiredJoints)&&t.requiredJoints.every(k=>jointNames.has(k)),'required newly installed joints');
  }else if(t.kind==='release'){
   fields(t,['kind','actorId','group']);const g=groups.get(t.group);check(g?.active&&g.actorId===t.actorId,'release ownership');g.active=false;
  }else throw Error('MORPHOS VEHICULUM: unsupported stage');
 }
 check(moves>0&&time<=1,'movement budget');return cp(plan);
}
export function trialMobileConfiguration(provider,worldId,baseline,configuration,plan){
 id(worldId);const c=scope(configuration),protocol=validatePlan(plan,c),{p,o}=ports(provider),source=restore(provider,baseline);
 let s=source,v=o.world(s,{includeContacts:true});const initial=observe(worldId,v,c);
 check(initial.grips.length===0,'ungripped initial assembly');
 const samples=[initial],journal=[],interruptions=[],debits=new Map(c.actorIds.map(k=>[k,0]));let refusal=null;
 const tag=k=>'veh:'+protocol.id+':'+k,group=k=>tag('g:'+k),joint=k=>tag('j:'+k);
 function missing(t,sample){return {groups:t.requiredGroups.filter(g=>!sample.grips.some(x=>x.group===group(g))),joints:t.requiredJoints.filter(j=>!sample.joints.some(x=>x.id===joint(j)))};}
 for(const [i,t] of protocol.stages.entries()){
  const before=samples.at(-1),common={id:tag(i),expectedRevision:v.revision};let cmd;
  if(t.kind==='grip'){
   check(before.actors.find(a=>a.actorId===t.actorId).bodyIds.includes(t.manipulatorBodyId),'manipulator ownership');
   check(!v.grips.some(g=>g.group===group(t.group)),'fresh grip identity');
   cmd={...common,kind:'funded-constrain',actor:t.actorId,manipulatorBody:t.manipulatorBodyId,body:t.bodyId,group:group(t.group),constraintKind:'grip',...cp(t.grip)};
  }else if(t.kind==='connect'){
   check(!v.joints.some(j=>j.id===joint(t.jointId)),'fresh joint identity');
   cmd={...common,kind:'funded-attach-joint',actor:t.actorId,connectorBodyId:t.connectorBodyId,gripGroup:group(t.group),a:t.a,b:t.b,jointId:joint(t.jointId),jointKind:t.jointKind,contactIndex:t.contactIndex,maxMotorEffort:0,...cp(t.limits)};
  }else if(t.kind==='release'){
   if(!before.grips.some(g=>g.group===group(t.group)&&g.actorId===t.actorId)){interruptions.push({stage:i,kind:'grip-unavailable-before-release'});break;}
   cmd={...common,kind:'release-constraint',actor:t.actorId,group:group(t.group)};
  }else{
   const absent=missing(t,before);if(absent.groups.length||absent.joints.length){interruptions.push({stage:i,kind:'missing-constraint-before-advance',...absent});break;}
   cmd={...common,kind:'advance',durationS:t.durationS,substeps:t.substeps,iterations:t.iterations,skinM:t.skinM,wrenches:cp(t.wrenches)};
  }
  const saved=p.checkpoint(s);let r;
  try{r=o.stepWorld(s,cmd,{includeContacts:true});}catch(e){if(!(e instanceof RangeError))throw e;check(eq(p.checkpoint(s),saved),'native refusal mutated baseline');refusal={stage:i,kind:'native-refused',reason:String(e.message)};break;}
  const t0=projectPhysicalTransition(worldId,v,r),n=r.observation,after=observe(worldId,n,c),q=t0.receipt.result;
  check(t0.status==='committed'&&t0.receipt.id===cmd.id&&t0.receipt.kind===cmd.kind&&eq(v.balances.constituents,n.balances.constituents),'native continuity');
  for(const b of after.bodies){const a=initial.bodies.find(x=>x.id===b.id);check(a.massG===b.massG&&a.slotId===b.slotId&&eq(a.materialStocks,b.materialStocks)&&eq(a.shape,b.shape),'unchanged member stock and shape');}
  const costs=n.actors.map(a=>({actorId:a.id,workUJ:v.actors.find(x=>x.id===a.id)?.workRemainingUJ-a.workRemainingUJ}));
  check(n.actors.length===v.actors.length&&costs.every(x=>nat(x.workUJ)&&(debits.has(x.actorId)||x.workUJ===0)),'native actor ledger');
  const work=sum(costs.map(x=>x.workUJ));check(v.balances.workRemainingUJ-n.balances.workRemainingUJ===work&&n.balances.workSpentUJ-v.balances.workSpentUJ===work,'work reconciliation');
  check(t.kind==='advance'?close(after.physicalTimeS-before.physicalTimeS,t.durationS):after.physicalTimeS===before.physicalTimeS&&after.bodies.every(b=>eq(b.positionM,before.bodies.find(x=>x.id===b.id).positionM)),'time and pose continuity');
  if(t.kind==='advance')check(Array.isArray(q.actuationReceipts)&&sum(q.actuationReceipts.map(x=>x.workUJ))===work,'native actuation witness');
  else if(q.workUJ!==undefined)check(q.workUJ===work,'native handling work');
  const excess=costs.filter(x=>debits.has(x.actorId)&&sum([debits.get(x.actorId),x.workUJ])>protocol.budgets.find(b=>b.actorId===x.actorId).maxWorkUJ);
  if(excess.length){refusal={stage:i,kind:'declared-budget-exceeded',reason:'candidate stage discarded',actorIds:excess.map(x=>x.actorId)};break;}
  if(t.kind==='grip')check(after.grips.some(g=>g.group===group(t.group)&&g.actorId===t.actorId),'grip admission witness');
  if(t.kind==='connect')check(after.joints.some(j=>j.id===joint(t.jointId)&&j.kind===t.jointKind&&j.a===t.a&&j.b===t.b),'native passive articulation witness');
  if(t.kind==='release')check(!after.grips.some(g=>g.group===group(t.group)),'release witness');
  for(const x of costs)if(debits.has(x.actorId))debits.set(x.actorId,sum([debits.get(x.actorId),x.workUJ]));
  journal.push({stage:i,command:cmd,receipt:cp(t0.receipt),workUJ:work,actorDebits:costs.filter(x=>debits.has(x.actorId))});samples.push(after);s=r.state;v=n;
  if(t.kind==='advance'){const absent=missing(t,after);if(absent.groups.length||absent.joints.length){interruptions.push({stage:i,kind:'constraint-lost-at-sample',...absent});break;}}
 }
 const final=samples.at(-1),workUJ=sum([...debits.values()]);
 const memberMetrics=final.bodies.map(b=>{
  const a=initial.bodies.find(x=>x.id===b.id),progressM=dot(b.positionM.map((x,i)=>x-a.positionM[i]),protocol.goal.directionXYZ);
  const sampledPathM=samples.slice(1).reduce((n,x,i)=>n+dist(x.bodies.find(z=>z.id===b.id).positionM,samples[i].bodies.find(z=>z.id===b.id).positionM),0);
  const rotationRad=2*Math.acos(Math.min(1,Math.abs(dot(a.orientationWXYZ,b.orientationWXYZ))));
  return {bodyId:b.id,role:b.role,massG:b.massG,progressM,sampledPathM,orientationDifferenceRad:rotationRad,angularSpeedRadps:Math.hypot(...b.angularVelocityRadps)};
 });
 const cargo=memberMetrics.filter(b=>b.role==='cargo'),minCargoProgressM=Math.min(...cargo.map(b=>b.progressM)),cargoSampledKgM=cargo.reduce((n,b)=>n+b.massG/1000*b.sampledPathM,0);
 const released=final.grips.length===0,complete=journal.length===protocol.stages.length&&!refusal&&!interruptions.length;
 const internalJointSamples=final.joints.map(j=>{const values=samples.flatMap(s=>s.joints.filter(x=>x.id===j.id).map(x=>({revision:s.revision,angleRad:x.angleRad,displacementM:x.displacementM})));return {jointId:j.id,kind:j.kind,values};});
 const met=minCargoProgressM>=protocol.goal.minCargoProgressM&&(!protocol.goal.requireReleased||released);
 check(eq(p.checkpoint(source),baseline),'source changed');
 return {version:1,contract:'VEH-C32-trial',worldId,configuration:c,protocol,initial,final,samples,journal,refusal,interruptions,metrics:{memberMetrics,minCargoProgressM,cargoSampledKgM,workUJ,workByActor:[...debits].map(([actorId,spentUJ])=>({actorId,spentUJ})),workPerSampledCargoKgM:cargoSampledKgM>0?workUJ/cargoSampledKgM:null,elapsedPhysicalS:final.physicalTimeS-initial.physicalTimeS,cargoMassLossG:initial.cargoMassG-final.cargoMassG,released,internalJointSamples,fixedContactSampleCount:samples.filter(x=>x.contacts.some(p=>p.relation==='fixed-boundary')).length,rollingEfficiency:null},status:complete&&met?'goal-met-in-sandbox':refusal?'refused-partial-sandbox':interruptions.length?'interrupted-sandbox':'goal-unmet',checkpoint:p.checkpoint(s),liveAdmission:null};
}
export function compareMobileConfigurations(provider,worldId,baseline,configuration,plans){
 check(Array.isArray(plans)&&plans.length>=2&&plans.length<=4&&uniq(plans.map(p=>p.id))&&plans.every(p=>eq(p.goal,plans[0].goal)),'matched comparison');
 return {version:1,contract:'VEH-C32-comparison',trials:plans.map(p=>trialMobileConfiguration(provider,worldId,baseline,configuration,p)),selection:null,causalEfficiencyInference:null};
}
export function verifyMobileConfiguration(provider,worldId,baseline,configuration,plan,record){
 const r=trialMobileConfiguration(provider,worldId,baseline,configuration,plan);check(eq(r,record),'mobile evidence mismatch');return r;
}
export function exportMobileEvidence(provider,worldId,baseline,configuration,plan,record){
 const r=verifyMobileConfiguration(provider,worldId,baseline,configuration,plan,record);
 return {version:1,contract:'VEH-C32-evidence',worldId,configuration:r.configuration,protocol:r.protocol,status:r.status,metrics:r.metrics,samples:r.samples,receiptIds:r.journal.map(j=>j.receipt.id),interruptions:r.interruptions,refusal:r.refusal,personalEvidence:false,recipientReevaluationRequired:true,liveAdmission:null};
}
