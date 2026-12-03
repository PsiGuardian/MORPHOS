// CONVERSIO C35 — detached native material energy experiments.
// Distinct native domains: no implicit energy bridge or common-world admission.
import {canonical,id,fields,integer,number} from '../core/validation.js';
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b);
const check=(x,m)=>{if(!x)throw Error('MORPHOS CONVERSIO: '+m);};
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const close=(a,b,tol=1e-8)=>finite(a)&&finite(b)&&Math.abs(a-b)<=tol*Math.max(1,Math.abs(a),Math.abs(b));
const sum=a=>a.reduce((n,x)=>{check(finite(x)&&finite(n+x),'finite energy ledger');return n+x;},0);
const uniq=a=>new Set(a).size===a.length;
const energyKeys=['fluid','solid','thermal','solidThermal'];
const ledgerKeys=['dragHeat','viscousHeat','dampingHeat','solidToFluidHeat','fluidDragWork','solidDragWork','fluidExternalWork','solidExternalWork','thermalExternalHeat','fractureLoss'];
function providerCheck(p){
 check(p?.MULTIPHYSICS_PORT_VERSION===1&&p?.thermophasePort?.version===1&&['createMultiphysicsState','advanceMultiphysics','multiphysicsReport','thermoelasticCell'].every(k=>typeof p[k]==='function'),'native conversion contracts');
}
function limits(s){
 check(s?.version===1&&Array.isArray(s.fluid?.state?.u)&&s.fluid.state.u.length<=4096&&Array.isArray(s.structure?.config?.nodes)&&s.structure.config.nodes.length<=128&&Array.isArray(s.structure.config.bars)&&s.structure.config.bars.length<=256&&Array.isArray(s.links)&&s.links.length<=16,'native experiment scope');
}
function observe(p,s){
 limits(s);const r=p.multiphysicsReport(cp(s)),T=s.thermal.state.temperature;
 check(r?.version===1&&energyKeys.every(k=>finite(r.energy[k]))&&ledgerKeys.every(k=>finite(r.ledger[k]))&&finite(r.energy.residual)&&r.solidTemperatures.length===s.links.length,'native report');
 const interfaces=s.links.map((l,i)=>({node:l.node,cell:l.cell,solidPositionM:cp(s.structure.state.x[l.node]),solidTemperatureK:r.solidTemperatures[i],fluidCellTemperatureK:T[l.cell],gradientK:r.solidTemperatures[i]-T[l.cell],solidHeatCapacityJK:l.heatCapacity,conductanceWPerK:l.conductance,dragKgPerS:l.drag,solidVelocityMps:cp(s.structure.state.v[l.node]),fluidMeanVelocityMps:r.fluid.momentum.map(x=>x/r.mass.fluid),geometryDerivedInterface:null}));
 check(interfaces.every(x=>finite(x.gradientK)),'thermal gradient');
 return {timeS:r.time,mass:cp(r.mass),momentum:cp(r.momentum),energy:cp(r.energy),ledger:cp(r.ledger),interfaces,model:r.model};
}
export function describeConversionNetwork(provider,state){
 providerCheck(provider);return {version:1,contract:'CON-C35-network',observation:observe(provider,state),physicalWorldBinding:null,networkFunction:null};
}
function options(o){fields(o,[],['maxWindow','fluidMaxDt','thermalMaxDt','solidMaxDt']);for(const x of Object.values(o))number(x,1e-6,1,'native step option');}
function networkTrial(p,e){
 fields(e,['kind','baseline','stages','residualToleranceJ']);number(e.residualToleranceJ,1e-12,1,'residual tolerance');
 const baseline=cp(e.baseline),initial=observe(p,baseline),journal=[],samples=[initial];let s=baseline,refusal=null,totalTime=0;
 check(Array.isArray(e.stages)&&e.stages.length>=1&&e.stages.length<=16,'stage budget');
 for(const t of e.stages){fields(t,['durationS','options']);number(t.durationS,.001,1,'duration');options(t.options);totalTime+=t.durationS;}
 check(totalTime<=4,'duration budget');
 for(const [i,t] of e.stages.entries()){
  const before=samples.at(-1),saved=cp(s);let r;
  try{r=p.advanceMultiphysics(s,t.durationS,cp(t.options));}catch(err){if(!(err instanceof RangeError))throw err;check(eq(s,saved),'refusal changed input');refusal={stage:i,reason:String(err.message)};break;}
  check(eq(s,saved),'native input mutated');
  const after=observe(p,r.state),d=Object.fromEntries(ledgerKeys.map(k=>[k,after.ledger[k]-before.ledger[k]])),delta=Object.fromEntries(energyKeys.map(k=>[k,after.energy[k]-before.energy[k]]));
  check(close(after.timeS-before.timeS,t.durationS)&&eq(before.mass,after.mass)&&eq(s.links,r.state.links),'native continuity');
  const dissipation=sum([d.dragHeat,d.viscousHeat,d.dampingHeat]),external=sum([d.fluidExternalWork,d.solidExternalWork,d.thermalExternalHeat]);
  check([d.dragHeat,d.viscousHeat,d.dampingHeat,d.fractureLoss].every(x=>x>=-1e-12)&&close(d.fluidDragWork+d.solidDragWork,-d.dragHeat)&&close(delta.solidThermal,-d.solidToFluidHeat),'native exchange closure');
  const residualJ=sum(Object.values(delta))-external+d.fractureLoss;
  check(close(residualJ,after.energy.residual-before.energy.residual,1e-7),'native residual agreement');
  journal.push({stage:i,durationS:t.durationS,deltaEnergyJ:delta,deltaLedgerJ:d,recoveredDissipationJ:dissipation,externalWorkAndHeatJ:external,residualJ,withinDeclaredTolerance:Math.abs(residualJ)<=e.residualToleranceJ,nativeSolverWork:r.work});
  s=r.state;samples.push(after);
 }
 const final=samples.at(-1),d=Object.fromEntries(ledgerKeys.map(k=>[k,final.ledger[k]-initial.ledger[k]]));
 const residualJ=final.energy.residual-initial.energy.residual;
 return {version:1,contract:'CON-C35-multiphysics',initial,final,samples,journal,refusal,metrics:{dragHeatJ:d.dragHeat,viscousHeatJ:d.viscousHeat,dampingHeatJ:d.dampingHeat,recoveredDissipationJ:sum([d.dragHeat,d.viscousHeat,d.dampingHeat]),solidToFluidHeatJ:d.solidToFluidHeat,fractureLossJ:d.fractureLoss,externalWorkAndHeatJ:sum([d.fluidExternalWork,d.solidExternalWork,d.thermalExternalHeat]),residualJ,withinDeclaredTolerance:Math.abs(residualJ)<=e.residualToleranceJ&&journal.every(j=>j.withinDeclaredTolerance),usefulWorkJ:null},checkpoint:cp(s),status:refusal?'native-refused-partial-sandbox':'completed-native-experiment',liveAdmission:null};
}
function phaseTrial(p,e){
 fields(e,['kind','initial','heatStepsJ','residualToleranceJ']);number(e.residualToleranceJ,1e-12,1,'residual tolerance');
 const port=p.thermophasePort,initial=port.create(cp(e.initial));let s=initial,refusal=null;
 const samples=[cp(initial)],journal=[];
 check(Array.isArray(e.heatStepsJ)&&e.heatStepsJ.length>=1&&e.heatStepsJ.length<=32,'phase stage budget');e.heatStepsJ.forEach(x=>number(x,-1e12,1e12,'prescribed heat'));
 for(const [i,heatJ] of e.heatStepsJ.entries()){
  const saved=cp(s);let r;
  try{r=port.exchange(s,heatJ);}catch(err){if(!(err instanceof RangeError))throw err;check(eq(s,saved),'refusal changed phase state');refusal={stage:i,reason:String(err.message)};break;}
  const n=r.state,delta=n.enthalpyJ-s.enthalpyJ;
  check(eq(s,saved)&&n.massG===initial.massG&&eq(n.material,initial.material)&&n.fractions.length===3&&n.fractions.every(x=>finite(x)&&x>=0&&x<=1)&&close(sum(n.fractions),1)&&close(delta-heatJ,r.energyResidualJ),'native phase closure');
  journal.push({stage:i,prescribedHeatJ:heatJ,enthalpyDeltaJ:delta,residualJ:r.energyResidualJ,temperatureBeforeK:s.temperatureK,temperatureAfterK:n.temperatureK,phaseFractions:cp(n.fractions)});
  s=n;samples.push(cp(n));
 }
 const chargedJ=sum(journal.map(j=>Math.max(0,j.prescribedHeatJ))),dischargedJ=sum(journal.map(j=>Math.max(0,-j.prescribedHeatJ))),residualJ=s.enthalpyJ-initial.enthalpyJ-chargedJ+dischargedJ;
 return {version:1,contract:'CON-C35-phase-storage',initial,final:cp(s),samples,journal,refusal,metrics:{chargedJ,dischargedJ,netStoredJ:s.enthalpyJ-initial.enthalpyJ,residualJ,withinDeclaredTolerance:Math.abs(residualJ)<=e.residualToleranceJ&&journal.every(j=>Math.abs(j.residualJ)<=e.residualToleranceJ),stateRestored:!refusal&&close(s.enthalpyJ,initial.enthalpyJ)&&close(s.temperatureK,initial.temperatureK)&&s.fractions.every((x,i)=>close(x,initial.fractions[i])),thermodynamicReversibility:null,thermalPowerW:null},status:refusal?'native-refused-partial-sandbox':'completed-native-experiment',liveAdmission:null};
}
function elasticTrial(p,e){
 fields(e,['kind','initial','stages','residualToleranceJ']);number(e.residualToleranceJ,1e-12,1,'residual tolerance');
 const config=cp(e.initial),origin=p.thermoelasticCell(config,{}),initial={extensionM:origin.extension,temperatureK:origin.temperature,forceN:origin.force};
 const samples=[initial],journal=[];let s=config,refusal=null;
 check(Array.isArray(e.stages)&&e.stages.length>=1&&e.stages.length<=32,'elastic stage budget');
 for(const t of e.stages){fields(t,[],['extension','heat']);check(t.extension!==undefined||t.heat!==undefined,'prescribed operation');if(t.extension!==undefined)number(t.extension,-1e3,1e3,'extension');if(t.heat!==undefined)number(t.heat,-1e12,1e12,'heat');}
 for(const [i,t] of e.stages.entries()){
  const saved=cp(s);let r;
  try{r=p.thermoelasticCell(s,cp(t));}catch(err){if(!(err instanceof RangeError))throw err;check(eq(s,saved),'refusal changed cell');refusal={stage:i,reason:String(err.message)};break;}
  check(eq(s,saved)&&['extension','temperature','force','work','heat','entropyChange','internalEnergyChange'].every(k=>finite(r[k]))&&close(r.extension,t.extension??s.extension)&&close(r.heat,t.heat??0),'native constitutive response');
  const residualJ=r.internalEnergyChange-r.work-r.heat;
  journal.push({stage:i,prescribed:cp(t),native:cp(r),residualJ});
  s={...s,extension:r.extension,temperature:r.temperature};samples.push({extensionM:r.extension,temperatureK:r.temperature,forceN:r.force});
 }
 const final=samples.at(-1),workOnCellJ=sum(journal.map(j=>j.native.work)),heatIntoCellJ=sum(journal.map(j=>j.native.heat)),internalEnergyChangeJ=sum(journal.map(j=>j.native.internalEnergyChange)),residualJ=internalEnergyChangeJ-workOnCellJ-heatIntoCellJ;
 const closed=!refusal&&close(initial.extensionM,final.extensionM)&&close(initial.temperatureK,final.temperatureK);
 return {version:1,contract:'CON-C35-thermoelastic',initial,final,samples,journal,refusal,metrics:{workOnCellJ,netPrescribedWorkOutputJ:-workOnCellJ,heatIntoCellJ,internalEnergyChangeJ,residualJ,entropyChangeJK:sum(journal.map(j=>j.native.entropyChange)),stateRestored:closed,withinDeclaredTolerance:Math.abs(residualJ)<=e.residualToleranceJ&&journal.every(j=>Math.abs(j.residualJ)<=e.residualToleranceJ),usefulLoadWorkJ:null,efficiency:null},status:refusal?'native-refused-partial-sandbox':'completed-native-experiment',liveAdmission:null};
}
export function runConversionExperiment(provider,experiment){
 providerCheck(provider);const e=cp(experiment);check(eq(e,experiment),'detached input');
 if(e.kind==='multiphysics')return networkTrial(provider,e);
 if(e.kind==='phase-storage')return phaseTrial(provider,e);
 if(e.kind==='thermoelastic')return elasticTrial(provider,e);
 throw Error('MORPHOS CONVERSIO: unknown native domain');
}
// Same native snapshots and reservoir assignments; vary only explicit interface coefficients.
// Alternatives describe different constitutive assumptions, not geometry-derived improvements.
export function compareConversionNetworks(provider,base,alternatives,stages,residualToleranceJ){
 providerCheck(provider);fields(base,['fluid','thermal','structure','links'],['viscosity']);
 check(Array.isArray(base.links)&&base.links.length>=1&&base.links.length<=16&&uniq(base.links.map(l=>l.node)),'base interfaces');
 check(Array.isArray(alternatives)&&alternatives.length>=2&&alternatives.length<=4&&uniq(alternatives.map(a=>a.id)),'comparison budget');
 const rows=alternatives.map(a=>{
  fields(a,['id','coefficients']);id(a.id);check(Array.isArray(a.coefficients)&&a.coefficients.length===base.links.length&&uniq(a.coefficients.map(x=>x.node)),'coefficient scope');
  for(const x of a.coefficients){fields(x,['node','drag','conductance']);check(base.links.some(l=>l.node===x.node),'native node');number(x.drag,0,1e6,'drag');number(x.conductance,0,1e6,'conductance');}
  const links=base.links.map(l=>({...cp(l),...cp(a.coefficients.find(x=>x.node===l.node))})),state=provider.createMultiphysicsState({...cp(base),links});
  return {id:a.id,coefficients:cp(a.coefficients),result:runConversionExperiment(provider,{kind:'multiphysics',baseline:state,stages,residualToleranceJ})};
 });
 return {version:1,contract:'CON-C35-comparison',rows,selection:null,geometryCausality:null};
}
export function verifyConversionExperiment(provider,experiment,record){
 const r=runConversionExperiment(provider,experiment);check(eq(r,record),'conversion evidence mismatch');return r;
}
export function exportConversionEvidence(provider,experiment,record){
 const r=verifyConversionExperiment(provider,experiment,record);
 return {version:1,contract:'CON-C35-evidence',domain:experiment.kind,model:r.contract,status:r.status,initial:r.initial,final:r.final,metrics:r.metrics,journal:r.journal,refusal:r.refusal,personalEvidence:false,recipientReevaluationRequired:true,commonWorldBinding:null,liveAdmission:null};
}
