// TECHNE C25 — finite reusable techniques grounded in replayed INS-C24 evidence.
// HYDROS alone executes native commands, checks contacts and measures work.
import {verifyInstrumentedCut} from './instrumentum.js';
import {canonical,id,fields,integer} from '../core/validation.js';
const check=(x,m)=>{if(!x)throw Error('MORPHOS TECHNE: '+m);};
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const uniq=a=>new Set(a).size===a.length;
const close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(a),Math.abs(b));
function providerPorts(provider){
 const p=provider?.cinematicaPhysicalWorldPort,o=provider?.physicalObservationPortV5,e=provider?.physicalExperimentPort;
 check(p?.version===5&&o?.version===5&&e?.version===1&&typeof e.compare==='function','native PRAXIS provider');
 return {p,o,e};
}
export function abstractInstrumentTechnique(provider,worldId,baseline,protocol,evidence){
 const r=verifyInstrumentedCut(provider,worldId,baseline,protocol,evidence),t=r.instrumented;
 check(t.status==='native-partition-realized-in-sandbox'&&t.journal.length===2&&t.nativeConstitutive?.admissible===true,'successful native source required');
 const g=cp(protocol.grip);delete g.manipulatorBody;
 check(Array.isArray(g.contactIndices)&&g.contactIndices.length>=1&&g.contactIndices.length<=4&&uniq(g.contactIndices)&&g.contactIndices.every(i=>Number.isInteger(i)&&i>=0&&i<4),'source contacts');
 return {version:1,contract:'TEC-C25-template',operation:'funded-constitutive-partition',grip:g,cut:cp(protocol.cut),source:{worldId,revision:r.baselineRevision,receiptIds:t.journal.map(x=>x.receipt.id),workUJ:t.workSpentUJ,fragments:t.fragments.map(x=>({massKg:x.massKg,shape:cp(x.shape)})),constitutive:cp(t.nativeConstitutive)},functionalEquivalence:null,personalEvidence:false};
}
function compile(c,templates,candidate){
 const nodes=[],objectives=c.stages.map(s=>({kind:'body-present',bodyId:s.newBodyId}));
 const stageEntry=i=>i===c.stages.length?'done':'s'+i+'-a0-hand';
 for(const [i,s] of c.stages.entries()){
  const t=templates[s.sourceIndex],alternatives=candidate.alternatives[i];
  for(const [j,a] of alternatives.entries()){
   const k='s'+i+'-a'+j,next=j+1<alternatives.length?'s'+i+'-a'+(j+1)+'-hand':'incomplete',group='tec:'+c.id+':'+i+':'+j;
   const hold={kind:'funded-constrain',actor:a.actorId,manipulatorBody:a.manipulatorBody,body:a.instrumentBodyId,group,constraintKind:'grip',...cp(t.grip)};
   const cut={kind:'cut-solid-body',actor:a.actorId,bodyId:s.targetBodyId,newBodyId:s.newBodyId,cutMode:'convex-plane-v1',normalXYZ:cp(t.cut.normalXYZ),offsetM:t.cut.offsetM,partitionRatio:cp(t.cut.partitionRatio),toolBodyId:a.instrumentBodyId,gripGroup:group,constitutiveMode:'uniaxial-elastic-envelope-v1',processZoneM:t.cut.processZoneM};
   nodes.push({id:k+'-hand',kind:'branch',condition:{kind:'contact',a:a.manipulatorBody,b:a.instrumentBodyId,minPoints:Math.max(...t.grip.contactIndices)+1,maxDepthM:.0001},yes:k+'-target',no:next},
    {id:k+'-target',kind:'branch',condition:{kind:'contact',a:a.instrumentBodyId,b:s.targetBodyId,minPoints:3,maxDepthM:.0001},yes:k+'-hold',no:next},
    {id:k+'-hold',kind:'native',command:hold,witnesses:[{kind:'grip-active',group}],next:k+'-cut'},
    {id:k+'-cut',kind:'native',command:cut,witnesses:[{kind:'body-present',bodyId:s.newBodyId}],next:k+'-release'},
    {id:k+'-release',kind:'native',command:{kind:'release-constraint',actor:a.actorId,group},witnesses:[{kind:'grip-released',group}],next:stageEntry(i+1)});
  }
 }
 nodes.push({id:'done',kind:'finish',conditions:objectives},{id:'incomplete',kind:'finish',conditions:[]});
 check(nodes.length<=64,'native node budget');
 return {version:1,maxDurationS:0,maxCommands:3*c.stages.length,maxTransitions:nodes.length,budgets:cp(candidate.budgets),entry:stageEntry(0),nodes};
}
export function evaluateTechniqueCampaign(provider,{worldId,sources,contexts,campaign}){
 id(worldId);
 check(Array.isArray(sources)&&sources.length>=1&&sources.length<=4,'source budget');
 const templates=sources.map(s=>{fields(s,['worldId','baseline','protocol','evidence']);return abstractInstrumentTechnique(provider,s.worldId,s.baseline,s.protocol,s.evidence);});
 fields(campaign,['id','stages','candidates','maxWorkUJ']);id(campaign.id);check(campaign.id.length<=32&&nat(campaign.maxWorkUJ),'campaign envelope');
 const c=campaign;
 check(Array.isArray(c.stages)&&c.stages.length>=1&&c.stages.length<=4,'stage budget');
 for(const s of c.stages){fields(s,['sourceIndex','targetBodyId','newBodyId']);integer(s.sourceIndex,0,templates.length-1,'template index');id(s.targetBodyId);id(s.newBodyId);}
 check(uniq(c.stages.flatMap(s=>[s.targetBodyId,s.newBodyId])),'distinct existing targets and fresh outputs');
 check(Array.isArray(c.candidates)&&c.candidates.length>=1&&c.candidates.length<=4,'candidate budget');
 for(const candidate of c.candidates){
  fields(candidate,['id','alternatives','budgets']);id(candidate.id);check(candidate.id.length<=64&&Array.isArray(candidate.alternatives)&&candidate.alternatives.length===c.stages.length,'candidate stages');
  check(Array.isArray(candidate.budgets)&&candidate.budgets.length>=1&&candidate.budgets.length<=16,'actor budget');
  for(const b of candidate.budgets){fields(b,['actorId','maxWorkUJ']);id(b.actorId);check(nat(b.maxWorkUJ),'actor work');}
  check(uniq(candidate.budgets.map(b=>b.actorId))&&candidate.budgets.reduce((s,b)=>s+b.maxWorkUJ,0)<=c.maxWorkUJ,'common work cap');
  for(const list of candidate.alternatives){
   check(Array.isArray(list)&&list.length>=1&&list.length<=3,'substitution budget');
   for(const a of list){fields(a,['actorId','manipulatorBody','instrumentBodyId']);for(const k of Object.values(a))id(k);check(a.manipulatorBody!==a.instrumentBodyId&&candidate.budgets.some(b=>b.actorId===a.actorId)&&!c.stages.some(s=>[s.targetBodyId,s.newBodyId].includes(a.manipulatorBody)||[s.targetBodyId,s.newBodyId].includes(a.instrumentBodyId)),'distinct material/actuator roles');}
   check(uniq(list.map(a=>canonical(a))),'duplicate substitution');
  }
 }
 check(uniq(c.candidates.map(x=>x.id)),'candidate identity');
 const {p,o,e}=providerPorts(provider);
 check(Array.isArray(contexts)&&contexts.length>=1&&contexts.length<=4&&contexts.length*c.candidates.length<=16,'context budget');
 const worlds=contexts.map(x=>{
  fields(x,['id','baseline']);id(x.id);check(x.id.length<=64,'context id');
  const world=p.restore(cp(x.baseline)),v=o.world(world,{includeContacts:false});check(eq(p.checkpoint(world),x.baseline),'baseline witness');p.audit(world);
  const bodies=new Map(v.bodies.map(b=>[b.id,b])),actors=new Map(v.actors.map(a=>[a.id,a]));
  for(const s of c.stages)check(bodies.get(s.targetBodyId)?.materialSlotId!=null&&!bodies.has(s.newBodyId)&&!v.slots.some(r=>r.id===s.newBodyId),'fresh material goal');
  for(const a of c.candidates.flatMap(k=>k.alternatives.flat())){
   const actor=actors.get(a.actorId);check(actor&&[actor.mechanicalBodyId,...actor.segmentBodyIds].includes(a.manipulatorBody)&&bodies.get(a.instrumentBodyId)?.materialSlotId!=null&&!v.actors.some(b=>[b.mechanicalBodyId,...b.segmentBodyIds].includes(a.instrumentBodyId))&&!v.grips.some(g=>g.status==='active'&&g.b===a.instrumentBodyId),'observed instrument binding');
  }
  return {id:x.id,world};
 });
 check(uniq(worlds.map(x=>x.id)),'context identity');
 const declaration={version:1,id:c.id,maxWorkUJ:c.maxWorkUJ,maxDurationS:0,objectives:c.stages.map(s=>({kind:'body-present',bodyId:s.newBodyId})),candidates:c.candidates.map(k=>({id:k.id,program:compile(c,templates,k)}))};
 const report=e.compare(worlds,cp(declaration));
 check(report?.contractVersion===1&&report.committed===false&&report.campaignId===c.id&&eq(report.objectives,declaration.objectives)&&report.results.length===worlds.length*c.candidates.length,'native campaign witness');
 for(const [i,x] of worlds.entries())check(eq(p.checkpoint(x.world),contexts[i].baseline),'source changed');
 const rows=report.results.map(r=>{
  const ctx=report.contexts.find(x=>x.id===r.contextId),candidate=c.candidates.find(x=>x.id===r.candidateId);check(ctx&&candidate,'trial identity');
  if(r.status==='refused')return {contextId:r.contextId,candidateId:r.candidateId,status:r.status,reason:r.reason,workUJ:null,completedStages:null,transformedMassKg:null,workPerKgUJ:null,contactFallbacks:null,materialYield:null};
  check(['effective','objective-unmet'].includes(r.status)&&nat(r.workUJ)&&Array.isArray(r.receipt?.stages)&&r.receipt.workUJ===r.workUJ,'executed trial');
  const completedStages=[],contactFallbacks=r.receipt.trace.filter(t=>t.kind==='branch'&&t.observed?.passed===false).map(t=>({nodeId:t.nodeId,next:t.next}));
  const cuts=r.receipt.stages.filter(s=>s.command.kind==='cut-solid-body');
  for(const [i,stage] of cuts.entries()){
   const goal=c.stages[i],t=templates[goal.sourceIndex],q=stage.receipt.result,initial=ctx.initial.bodies.find(b=>b.id===goal.targetBodyId);
   check(stage.command.bodyId===goal.targetBodyId&&stage.command.newBodyId===goal.newBodyId&&q.constitutive?.admissible===true&&q.fragments.length===2&&close(q.cutAreaM2,t.cut.cutAreaM2),'native cut objective witness');
   check(q.fragments.every(f=>f.massKg>0)&&close(q.fragments.reduce((a,f)=>a+f.massKg,0),initial.massKg),'partition mass');
   for(const f of q.fragments){const b=r.final.bodies.find(x=>x.id===f.bodyId);check(b&&close(b.massKg,f.massKg)&&eq(b.shape,f.shape),'final fragment witness');}
   completedStages.push({stageIndex:i,targetBodyId:goal.targetBodyId,newBodyId:goal.newBodyId,instrumentBodyId:stage.command.toolBodyId,transformedMassKg:initial.massKg,cutWorkUJ:q.workUJ,receiptId:stage.receipt.id});
  }
  check((r.status==='effective')===(completedStages.length===c.stages.length),'goal completion agreement');
  const transformedMassKg=completedStages.reduce((s,x)=>s+x.transformedMassKg,0);
  return {contextId:r.contextId,candidateId:r.candidateId,status:r.status,reason:null,workUJ:r.workUJ,completedStages,transformedMassKg,workPerKgUJ:transformedMassKg>0?r.workUJ/transformedMassKg:null,contactFallbacks,materialYield:null};
 });
 check(uniq(rows.map(r=>canonical([r.contextId,r.candidateId]))),'complete trial coverage');
 return {version:1,contract:'TEC-C25-campaign',worldId,templates,campaign:cp(c),declaration,report,rows,selection:null,liveAdmission:null};
}
export function verifyTechniqueCampaign(provider,input,record){
 const r=evaluateTechniqueCampaign(provider,input);check(eq(r,record),'campaign evidence mismatch');return r;
}
export function exportTechniqueEvidence(provider,input,record){
 const r=verifyTechniqueCampaign(provider,input,record);
 return {version:1,contract:'TEC-C25-transfer',worldId:r.worldId,templates:r.templates,campaign:r.campaign,rows:r.rows,qualifiedCandidates:cp(r.report.candidates),pareto:cp(r.report.pareto),personalEvidence:false,recipientReevaluationRequired:true,authorization:null,autonomousDiscovery:null};
}
