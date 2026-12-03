// MEMORIA C39 — observed mechanical storage, native load pulses and unloaded retention.
// Region labels belong to observation only. No stored software bit or material reader.
import {describeAutomaticStructure} from './automatis.js';
import {canonical,id,fields,integer,number,vec} from '../core/validation.js';
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b);
const check=(x,m)=>{if(!x)throw Error('MORPHOS MEMORIA: '+m);};
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const close=(a,b)=>finite(a)&&finite(b)&&Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(a),Math.abs(b));
const sum=a=>a.reduce((n,x)=>{check(finite(x)&&finite(n+x),'finite energy ledger');return n+x;},0);
const dot=(a,b)=>sum(a.map((x,i)=>x*b[i]));
const zero=v=>v.every(x=>x===0);
function restore(p,s){
 check(p?.STRUCTURE_PORT_VERSION===1&&typeof p?.HydrosStructure?.restore==='function','native STRUCTURE required');
 check(s?.schemaVersion===1&&Array.isArray(s.config?.nodes)&&s.config.nodes.length<=128&&s.config.bars.length<=256&&s.config.hinges.length<=256&&s.config.contactPairs.length<=512,'structure scope');
 const w=p.HydrosStructure.restore(cp(s));check(eq(w.snapshot(),s),'snapshot witness');
 check(zero(s.config.gravity)&&s.state.loads.every(zero)&&s.config.nodes.every(n=>zero(n.load)),'unloaded zero-gravity reference required');
 return w;
}
// Shared projection for a validated sensor specification and a native memory sample.
// Global free-node rest and intactness remain conservative requirements.
export function projectMaterialMemorySample(sample,c){
 const coordinateM=dot(sample.positionsM[c.nodeIndex],c.axisXYZ);
 const regionId=c.regions.find(x=>coordinateM>=x.minM&&coordinateM<=x.maxM)?.id??null;
 const nearRest=sample.maxFreeForceN<=c.forceToleranceN&&sample.maxFreeSpeedMps<=c.speedToleranceMps;
 const readable=sample.unloaded&&sample.intact&&nearRest&&regionId!==null;
 return {coordinateM,regionId,readSymbol:readable?regionId:null,readable,nearRest};
}
function observation(p,s,c){
 const d=describeAutomaticStructure(p,s,c),r=d.observation,unloaded=s.state.loads.every(zero),intact=r.bars.every(b=>!b.broken);
 const sample={revision:r.steps,timeS:r.timeS,massKg:r.massKg,unloaded,intact,maxFreeForceN:r.maxFreeForceN,maxFreeSpeedMps:r.maxFreeSpeedMps,positionsM:r.positionsM,velocitiesMps:r.velocitiesMps,bars:r.bars,energy:r.energy,physicalReadoutDevice:null};
 return {...sample,...projectMaterialMemorySample(sample,c)};
}
export function readMaterialMemory(provider,baseline,configuration){
 restore(provider,baseline);return {version:1,contract:'MEM-C39-read',observation:observation(provider,baseline,configuration),readoutWorkJ:null,commonWorldBinding:null};
}
export function describeMaterialMemory(provider,baseline,configuration){
 const r=readMaterialMemory(provider,baseline,configuration);
 return {version:1,contract:'MEM-C39-description',configuration:cp(configuration),observation:r.observation,referenceGeometry:cp(baseline.config),distinguishableRegions:configuration.regions.map(r=>({id:r.id,minM:r.minM,maxM:r.maxM})),capacityBits:null,retentionGuarantee:null,commonWorldBinding:null};
}
function protocol(plan,s,c){
 fields(plan,['id','stages','goalRegionId','residualToleranceJ']);id(plan.id);check(c.regions.some(r=>r.id===plan.goalRegionId),'declared goal');
 number(plan.residualToleranceJ,1e-12,1,'energy tolerance');
 check(Array.isArray(plan.stages)&&plan.stages.length>=1&&plan.stages.length<=32,'stage budget');let duration=0;
 for(const t of plan.stages){
  const common=['kind','durationS','maxStep','maxSubsteps'];
  if(t.kind==='pulse'){fields(t,[...common,'nodeIndex','forceN']);integer(t.nodeIndex,0,s.config.nodes.length-1,'load node');check(!s.config.nodes[t.nodeIndex].fixed,'free load node');vec(t.forceN,3,-1e6,1e6,'applied force');check(!zero(t.forceN),'nonzero pulse');}
  else {fields(t,common);check(t.kind==='retain','operation kind');}
  number(t.durationS,.001,2,'duration');duration+=t.durationS;number(t.maxStep,1e-9,s.config.maxStep,'max step');integer(t.maxSubsteps,1,2048,'native substep budget');
 }
 check(duration<=32,'duration budget');return cp(plan);
}
export function trialMaterialMemory(provider,baseline,configuration,plan){
 const original=cp(baseline),w=restore(provider,baseline),initial=observation(provider,baseline,configuration),p=protocol(plan,baseline,configuration);
 check(initial.readable,'initial state must be readable');
 let state=cp(baseline);const samples=[initial],journal=[],transitions=[],fractures=[];let refusal=null,lastSymbol=initial.readSymbol;
 for(const [i,t] of p.stages.entries()){
  const before=samples.at(-1),solver=restore(provider,state),saved=solver.snapshot();let after,ns;
  try{
   if(t.kind==='pulse'){
    const loaded=solver.setLoad(t.nodeIndex,cp(t.forceN));check(eq(loaded.positions,before.positionsM)&&eq(loaded.velocities,before.velocitiesMps)&&eq(loaded.energy,before.energy),'load setting must not inject instantaneous energy');
   }
   solver.step(t.durationS,{maxStep:t.maxStep,maxSubsteps:t.maxSubsteps});
   if(t.kind==='pulse'){
    const held=solver.report(),unloaded=solver.setLoad(t.nodeIndex,[0,0,0]);
    check(eq(held.positions,unloaded.positions)&&eq(held.velocities,unloaded.velocities)&&eq(held.energy,unloaded.energy),'load removal must not alter mechanical state');
   }
   ns=solver.snapshot();after=observation(provider,ns,configuration);
  }catch(e){if(!(e instanceof RangeError))throw e;refusal={stage:i,reason:String(e.message)};break;}
  check(eq(ns.config,state.config)&&ns.state.loads.every(zero)&&after.massKg===initial.massKg&&close(after.timeS-before.timeS,t.durationS)&&after.revision>before.revision,'native continuity');
  const a=before.energy,b=after.energy,externalWorkJ=b.externalWork-a.externalWork,dampingLossJ=b.dampingLoss-a.dampingLoss,fractureLossJ=b.fractureLoss-a.fractureLoss,mechanicalChangeJ=b.mechanical-a.mechanical;
  const boundaryWorkJ=t.kind==='pulse'?dot(t.forceN,after.positionsM[t.nodeIndex].map((x,k)=>x-before.positionsM[t.nodeIndex][k])):0;
  check(close(externalWorkJ,boundaryWorkJ)&&dampingLossJ>=0&&fractureLossJ>=0,'native boundary work and loss witness');
  const residualJ=mechanicalChangeJ-externalWorkJ+dampingLossJ+fractureLossJ,nativeResidualIncrementJ=b.residual-a.residual;
  check(close(residualJ,nativeResidualIncrementJ),'native energy report');
  const withinDeclaredTolerance=[residualJ,nativeResidualIncrementJ,externalWorkJ-boundaryWorkJ].every(x=>Math.abs(x)<=p.residualToleranceJ);
  for(const [j,bar] of after.bars.entries()){
   const prev=before.bars[j];check(bar.index===prev.index&&(!prev.broken||bar.broken&&bar.brokenAt===prev.brokenAt),'native irreversible fracture');
   if(bar.broken&&!prev.broken)fractures.push({stage:i,barIndex:j,brokenAtS:bar.brokenAt});
  }
  if(after.readable&&after.readSymbol!==lastSymbol){transitions.push({stage:i,from:lastSymbol,to:after.readSymbol,readTimeS:after.timeS,exactSwitchTimeS:null});lastSymbol=after.readSymbol;}
  journal.push({stage:i,kind:t.kind,durationS:t.durationS,forceN:t.kind==='pulse'?cp(t.forceN):[0,0,0],externalWorkJ,boundaryWorkJ,dampingLossJ,fractureLossJ,mechanicalChangeJ,residualJ,nativeResidualIncrementJ,withinDeclaredTolerance,retainedAtEndpoints:t.kind==='retain'&&before.readable&&after.readable&&before.readSymbol===after.readSymbol});
  state=ns;samples.push(after);if(!withinDeclaredTolerance)break;
 }
 const final=samples.at(-1),externalWorkJ=final.energy.externalWork-initial.energy.externalWork,dampingLossJ=final.energy.dampingLoss-initial.energy.dampingLoss,fractureLossJ=final.energy.fractureLoss-initial.energy.fractureLoss,residualJ=final.energy.residual-initial.energy.residual;
 let finalObservedRetentionS=0;
 for(let i=journal.length-1;i>=0&&journal[i].retainedAtEndpoints;i--)finalObservedRetentionS+=journal[i].durationS;
 const withinDeclaredTolerance=Math.abs(residualJ)<=p.residualToleranceJ&&journal.every(j=>j.withinDeclaredTolerance);
 check(eq(baseline,original)&&eq(w.snapshot(),baseline),'source snapshot changed');
 const status=refusal?'native-refused-partial-sandbox':!withinDeclaredTolerance?'residual-outside-tolerance':!final.intact?'structure-damaged':final.readSymbol===p.goalRegionId?'goal-met-in-sandbox':'goal-unmet';
 return {version:1,contract:'MEM-C39-trial',configuration:cp(configuration),protocol:p,initial,final,samples,journal,transitions,fractures,refusal,metrics:{elapsedS:final.timeS-initial.timeS,externalWorkJ,dampingLossJ,fractureLossJ,residualJ,withinDeclaredTolerance,finalObservedRetentionS,readableChanges:transitions.length,returnedToInitialSymbol:final.readSymbol===initial.readSymbol&&transitions.length>=2,continuousRetentionProven:false,grossEnergyCostJ:null,readoutWorkJ:null},checkpoint:state,status,commonWorldBinding:null,liveAdmission:null};
}
export function compareMemoryPrograms(provider,baseline,configuration,plans){
 check(Array.isArray(plans)&&plans.length>=2&&plans.length<=4&&new Set(plans.map(p=>p.id)).size===plans.length&&plans.every(p=>p.goalRegionId===plans[0].goalRegionId&&p.residualToleranceJ===plans[0].residualToleranceJ&&eq(p.stages.map(t=>[t.kind,t.durationS,t.maxStep,t.maxSubsteps,t.nodeIndex??null]),plans[0].stages.map(t=>[t.kind,t.durationS,t.maxStep,t.maxSubsteps,t.nodeIndex??null]))),'matched goal and schedule required');
 return {version:1,contract:'MEM-C39-comparison',trials:plans.map(p=>trialMaterialMemory(provider,baseline,configuration,p)),selection:null};
}
export function verifyMaterialMemory(provider,baseline,configuration,plan,record){
 const r=trialMaterialMemory(provider,baseline,configuration,plan);check(eq(r,record),'memory evidence mismatch');return r;
}
export function exportMemoryEvidence(provider,baseline,configuration,plan,record){
 const r=verifyMaterialMemory(provider,baseline,configuration,plan,record),{checkpoint,...evidence}=r;
 return {version:1,contract:'MEM-C39-evidence',evidence,personalEvidence:false,recipientReevaluationRequired:true,commonWorldBinding:null,liveAdmission:null};
}
