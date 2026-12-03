// REGULATIO C37 — sampled thermal feedback hypotheses over native THERMOS.
// External heat source/sink budgets are explicit experimental accounts, not
// physical reservoirs or an autonomous material controller.
import {describeTransmissionNetwork} from './transmissio.js';
import {canonical,id,fields,integer,number} from '../core/validation.js';
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b);
const check=(x,m)=>{if(!x)throw Error('MORPHOS REGULATIO: '+m);};
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const sum=a=>a.reduce((s,x)=>{check(finite(x)&&finite(s+x),'finite ledger');return s+x;},0);
const uniq=a=>new Set(a).size===a.length,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function restore(p,s){
 check(p?.THERMOS_PORT_VERSION===1&&typeof p?.HydrosThermos?.restore==='function','native THERMOS required');
 check(s?.version===1&&Array.isArray(s.state?.temperature)&&s.state.temperature.length<=4096,'grid budget');
 const w=p.HydrosThermos.restore(cp(s));check(eq(w.snapshot(),s),'snapshot witness');
 check(w.report().boundary==='insulated'&&['power','boundaryFlux','u','v'].every(k=>s.state[k].every(x=>x===0)),'stationary unpowered snapshot required');
 return w;
}
function spec(c,n){
 fields(c,['loops','sourceBudgetJ','sinkBudgetJ','equilibrium']);
 number(c.sourceBudgetJ,0,1e9,'source budget');number(c.sinkBudgetJ,0,1e9,'sink budget');
 fields(c.equilibrium,['dwellIntervals','maxCellChangeK','targetToleranceK']);
 integer(c.equilibrium.dwellIntervals,1,16,'dwell');number(c.equilibrium.maxCellChangeK,1e-12,1e6,'cell change');number(c.equilibrium.targetToleranceK,1e-12,1e6,'target tolerance');
 check(Array.isArray(c.loops)&&c.loops.length>=1&&c.loops.length<=4&&uniq(c.loops.map(l=>l.id)),'loop budget');
 const actuated=new Set();
 for(const l of c.loops){
  fields(l,['id','sensorCells','actuatorCells','targetK','maxHeatW','maxCoolW']);id(l.id);
  for(const a of [l.sensorCells,l.actuatorCells]){check(Array.isArray(a)&&a.length>=1&&a.length<=n&&uniq(a),'cell scope');a.forEach(k=>integer(k,0,n-1,'cell index'));}
  for(const k of l.actuatorCells){check(!actuated.has(k),'disjoint actuator scope');actuated.add(k);}
  number(l.targetK,1e-6,1e8,'target');number(l.maxHeatW,0,1e8,'heating bound');number(l.maxCoolW,0,1e8,'cooling bound');
 }
 return cp(c);
}
function experiment(e,c,n){
 fields(e,['id','controllers','stages','residualToleranceJ']);id(e.id);number(e.residualToleranceJ,1e-12,1,'energy tolerance');
 check(Array.isArray(e.controllers)&&e.controllers.length===c.loops.length&&uniq(e.controllers.map(x=>x.loopId)),'controller scope');
 for(const a of e.controllers){
  check(c.loops.some(l=>l.id===a.loopId),'loop identity');
  if(a.kind==='passive')fields(a,['loopId','kind']);
  else if(a.kind==='proportional'){fields(a,['loopId','kind','gainWPerK']);number(a.gainWPerK,0,1e8,'gain');}
  else if(a.kind==='hysteresis'){fields(a,['loopId','kind','halfBandK']);number(a.halfBandK,1e-9,1e6,'band');}
  else throw Error('MORPHOS REGULATIO: controller kind');
 }
 check(Array.isArray(e.stages)&&e.stages.length>=1&&e.stages.length<=64,'stage budget');let time=0;
 for(const t of e.stages){fields(t,['durationS','maxDt','maxSubsteps','disturbance']);number(t.durationS,.001,4,'duration');time+=t.durationS;number(t.maxDt,1e-6,4,'native step');integer(t.maxSubsteps,1,4096,'native work budget');
  check(Array.isArray(t.disturbance)&&t.disturbance.length<=n&&uniq(t.disturbance.map(d=>d.cell)),'disturbance scope');
  for(const d of t.disturbance){fields(d,['cell','powerW']);integer(d.cell,0,n-1,'disturbance cell');number(d.powerW,-1e8,1e8,'external disturbance');}
 }
 check(time<=64,'duration budget');return cp(e);
}
function observe(p,s,partition,c){
 const d=describeTransmissionNetwork(p,s,partition).observation,T=d.temperaturesK,C=d.capacitiesJK;
 const sensors=c.loops.map(l=>{const capacityJK=sum(l.sensorCells.map(k=>C[k])),temperatureK=sum(l.sensorCells.map(k=>C[k]*T[k]))/capacityJK;
  return {loopId:l.id,temperatureK,targetK:l.targetK,errorK:l.targetK-temperatureK,capacityJK};});
 return {timeS:d.timeS,steps:d.steps,massKg:d.massKg,thermalEnergyJ:d.energy.thermal,nativeLedger:d.energy,temperaturesK:T,capacitiesJK:C,sensors,regions:d.regions,interfaces:d.graph.edges.filter(e=>e.fromRegion!==e.toRegion),commonWorldBinding:null};
}
export function describeRegulation(provider,baseline,partition,configuration){
 const w=restore(provider,baseline),c=spec(configuration,w.fields().temperature.length);
 return {version:1,contract:'REG-C37-description',configuration:c,observation:observe(provider,baseline,partition,c),controlInterfaces:c.loops.map(l=>({loopId:l.id,sensorCells:cp(l.sensorCells),actuatorCells:cp(l.actuatorCells),materialSensor:null,materialActuator:null})),physicalController:null};
}
function requested(l,a,T,prior){
 const err=l.targetK-T;
 if(a.kind==='passive')return {mode:'hold',powerW:0};
 if(a.kind==='proportional'){const p=clamp(a.gainWPerK*err,-l.maxCoolW,l.maxHeatW);return {mode:p>0?'heat':p<0?'cool':'hold',powerW:p};}
 // Hysteresis: start outside the band, stop at the target, reverse if
 // the opposite threshold was crossed during the previous held interval.
 const mode=err>a.halfBandK?'heat':err< -a.halfBandK?'cool':prior==='heat'&&err>0?'heat':prior==='cool'&&err<0?'cool':'hold';
 return {mode,powerW:mode==='heat'?l.maxHeatW:mode==='cool'?-l.maxCoolW:0};
}
function metrics(samples,journal,c){
 const initial=samples[0],final=samples.at(-1),dwell=c.equilibrium.dwellIntervals;
 const sensorMetrics=c.loops.map(l=>{
  const rows=samples.map(s=>s.sensors.find(x=>x.loopId===l.id)),errors=rows.map(x=>x.errorK);
  let previous=0,crossings=0;for(const e of errors){const sign=Math.abs(e)<=1e-9?0:Math.sign(e);if(sign){if(previous&&sign!==previous)crossings++;previous=sign;}}
  const integratedAbsoluteErrorKS=sum(journal.map((j,i)=>Math.abs(errors[i])*j.durationS));
  return {loopId:l.id,initialTemperatureK:rows[0].temperatureK,finalTemperatureK:rows.at(-1).temperatureK,maxAbsErrorK:Math.max(...errors.map(Math.abs)),sampledTargetCrossings:crossings,integratedAbsoluteErrorKS,finalBandDwell:journal.length>=dwell&&errors.slice(-(dwell+1)).every(e=>Math.abs(e)<=c.equilibrium.targetToleranceK),asymptoticStability:null};
 });
 const quiet=journal.length>=dwell&&journal.slice(-dwell).every(j=>j.maxCellChangeK<=c.equilibrium.maxCellChangeK);
 return {sensorMetrics,elapsedS:final.timeS-initial.timeS,sourceHeatJ:sum(journal.map(j=>j.sourceHeatJ)),sinkHeatJ:sum(journal.map(j=>j.sinkHeatJ)),disturbanceHeatJ:sum(journal.map(j=>j.disturbanceHeatJ)),thermalChangeJ:sum(initial.temperaturesK.map((T,k)=>initial.capacitiesJK[k]*(final.temperaturesK[k]-T))),sampledStationary:quiet,withinTargetBand:sensorMetrics.every(m=>m.finalBandDwell),equilibriumProven:false,instabilityProven:false};
}
export function trialRegulation(provider,baseline,partition,configuration,plan){
 const original=cp(baseline),w=restore(provider,baseline),c=spec(configuration,w.fields().temperature.length),e=experiment(plan,c,w.fields().temperature.length);
 let state=cp(baseline),source=c.sourceBudgetJ,sink=c.sinkBudgetJ;const initial=observe(provider,state,partition,c),samples=[initial],journal=[],modes=new Map(c.loops.map(l=>[l.id,'hold']));let refusal=null;
 for(const [i,t] of e.stages.entries()){
  const before=samples.at(-1),solver=restore(provider,state),power=Array(before.temperaturesK.length).fill(0);let sourceNext=source,sinkNext=sink;
  const actions=c.loops.map(l=>{
   const a=e.controllers.find(x=>x.loopId===l.id),T=before.sensors.find(x=>x.loopId===l.id).temperatureK,r=requested(l,a,T,modes.get(l.id));
   const requestedJ=r.powerW*t.durationS;
   const grantedJ=requestedJ>=0?Math.min(requestedJ,sourceNext):-Math.min(-requestedJ,sinkNext);
   if(grantedJ>=0)sourceNext-=grantedJ;else sinkNext+=grantedJ;
   const appliedPowerW=grantedJ/t.durationS;for(const k of l.actuatorCells)power[k]+=appliedPowerW/l.actuatorCells.length;
   return {loopId:l.id,mode:r.mode,observedTemperatureK:T,requestedPowerW:r.powerW,appliedPowerW,externalHeatJ:grantedJ,budgetLimited:Math.abs(grantedJ-requestedJ)>1e-12};
  });
  for(const d of t.disturbance)power[d.cell]+=d.powerW;
  const disturbanceHeatJ=sum(t.disturbance.map(d=>d.powerW*t.durationS)),sourceHeatJ=sum(actions.map(a=>Math.max(0,a.externalHeatJ))),sinkHeatJ=sum(actions.map(a=>Math.max(0,-a.externalHeatJ))),expectedHeat=sourceHeatJ-sinkHeatJ+disturbanceHeatJ;
  let step;
  try{solver.setPower(power);step=solver.step(t.durationS,{maxDt:t.maxDt,maxSubsteps:t.maxSubsteps});}catch(err){if(!(err instanceof RangeError))throw err;refusal={stage:i,reason:String(err.message)};break;}
  // Remove held experimental power before observing closed-network geometry.
  // This resets only a native input field, not temperatures or any energy ledger.
  solver.setPower(0);const next=solver.snapshot(),after=observe(provider,next,partition,c);
  check(eq(next.config,state.config)&&eq(after.capacitiesJK,before.capacitiesJK)&&after.massKg===before.massKg&&after.steps-before.steps===step.substeps&&Math.abs(after.timeS-before.timeS-t.durationS)<=1e-9,'native continuity');
  const nativeHeat=after.nativeLedger.sourceHeat-before.nativeLedger.sourceHeat;
  const delta=sum(before.temperaturesK.map((T,k)=>before.capacitiesJK[k]*(after.temperaturesK[k]-T))),residualJ=delta-expectedHeat,nativeResidualIncrementJ=after.nativeLedger.residual-before.nativeLedger.residual;
  check(after.nativeLedger.boundaryHeat===before.nativeLedger.boundaryHeat&&after.nativeLedger.recoveredHeat===before.nativeLedger.recoveredHeat,'no hidden heat import');
  const withinDeclaredTolerance=[residualJ,nativeResidualIncrementJ,nativeHeat-expectedHeat].every(x=>Math.abs(x)<=e.residualToleranceJ);
  journal.push({stage:i,durationS:t.durationS,nativeSubsteps:step.substeps,actions,disturbanceHeatJ,sourceHeatJ,sinkHeatJ,expectedHeatJ:expectedHeat,nativeHeatJ:nativeHeat,residualJ,nativeResidualIncrementJ,withinDeclaredTolerance,maxCellChangeK:Math.max(...before.temperaturesK.map((T,k)=>Math.abs(after.temperaturesK[k]-T)))});
  state=next;samples.push(after);source=sourceNext;sink=sinkNext;for(const a of actions)modes.set(a.loopId,a.mode);
  if(!withinDeclaredTolerance)break;
 }
 const m=metrics(samples,journal,c),residualJ=m.thermalChangeJ-m.sourceHeatJ+m.sinkHeatJ-m.disturbanceHeatJ;
 const withinDeclaredTolerance=Math.abs(residualJ)<=e.residualToleranceJ&&Math.abs(c.sourceBudgetJ-source-m.sourceHeatJ)<=e.residualToleranceJ&&Math.abs(c.sinkBudgetJ-sink-m.sinkHeatJ)<=e.residualToleranceJ&&journal.every(j=>j.withinDeclaredTolerance);
 check(eq(baseline,original),'source snapshot changed');
 return {version:1,contract:'REG-C37-trial',configuration:c,partition:cp(partition),protocol:e,initial,final:samples.at(-1),samples,journal,refusal,metrics:{...m,residualJ,withinDeclaredTolerance,sourceBudgetRemainingJ:source,sinkBudgetRemainingJ:sink,physicalController:null,controlWorkJ:null},checkpoint:state,status:refusal?'native-refused-partial-sandbox':!withinDeclaredTolerance?'residual-outside-tolerance':journal.length===e.stages.length?'completed-native-experiment':'incomplete',liveAdmission:null};
}
export function compareRegulationPrograms(provider,baseline,partition,configuration,plans){
 check(Array.isArray(plans)&&plans.length>=2&&plans.length<=4&&uniq(plans.map(p=>p.id))&&plans.every(p=>eq(p.stages,plans[0].stages)&&p.residualToleranceJ===plans[0].residualToleranceJ),'matched disturbances and native settings required');
 return {version:1,contract:'REG-C37-comparison',trials:plans.map(p=>trialRegulation(provider,baseline,partition,configuration,p)),selection:null};
}
export function verifyRegulation(provider,baseline,partition,configuration,plan,record){
 const r=trialRegulation(provider,baseline,partition,configuration,plan);check(eq(r,record),'regulation evidence mismatch');return r;
}
export function exportRegulationEvidence(provider,baseline,partition,configuration,plan,record){
 const r=verifyRegulation(provider,baseline,partition,configuration,plan,record);
 return {version:1,contract:'REG-C37-evidence',configuration:r.configuration,partition:r.partition,protocol:r.protocol,status:r.status,initial:r.initial,final:r.final,metrics:r.metrics,journal:r.journal,refusal:r.refusal,personalEvidence:false,recipientReevaluationRequired:true,commonWorldBinding:null,liveAdmission:null};
}
