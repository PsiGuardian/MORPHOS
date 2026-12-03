// AUTOMATIS C38: native passive structural transitions, phase thresholds,
// and explicitly authored state-conditioned native compositions. Separate domains.
import {runConversionExperiment} from './conversio.js';
import {projectPhysicalWorld} from '../projection/physical-observation.js';
import {canonical,id,fields,integer,number,vec} from '../core/validation.js';
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b);
const check=(x,m)=>{if(!x)throw Error('MORPHOS AUTOMATIS: '+m);};
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const uniq=a=>new Set(a).size===a.length,nat=x=>Number.isSafeInteger(x)&&x>=0;
const sum=a=>a.reduce((n,x)=>{check(finite(x)&&finite(n+x),'finite ledger');return n+x;},0);
const dot=(a,b)=>sum(a.map((x,i)=>x*b[i])),dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const close=(a,b)=>finite(a)&&finite(b)&&Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(a),Math.abs(b));
function structure(provider,baseline){
 check(provider?.STRUCTURE_PORT_VERSION===1&&typeof provider?.HydrosStructure?.restore==='function','native STRUCTURE required');
 check(baseline?.schemaVersion===1&&Array.isArray(baseline.config?.nodes)&&baseline.config.nodes.length<=128&&baseline.config.bars.length<=256&&baseline.config.hinges.length<=256&&baseline.config.contactPairs.length<=512,'structure scope');
 const s=provider.HydrosStructure.restore(cp(baseline));check(eq(s.snapshot(),baseline),'snapshot witness');return s;
}
function sensors(c,n){
 fields(c,['nodeIndex','axisXYZ','regions','forceToleranceN','speedToleranceMps']);
 integer(c.nodeIndex,0,n-1,'sensor node');vec(c.axisXYZ,3,-1,1,'sensor axis');check(close(Math.hypot(...c.axisXYZ),1),'unit axis');
 number(c.forceToleranceN,1e-12,1e6,'force tolerance');number(c.speedToleranceMps,1e-12,1e6,'speed tolerance');
 check(Array.isArray(c.regions)&&c.regions.length>=2&&c.regions.length<=8&&uniq(c.regions.map(r=>r.id)),'region scope');
 for(const r of c.regions){fields(r,['id','minM','maxM']);id(r.id);number(r.minM,-1e6,1e6,'minimum');number(r.maxM,-1e6,1e6,'maximum');check(r.maxM>r.minM,'interval');}
 for(let i=0;i<c.regions.length;i++)for(let j=i+1;j<c.regions.length;j++)check(c.regions[i].maxM<c.regions[j].minM||c.regions[j].maxM<c.regions[i].minM,'disjoint closed regions');
 return cp(c);
}
function report(w,c){
 const r=w.report(),s=w.snapshot(),coordinateM=dot(r.positions[c.nodeIndex],c.axisXYZ);
 const free=r.positions.map((_,i)=>i).filter(i=>!s.config.nodes[i].fixed);
 const maxFreeForceN=Math.max(0,...free.map(i=>Math.hypot(...r.forces[i]))),maxFreeSpeedMps=Math.max(0,...free.map(i=>Math.hypot(...r.velocities[i])));
 check(['mechanical','initial','externalWork','dampingLoss','fractureLoss','residual'].every(k=>finite(r.energy[k])),'native energy report');
 return {timeS:r.time,steps:r.steps,massKg:r.mass,positionsM:cp(r.positions),velocitiesMps:cp(r.velocities),forcesN:cp(r.forces),bars:cp(r.bars),hinges:cp(r.hinges),energy:cp(r.energy),coordinateM,regionId:c.regions.find(x=>coordinateM>=x.minM&&coordinateM<=x.maxM)?.id??null,maxFreeForceN,maxFreeSpeedMps,nearRest:maxFreeForceN<=c.forceToleranceN&&maxFreeSpeedMps<=c.speedToleranceMps,stableEquilibriumProven:false};
}
export function describeAutomaticStructure(provider,baseline,configuration){
 const w=structure(provider,baseline),c=sensors(configuration,baseline.config.nodes.length);check(!baseline.config.nodes[c.nodeIndex].fixed,'free observed node');
 return {version:1,contract:'AUT-C38-structure-description',configuration:c,observation:report(w,c),nativeGeometry:cp(baseline.config),automaticFunction:null,commonWorldBinding:null};
}
export function trialAutomaticStructure(provider,baseline,configuration,plan){
 fields(plan,['id','stages','residualToleranceJ']);id(plan.id);number(plan.residualToleranceJ,1e-12,1,'residual tolerance');
 const original=cp(baseline),w=structure(provider,baseline),c=sensors(configuration,baseline.config.nodes.length);
 check(!baseline.config.nodes[c.nodeIndex].fixed,'free observed node');
 check(Array.isArray(plan.stages)&&plan.stages.length>=1&&plan.stages.length<=32,'stage budget');
 let total=0;for(const t of plan.stages){fields(t,['durationS','maxStep','maxSubsteps']);number(t.durationS,.001,2,'duration');total+=t.durationS;number(t.maxStep,1e-9,baseline.config.maxStep,'native max step');integer(t.maxSubsteps,1,2048,'native substep budget');}check(total<=16,'duration budget');
 const initial=report(w,c),samples=[initial],journal=[],transitions=[],fractures=[];let refusal=null;
 for(const [i,t] of plan.stages.entries()){
  const before=samples.at(-1),saved=w.snapshot();let r;
  try{r=w.step(t.durationS,{maxStep:t.maxStep,maxSubsteps:t.maxSubsteps});}catch(e){if(!(e instanceof RangeError))throw e;check(eq(w.snapshot(),saved),'native refusal changed state');refusal={stage:i,reason:String(e.message)};break;}
  const after=report(w,c),now=w.snapshot();
  check(eq(now.config,baseline.config)&&eq(now.state.loads,baseline.state.loads)&&after.massKg===initial.massKg&&close(after.timeS-before.timeS,t.durationS)&&after.steps>before.steps,'native structural continuity');
  const a=before.energy,b=after.energy,externalWorkJ=b.externalWork-a.externalWork,dampingLossJ=b.dampingLoss-a.dampingLoss,fractureLossJ=b.fractureLoss-a.fractureLoss,mechanicalChangeJ=b.mechanical-a.mechanical;
  const residualJ=mechanicalChangeJ-externalWorkJ+dampingLossJ+fractureLossJ,nativeResidualIncrementJ=b.residual-a.residual;
  check(dampingLossJ>=0&&fractureLossJ>=0&&close(residualJ,nativeResidualIncrementJ),'native energy ledger');
  const withinDeclaredTolerance=Math.abs(residualJ)<=plan.residualToleranceJ&&Math.abs(nativeResidualIncrementJ)<=plan.residualToleranceJ;
  if(before.regionId!==after.regionId)transitions.push({stage:i,from:before.regionId,to:after.regionId,intervalS:[before.timeS,after.timeS],coordinateBeforeM:before.coordinateM,coordinateAfterM:after.coordinateM,exactCrossingTimeS:null});
  check(after.bars.length===before.bars.length,'bar continuity');
  for(const [j,bar] of after.bars.entries()){const prior=before.bars[j];check(bar.index===prior.index&&(!prior.broken||bar.broken&&bar.brokenAt===prior.brokenAt),'native irreversible fracture');if(bar.broken&&!prior.broken){check(finite(bar.brokenAt)&&bar.brokenAt>=before.timeS&&bar.brokenAt<=after.timeS,'native fracture time');fractures.push({stage:i,barIndex:bar.index,brokenAtS:bar.brokenAt,previousSampleStressPa:prior.stress,thresholdStressPa:null});}}
  journal.push({stage:i,durationS:t.durationS,nativeSubsteps:after.steps-before.steps,externalWorkJ,dampingLossJ,fractureLossJ,mechanicalChangeJ,residualJ,nativeResidualIncrementJ,withinDeclaredTolerance});samples.push(after);
  if(!withinDeclaredTolerance)break;
 }
 const final=samples.at(-1),residualJ=final.energy.residual-initial.energy.residual,withinDeclaredTolerance=Math.abs(residualJ)<=plan.residualToleranceJ&&journal.every(j=>j.withinDeclaredTolerance);
 const returnedToInitialRegion=initial.regionId!==null&&final.regionId===initial.regionId&&samples.some(x=>x.regionId!==initial.regionId);
 check(eq(baseline,original),'source snapshot changed');
 return {version:1,contract:'AUT-C38-structure',configuration:c,protocol:cp(plan),initial,final,samples,journal,transitions,fractures,refusal,metrics:{elapsedS:final.timeS-initial.timeS,externalWorkJ:final.energy.externalWork-initial.energy.externalWork,dampingLossJ:final.energy.dampingLoss-initial.energy.dampingLoss,fractureLossJ:final.energy.fractureLoss-initial.energy.fractureLoss,residualJ,withinDeclaredTolerance,returnedToInitialRegion,cycleProven:false},checkpoint:w.snapshot(),status:refusal?'native-refused-partial-sandbox':!withinDeclaredTolerance?'residual-outside-tolerance':'completed-native-experiment',commonWorldBinding:null,liveAdmission:null};
}
// Change only initial displacement/velocity, not reference shape, materials,
// constraints, forcing or solver. Distinct near-rest outcomes are candidates.
export function compareAutomaticStructures(provider,baseline,configuration,plan,alternatives){
 const w=structure(provider,baseline),s=w.snapshot();check(s.state.time===0&&s.state.steps===0,'genesis comparison only');
 check(Array.isArray(alternatives)&&alternatives.length>=2&&alternatives.length<=8&&uniq(alternatives.map(a=>a.id)),'alternatives');
 const rows=alternatives.map(a=>{fields(a,['id','initialConditions']);id(a.id);check(Array.isArray(a.initialConditions)&&a.initialConditions.length<=s.config.nodes.length&&uniq(a.initialConditions.map(x=>x.nodeIndex)),'initial condition scope');
 const config=cp(s.config);for(const q of a.initialConditions){fields(q,['nodeIndex','displacementM','velocityMps']);integer(q.nodeIndex,0,config.nodes.length-1,'node');check(!config.nodes[q.nodeIndex].fixed,'free node');vec(q.displacementM,3,-100,100,'displacement');vec(q.velocityMps,3,-100,100,'velocity');Object.assign(config.nodes[q.nodeIndex],{displacement:cp(q.displacementM),velocity:cp(q.velocityMps)});}
 const start=new provider.HydrosStructure(config).snapshot();return {id:a.id,initialConditions:cp(a.initialConditions),result:trialAutomaticStructure(provider,start,configuration,plan)};});
 const candidateRegions=[...new Set(rows.filter(r=>r.result.status==='completed-native-experiment'&&r.result.final.nearRest&&r.result.final.regionId!==null).map(r=>r.result.final.regionId))];
 return {version:1,contract:'AUT-C38-comparison',rows,candidateRegions,multipleNearRestRegions:candidateRegions.length>=2,multistabilityProven:false,selection:null};
}
// Reuse CONVERSIO's native enthalpy path; thresholds classify observed fractions,
// not a material actuator or a trigger of any other physical domain.
export function observePhaseTransitions(provider,experiment){
 check(experiment?.kind==='phase-storage','native phase experiment');const r=runConversionExperiment(provider,experiment);
 const phase=s=>s.fractions.map((x,i)=>x>0?['solid','liquid','vapour'][i]:null).filter(Boolean).join('+');
 const states=r.samples.map((s,i)=>({sample:i,phase:phase(s),temperatureK:s.temperatureK,enthalpyJ:s.enthalpyJ,fractions:cp(s.fractions)}));
 const transitions=states.slice(1).flatMap((s,i)=>s.phase!==states[i].phase?[{from:states[i].phase,to:s.phase,fromSample:i,toSample:i+1,enthalpyIntervalJ:[states[i].enthalpyJ,s.enthalpyJ],exactTransitionTimeS:null}]:[]);
 return {version:1,contract:'AUT-C38-phase',states,transitions,experiment:r,cycleStateRestored:r.metrics.stateRestored,autonomousCycle:false,commonWorldBinding:null,liveAdmission:null};
}
// Native COMPOSITIO interprets every branch and executes every command.
// MORPHOS only projects and checks the resulting candidate frames and trace.
export function trialConditionalComposition(provider,worldId,baseline,plan){
 id(worldId);const p=provider?.cinematicaPhysicalWorldPort,o=provider?.physicalObservationPortV5,d=provider?.dynamicCompositionPort;
 check(p?.version===5&&o?.version===5&&d?.version===1,'native conditional execution required');
 const world=p.restore(cp(baseline));check(eq(p.checkpoint(world),baseline),'baseline witness');const initialAudit=p.audit(world);
 const initial=o.world(world,{includeContacts:false});projectPhysicalWorld(worldId,initial);
 check(plan?.version===1&&plan.expectedRevision===initial.revision&&Array.isArray(plan.nodes)&&plan.nodes.length<=64&&nat(plan.maxCommands)&&plan.maxCommands<=32&&nat(plan.maxTransitions)&&plan.maxTransitions<=128,'bounded native program');
 let result;
 try{result=d.prepareMotus(world,cp(plan));}catch(e){if(!(e instanceof RangeError))throw e;check(eq(p.checkpoint(world),baseline),'native refusal changed source');return {version:1,contract:'AUT-C38-conditional',worldId,status:'native-refused',reason:String(e.message),trace:null,workUJ:null,checkpoint:cp(baseline),liveAdmission:null};}
 const rr=result.receipt,finalState=p.restore(result.checkpoint),final=o.world(finalState,{includeContacts:false}),a=p.audit(finalState);
 check(result.committed===false&&rr.status==='executed'&&rr.baseRevision===initial.revision&&rr.finalRevision===final.revision&&result.frames.length===rr.stages.length&&rr.trace.length<=plan.maxTransitions&&rr.stages.length<=plan.maxCommands,'native program receipt');
 let before=initial;const journal=[];
 for(const [i,f] of result.frames.entries()){
  const stage=rr.stages[i];check(f.index===i&&f.nodeId===stage.nodeId&&eq(f.command,stage.command)&&eq(f.receipt,stage.receipt)&&eq(f.previous,before)&&f.observation.revision===before.revision+1,'native frame adjacency');
  // Projection validates complete before/after observations; native prepare
  // frames do not contain the stepWorld delta, so no delta is manufactured.
  projectPhysicalWorld(worldId,f.observation);check(eq(before.balances.constituents,f.observation.balances.constituents),'constituent conservation');
  journal.push({index:i,nodeId:f.nodeId,command:cp(f.command),receipt:cp(f.receipt),previousRevision:before.revision,revision:f.observation.revision});before=f.observation;
 }
 check(eq(before,final)&&eq(initialAudit.constituentG,a.constituentG)&&a.workSpentUJ-initialAudit.workSpentUJ===rr.workUJ&&eq(p.checkpoint(world),baseline),'native program closure');
 const nodes=new Map(plan.nodes.map(n=>[n.id,n]));let next=plan.entry,revision=initial.revision,stageIndex=0;
 for(const t of rr.trace){const n=nodes.get(next);check(n&&t.nodeId===next&&t.kind===n.kind,'native trace path');
  if(t.kind==='branch'){check(t.revision===revision&&typeof t.observed?.passed==='boolean'&&t.next===(t.observed.passed?n.yes:n.no),'native branch witness');next=t.next;}
  else if(t.kind==='finish'){check(t.revision===revision&&t.conditions.every(q=>q.passed)&&stageIndex===journal.length&&t===rr.trace.at(-1),'native finish witness');next=null;}
  else{check(t.stageIndex===stageIndex&&journal[stageIndex]?.nodeId===n.id&&t.revision===revision+1&&t.next===n.next,'native operation trace');revision++;stageIndex++;next=t.next;}
 }
 check(next===null&&revision===final.revision,'native terminal trace');
 const branchVisits=rr.trace.filter(t=>t.kind==='branch').map(t=>({nodeId:t.nodeId,revision:t.revision,condition:cp(nodes.get(t.nodeId).condition),observed:cp(t.observed),next:t.next}));
 return {version:1,contract:'AUT-C38-conditional',worldId,status:'native-prepared',reason:null,initialRevision:initial.revision,finalRevision:final.revision,trace:cp(rr.trace),branchVisits,journal,workUJ:rr.workUJ,debits:cp(rr.debits),physicalDurationS:rr.physicalDurationS,checkpoint:cp(result.checkpoint),materialController:null,liveAdmission:null};
}
export function verifyAutomaticStructure(provider,baseline,configuration,plan,record){const r=trialAutomaticStructure(provider,baseline,configuration,plan);check(eq(r,record),'structural evidence mismatch');return r;}
export function verifyConditionalComposition(provider,worldId,baseline,plan,record){const r=trialConditionalComposition(provider,worldId,baseline,plan);check(eq(r,record),'conditional evidence mismatch');return r;}
export function exportAutomaticEvidence(provider,experiment,record){
 let r;fields(experiment,['kind'],['baseline','configuration','plan','worldId','phaseExperiment']);
 if(experiment.kind==='structure')r=verifyAutomaticStructure(provider,experiment.baseline,experiment.configuration,experiment.plan,record);
 else if(experiment.kind==='conditional')r=verifyConditionalComposition(provider,experiment.worldId,experiment.baseline,experiment.plan,record);
 else if(experiment.kind==='phase'){r=observePhaseTransitions(provider,experiment.phaseExperiment);check(eq(r,record),'phase evidence mismatch');}
 else throw Error('MORPHOS AUTOMATIS: evidence domain');
 const {checkpoint,...evidence}=r;
 return {version:1,contract:'AUT-C38-evidence',domain:experiment.kind,evidence,personalEvidence:false,recipientReevaluationRequired:true,autonomousDiscovery:null,liveAdmission:null};
}
