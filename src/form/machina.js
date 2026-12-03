// MACHINA C33 — observed kinematic networks and native motor experiments.
import {projectPhysicalWorld,projectPhysicalTransition} from '../projection/physical-observation.js';
import {describeObservedComposition} from './compositio.js';
import {canonical,id,fields,integer,number,vec} from '../core/validation.js';
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b),order=(a,b)=>a<b?-1:a>b?1:0;
const check=(x,m)=>{if(!x)throw Error('MORPHOS MACHINA: '+m);};
const nat=x=>Number.isSafeInteger(x)&&x>=0,uniq=a=>new Set(a).size===a.length;
const sum=a=>a.reduce((n,x)=>{check(nat(x)&&nat(n+x),'integer ledger');return n+x;},0);
const dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0),sub=(a,b)=>a.map((x,i)=>x-b[i]);
const close=(a,b)=>Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(a),Math.abs(b));
function ports(provider){const p=provider?.cinematicaPhysicalWorldPort,o=provider?.physicalObservationPortV5,f=provider?.fabricationPort;check(p?.version===5&&o?.version===5&&f?.version===1,'native provider');return {p,o,f};}
function restore(provider,baseline){const {p}=ports(provider),s=p.restore(cp(baseline));check(eq(p.checkpoint(s),baseline),'baseline witness');p.audit(s);return s;}
function scope(c){
 fields(c,['bodyIds','rootBodyId','actorIds','inputJointId','outputs']);
 check(Array.isArray(c.bodyIds)&&c.bodyIds.length>=2&&c.bodyIds.length<=32&&uniq(c.bodyIds)&&c.bodyIds.includes(c.rootBodyId),'body scope');c.bodyIds.forEach(id);
 check(Array.isArray(c.actorIds)&&c.actorIds.length>=1&&c.actorIds.length<=8&&uniq(c.actorIds),'actor scope');c.actorIds.forEach(id);id(c.inputJointId);
 check(Array.isArray(c.outputs)&&c.outputs.length>=1&&c.outputs.length<=8&&uniq(c.outputs.map(x=>x.id)),'sensor scope');
 for(const s of c.outputs){id(s.id);
  if(s.kind==='joint'){fields(s,['id','kind','jointId']);id(s.jointId);check(s.jointId!==c.inputJointId,'distinct output joint');}
  else if(s.kind==='relative-translation'){fields(s,['id','kind','bodyId','referenceBodyId','directionXYZ']);vec(s.directionXYZ,3,-1,1,'measurement direction');check(close(Math.hypot(...s.directionXYZ),1),'unit direction');check(s.bodyId!==s.referenceBodyId&&[s.bodyId,s.referenceBodyId].every(k=>c.bodyIds.includes(k)),'sensor bodies');}
  else if(s.kind==='body-rotation'){fields(s,['id','kind','bodyId']);check(c.bodyIds.includes(s.bodyId),'sensor body');}
  else throw Error('MORPHOS MACHINA: unsupported output');
 }
 return cp(c);
}
function coordinate(j){return j.kind==='hinge'?j.angleRad:j.kind==='slider'?j.displacementM:null;}
function topology(v,c){
 const set=new Set(c.bodyIds),edges=[];
 for(const j of v.joints)if(set.has(j.a)&&set.has(j.b))edges.push({id:j.id,kind:j.kind,a:j.a,b:j.b,type:'joint',localDOF:j.kind==='ball'?3:1});
 for(const l of v.links)if(!l.broken&&set.has(l.a)&&set.has(l.b))edges.push({id:l.id,kind:'axial',a:l.a,b:l.b,type:'link',localDOF:null});
 // Grips are grouped as interfaces, not independent degrees of freedom.
 for(const g of v.grips)if(g.status==='active'&&set.has(g.a)&&set.has(g.b)&&!edges.some(e=>e.type==='grip'&&e.id===g.group&&e.a===g.a&&e.b===g.b))edges.push({id:g.group,kind:'grip',a:g.a,b:g.b,type:'grip',localDOF:null});
 const external=[...v.joints,...v.links.filter(l=>!l.broken),...v.grips.filter(g=>g.status==='active')].filter(e=>set.has(e.a)!==set.has(e.b)).map(e=>({id:e.id,a:e.a,b:e.b}));
 const components=[],seen=new Set(),adj=new Map(c.bodyIds.map(k=>[k,[]]));
 for(const e of edges){adj.get(e.a).push({bodyId:e.b,edge:e});adj.get(e.b).push({bodyId:e.a,edge:e});}
 for(const k of [...c.bodyIds].sort(order))if(!seen.has(k)){const q=[k];seen.add(k);for(let i=0;i<q.length;i++)for(const r of adj.get(q[i]))if(!seen.has(r.bodyId)){q.push(r.bodyId);seen.add(r.bodyId);}components.push(q.sort(order));}
 const paths=c.bodyIds.map(target=>{const parents=new Map([[c.rootBodyId,null]]),q=[c.rootBodyId];for(let i=0;i<q.length&&!parents.has(target);i++)for(const r of adj.get(q[i]))if(!parents.has(r.bodyId)){parents.set(r.bodyId,{from:q[i],edge:r.edge});q.push(r.bodyId);}
  if(!parents.has(target))return {bodyId:target,path:null};
  const path=[];for(let x=target;x!==c.rootBodyId;){const p=parents.get(x);path.push({from:p.from,to:x,type:p.edge.type,id:p.edge.id});x=p.from;}return {bodyId:target,path:path.reverse()};
 });
 return {edges,external,components,paths,graphCycleRank:edges.length-c.bodyIds.length+components.length,globalMobilityDOF:null};
}
function observe(provider,worldId,state,v,c){
 projectPhysicalWorld(worldId,v);
 const {f}=ports(provider),set=new Set(c.bodyIds),bodies=c.bodyIds.map(k=>{
  const b=v.bodies.find(x=>x.id===k),s=b&&v.slots.find(x=>x.id===b.materialSlotId);
  check(b&&!b.fixed&&b.massAuthority==='material-slot'&&s&&eq(b.positionM,s.positionM)&&eq(b.materialStocks,s.materialStocks)&&close(b.massKg*1000,s.massG)&&s.massG>0,'mapped solid mechanism member');
  check(s.materialStocks.every(m=>m.liquidG===0&&m.vapourG===0),'solid member');
  return {id:k,slotId:s.id,massG:s.massG,materialStocks:cp(s.materialStocks),positionM:cp(b.positionM),orientationWXYZ:cp(b.orientationWXYZ),velocityMps:cp(b.velocityMps),angularVelocityRadps:cp(b.angularVelocityRadps),shape:cp(b.shape)};
 });
 check(uniq(bodies.map(b=>b.slotId)),'unique stock');
 const actors=c.actorIds.map(k=>{const a=v.actors.find(x=>x.id===k);check(a&&set.has(a.mechanicalBodyId)&&a.segmentBodyIds.every(b=>set.has(b)),'complete participant anatomy');return {actorId:k,bodyId:a.mechanicalBodyId,workRemainingUJ:a.workRemainingUJ};});
 const joints=v.joints.filter(j=>set.has(j.a)&&set.has(j.b)).map(j=>({id:j.id,a:j.a,b:j.b,kind:j.kind,ownerBody:j.ownerBody,coordinate:coordinate(j),unit:j.kind==='hinge'?'rad':j.kind==='slider'?'m':null,min:j.min??null,max:j.max??null,axisWorld:cp(j.axisWorld),maxMotorEffort:j.maxMotorEffort,anchorGapM:j.anchorGapM,axisErrorRad:j.axisErrorRad??null}));
 const graph=topology(v,c);
 const motorInterfaces=joints.filter(j=>j.kind!=='ball'&&j.maxMotorEffort>0).map(j=>({jointId:j.id,actorId:actors.find(a=>a.bodyId===j.ownerBody)?.actorId??null,unit:j.kind==='hinge'?'N*m':'N',maxEffort:j.maxMotorEffort}));
 return {revision:v.revision,physicalTimeS:v.physicalTimeS,bodies,joints,graph,motorInterfaces,actors,contacts:v.contacts.points.filter(p=>set.has(p.a)||set.has(p.b)).map(p=>cp(p)),fatigue:f.observeInstruments(state).filter(r=>set.has(r.connectorBodyId)).map(r=>cp(r)),wear:f.observeWear(state).filter(r=>set.has(r.bodyId)).map(r=>cp(r))};
}
export function describeMechanism(provider,worldId,baseline,configuration){
 id(worldId);const c=scope(configuration),{o}=ports(provider),s=restore(provider,baseline),v=o.world(s,{includeContacts:true}),observation=observe(provider,worldId,s,v,c);
 return {version:1,contract:'MAC-C33-description',worldId,configuration:c,observation,geometry:describeObservedComposition(worldId,v,{rootRole:'root',bindings:c.bodyIds.map((bodyId,i)=>({bodyId,role:bodyId===c.rootBodyId?'root':'part-'+i}))}),machineFunction:null};
}
function planSpec(plan,c){
 fields(plan,['id','budgets','stages','goal']);id(plan.id);check(plan.id.length<=48,'plan id');
 fields(plan.goal,['minAbsInput','outputId','minAbsOutput']);number(plan.goal.minAbsInput,1e-9,100,'input threshold');number(plan.goal.minAbsOutput,1e-9,100,'output threshold');check(c.outputs.some(o=>o.id===plan.goal.outputId),'goal output');
 check(Array.isArray(plan.budgets)&&plan.budgets.length===c.actorIds.length&&uniq(plan.budgets.map(b=>b.actorId)),'budget scope');
 for(const b of plan.budgets){fields(b,['actorId','maxWorkUJ']);check(c.actorIds.includes(b.actorId)&&nat(b.maxWorkUJ),'actor budget');}
 check(Array.isArray(plan.stages)&&plan.stages.length>=1&&plan.stages.length<=32,'stage budget');let duration=0;
 for(const t of plan.stages){
  fields(t,['durationS','substeps','iterations','skinM','contractions']);number(t.durationS,.001,.1,'duration');duration+=t.durationS;integer(t.substeps,1,16,'substeps');integer(t.iterations,1,64,'iterations');number(t.skinM,1e-6,.01,'skin');
  check(Array.isArray(t.contractions)&&t.contractions.length<=8&&uniq(t.contractions.map(x=>x.jointId)),'motor commands');
  for(const x of t.contractions){fields(x,['actor','jointId','positive','negative','activationCostW']);check(c.actorIds.includes(x.actor),'actor');id(x.jointId);number(x.positive,0,1,'positive');number(x.negative,0,1,'negative');number(x.activationCostW,0,1e6,'activation overhead');}
 }
 check(duration<=1,'duration budget');return cp(plan);
}
function measureJoint(samples,k){
 const rows=samples.map(s=>s.joints.find(j=>j.id===k));
 if(rows.some(r=>!r||!Number.isFinite(r.coordinate)))return {unit:rows[0]?.unit??null,delta:null,samples:null};
 const values=rows.map(r=>r.coordinate),unit=rows[0].unit;
 // Hinge endpoint difference is accepted only inside an unambiguous bounded interval.
 if(unit==='rad'&&rows.some(r=>!Number.isFinite(r.min)||!Number.isFinite(r.max)||r.max-r.min>=Math.PI||r.coordinate<r.min-.05||r.coordinate>r.max+.05))return {unit,delta:null,samples:values};
 return {unit,delta:values.at(-1)-values[0],samples:values};
}
function measurements(samples,c){
 const input=measureJoint(samples,c.inputJointId);
 const outputs=c.outputs.map(o=>{
  let m;if(o.kind==='joint')m=measureJoint(samples,o.jointId);
  else if(o.kind==='relative-translation'){const values=samples.map(s=>dot(sub(s.bodies.find(b=>b.id===o.bodyId).positionM,s.bodies.find(b=>b.id===o.referenceBodyId).positionM),o.directionXYZ));m={unit:'m',delta:values.at(-1)-values[0],samples:values};}
  else {const q=samples[0].bodies.find(b=>b.id===o.bodyId).orientationWXYZ;const values=samples.map(s=>2*Math.acos(Math.min(1,Math.abs(dot(q,s.bodies.find(b=>b.id===o.bodyId).orientationWXYZ)))));m={unit:'rad',delta:values.at(-1)-values[0],samples:values,unsigned:true};}
  return {id:o.id,kind:o.kind,...m,observedRatio:m.delta!==null&&input.delta!==null&&Math.abs(input.delta)>1e-9?m.delta/input.delta:null,ratioUnit:m.unit&&input.unit?m.unit+'/'+input.unit:null};
 });
 return {input,outputs};
}
export function trialMechanism(provider,worldId,baseline,configuration,plan){
 id(worldId);const c=scope(configuration),protocol=planSpec(plan,c),{p,o}=ports(provider),source=restore(provider,baseline);let s=source,v=o.world(s,{includeContacts:true});
 const initial=observe(provider,worldId,s,v,c),input=initial.joints.find(j=>j.id===c.inputJointId);
 check(initial.graph.external.length===0&&initial.graph.components.length===1,'connected closed mechanism scope');
 check(input&&input.kind!=='ball'&&initial.motorInterfaces.some(m=>m.jointId===input.id&&m.actorId!==null),'native input motor');
 for(const q of c.outputs)if(q.kind==='joint')check(initial.joints.some(j=>j.id===q.jointId&&j.kind!=='ball'),'output coordinate available');
 const samples=[initial],journal=[],debits=new Map(c.actorIds.map(k=>[k,0])),interruptions=[];let refusal=null;
 for(const [i,t] of protocol.stages.entries()){
  const before=samples.at(-1);
  check(t.contractions.every(x=>before.motorInterfaces.some(m=>m.jointId===x.jointId&&m.actorId===x.actor)),'native motor binding');
  const cmd={id:'mac:'+protocol.id+':'+i,kind:'advance',expectedRevision:v.revision,...cp(t)},saved=p.checkpoint(s);let r;
  try{r=o.stepWorld(s,cmd,{includeContacts:true});}catch(e){if(!(e instanceof RangeError))throw e;check(eq(p.checkpoint(s),saved),'refusal changed source');refusal={stage:i,kind:'native-refused',reason:String(e.message)};break;}
  const t0=projectPhysicalTransition(worldId,v,r),n=r.observation,q=t0.receipt.result,after=observe(provider,worldId,r.state,n,c);
  check(t0.status==='committed'&&t0.receipt.id===cmd.id&&t0.receipt.kind==='advance'&&close(after.physicalTimeS-before.physicalTimeS,t.durationS)&&eq(v.balances.constituents,n.balances.constituents),'native continuity');
  for(const b of after.bodies){const a=initial.bodies.find(x=>x.id===b.id);check(a.massG===b.massG&&a.slotId===b.slotId&&eq(a.materialStocks,b.materialStocks)&&eq(a.shape,b.shape),'unchanged member stock and shape');}
  const costs=n.actors.map(a=>({actorId:a.id,workUJ:v.actors.find(x=>x.id===a.id)?.workRemainingUJ-a.workRemainingUJ}));
  check(n.actors.length===v.actors.length&&costs.every(x=>nat(x.workUJ)&&(debits.has(x.actorId)||x.workUJ===0)),'actor ledger');
  const work=sum(costs.map(x=>x.workUJ)),rs=q.actuationReceipts;
  check(Array.isArray(rs)&&rs.every(r=>nat(r.workUJ)&&nat(r.activationCostUJ)&&nat(r.mechanicalWorkUJ)&&r.workUJ===r.activationCostUJ+r.mechanicalWorkUJ&&t.contractions.some(x=>x.jointId===r.jointId&&before.actors.some(a=>a.actorId===x.actor&&a.bodyId===r.body))),'native motor receipt');
  check(sum(rs.map(r=>r.workUJ))===work&&v.balances.workRemainingUJ-n.balances.workRemainingUJ===work&&n.balances.workSpentUJ-v.balances.workSpentUJ===work,'work reconciliation');
  for(const k of ['energyChangeJ','fractureLossJ','splitResidualJ','projectionChangeJ','impulseChangeJ','freeDriftJ','externalChangeJ'])check(Number.isFinite(q[k]),'native energy report '+k);
  const excess=costs.filter(x=>debits.has(x.actorId)&&sum([debits.get(x.actorId),x.workUJ])>protocol.budgets.find(b=>b.actorId===x.actorId).maxWorkUJ);
  if(excess.length){refusal={stage:i,kind:'declared-budget-exceeded',reason:'candidate stage discarded',actorIds:excess.map(x=>x.actorId)};break;}
  for(const x of costs)if(debits.has(x.actorId))debits.set(x.actorId,sum([debits.get(x.actorId),x.workUJ]));
  journal.push({stage:i,command:cmd,receipt:cp(t0.receipt),workUJ:work,activationWorkUJ:sum(rs.map(r=>r.activationCostUJ)),mechanicalWorkUJ:sum(rs.map(r=>r.mechanicalWorkUJ)),actorDebits:costs.filter(x=>debits.has(x.actorId)),nativeEnergy:Object.fromEntries(['energyChangeJ','fractureLossJ','splitResidualJ','projectionChangeJ','impulseChangeJ','freeDriftJ','externalChangeJ'].map(k=>[k,q[k]]))});
  samples.push(after);s=r.state;v=n;
  if(!eq(before.graph.edges,after.graph.edges)||after.graph.external.length){interruptions.push({stage:i,kind:'native-topology-changed',before:before.graph.edges,after:after.graph.edges});break;}
 }
 const final=samples.at(-1),m=measurements(samples,c),output=m.outputs.find(x=>x.id===protocol.goal.outputId),met=m.input.delta!==null&&output.delta!==null&&Math.abs(m.input.delta)>=protocol.goal.minAbsInput&&Math.abs(output.delta)>=protocol.goal.minAbsOutput;
 const workUJ=sum([...debits.values()]),activationWorkUJ=sum(journal.map(j=>j.activationWorkUJ)),mechanicalWorkUJ=sum(journal.map(j=>j.mechanicalWorkUJ));
 check(workUJ===activationWorkUJ+mechanicalWorkUJ&&eq(p.checkpoint(source),baseline),'source and work closure');
 return {version:1,contract:'MAC-C33-trial',worldId,configuration:c,protocol,initial,final,samples,journal,refusal,interruptions,metrics:{...m,workUJ,activationWorkUJ,mechanicalWorkUJ,workByActor:[...debits].map(([actorId,spentUJ])=>({actorId,spentUJ})),elapsedPhysicalS:final.physicalTimeS-initial.physicalTimeS,outputWorkJ:null,mechanicalEfficiency:null,transmissionCausality:null},status:refusal?'refused-partial-sandbox':interruptions.length?'interrupted-sandbox':journal.length===protocol.stages.length&&met?'goal-met-in-sandbox':'goal-unmet',checkpoint:p.checkpoint(s),liveAdmission:null};
}
export function compareMechanismPrograms(provider,worldId,baseline,configuration,plans){
 check(Array.isArray(plans)&&plans.length>=2&&plans.length<=4&&uniq(plans.map(p=>p.id))&&plans.every(p=>eq(p.goal,plans[0].goal)),'matched goal comparison');
 return {version:1,contract:'MAC-C33-comparison',trials:plans.map(p=>trialMechanism(provider,worldId,baseline,configuration,p)),selection:null,causalEfficiencyInference:null};
}
export function verifyMechanism(provider,worldId,baseline,configuration,plan,record){
 const r=trialMechanism(provider,worldId,baseline,configuration,plan);check(eq(r,record),'mechanism evidence mismatch');return r;
}
export function exportMechanismEvidence(provider,worldId,baseline,configuration,plan,record){
 const r=verifyMechanism(provider,worldId,baseline,configuration,plan,record);
 return {version:1,contract:'MAC-C33-evidence',worldId,configuration:r.configuration,protocol:r.protocol,status:r.status,metrics:r.metrics,samples:r.samples,receiptIds:r.journal.map(j=>j.receipt.id),interruptions:r.interruptions,refusal:r.refusal,personalEvidence:false,recipientReevaluationRequired:true,liveAdmission:null};
}
