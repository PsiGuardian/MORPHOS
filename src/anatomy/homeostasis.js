// HOMEOSTASIS C07: longitudinal native observation, not an aging law or physical writer.
import {projectRegeneratio,observeRepair} from './regeneratio.js';
import {comparePerfusio} from './perfusio.js';
import {projectPhysicalTransition} from '../projection/physical-observation.js';
import {canonical} from '../core/validation.js';
const check=(x,m)=>{if(!x)throw Error('MORPHOS HOMEOSTASIS: '+m);};
const eq=(a,b)=>canonical(a)===canonical(b),copy=structuredClone;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const sorted=a=>[...a].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
function topology(p){return sorted(p.networks).map(n=>({id:n.id,constituent:n.constituent,nodes:sorted(n.nodes).map(x=>[x.id,x.rootId,x.bodyId]),edges:sorted(n.connections).map(x=>[x.id,x.from,x.to]),pump:n.pump??null}));}
function regionScope(p){return sorted(p.regions).map(r=>[r.id,r.bodyId,r.slotId,r.attachmentId,r.networkId]);}
function cycles(n){
 if(!n.pump)return null;
 const {contractSamples,relaxSamples,sampleS}=n.pump,s=n.ledger?.samples,period=contractSamples+relaxSamples;
 check(nat(s)&&nat(contractSamples)&&contractSamples>0&&nat(relaxSamples)&&relaxSamples>0&&nat(period)&&Number.isFinite(sampleS)&&sampleS>0,'cycle witness');
 return {samples:s,completedCycles:Math.floor(s/period),sampleInCycle:s%period,...(n.effectivePhaseIndex!==undefined?{effectiveSampleInCycle:n.effectivePhaseIndex,phaseDelaySamples:n.phaseDelaySamples}:{}),phase:n.phase,cyclePeriodS:period*sampleS};
}
export function projectHomeostasis(input){
 const p=projectRegeneratio(input);
 const regions=p.regions.map(r=>{
  const n=p.networks.find(x=>x.nativeNetworkId===r.networkId),node=n?.nodes.find(x=>x.rootId===r.id);
  const links=input.observation.links.filter(x=>x.a===r.bodyId||x.b===r.bodyId);
  return {id:r.id,bodyId:r.bodyId,attachmentId:r.attachmentId,liquidDeficitG:node?.deficitG??null,energyDeficitUJ:r.energy?.deficitUJ??null,unmetVitalUJ:r.energy?.unmetVitalUJ??null,deliveryStatus:r.energy?.deliveryStatus??null,damage:r.integrity?.damage??null,integrityPPM:r.integrity?.integrityPPM??null,repairBudgetG:r.integrity?.fundedRepairG??null,brokenLinkIds:links.filter(x=>x.broken).map(x=>x.id).sort(),jointIds:p.joints.filter(j=>j.a===r.bodyId||j.b===r.bodyId).map(j=>j.id).sort(),mechanicalCapacityRestored:null};
 });
 return {version:1,contract:'HOM-C07',worldId:p.worldId,organismId:p.organismId,actorId:p.actorId,physicalRevision:p.physicalRevision,physicalTimeS:p.physicalTimeS,anatomy:p,regions,cycles:p.networks.map(n=>({id:n.id,...(cycles(n)??{samples:null,completedCycles:null,sampleInCycle:null,phase:null,cyclePeriodS:null})})),chronologicalLifespanLimit:null,status:'read-only-observation'};
}
function counters(p){return new Map(p.anatomy.regions.map(r=>[r.id,r]));}
function delta(a,b){
 if(a===null||b===null)return null;
 check(nat(a)&&nat(b)&&b>=a,'counter regression');return b-a;
}
function cumulative(a,b){
 if(!a||!b){check(a===null&&b===null,'integrity coverage changed');return null;}
 const damageApplied=delta(a.damageApplied,b.damageApplied),repairApplied=delta(a.repairApplied,b.repairApplied);
 check(BigInt(b.damage)-BigInt(a.damage)===BigInt(damageApplied)-BigInt(repairApplied),'damage balance');
 return {damageApplied,repairApplied,repairMaterialG:delta(a.repairMaterialG,b.repairMaterialG),repairSpentUJ:delta(a.repairSpentUJ,b.repairSpentUJ),netDamage:b.damage-a.damage};
}
// A bounded, contiguous observation window. No lifetime inference from its duration.
export function summarizeHomeostasis(initialInput,results=[]){
 check(Array.isArray(results)&&results.length<=4096,'window budget');
 let input=initialInput,current=projectHomeostasis(input);
 const initial=current,peaks=new Map(current.regions.map(r=>[r.id,r.damage])),ids=new Set();
 let ownRepairs=0;
 for(const result of results){
  const t=projectPhysicalTransition(current.worldId,input.observation,result);
  check(t.status==='committed'&&!ids.has(t.receipt.id),'committed unique revision required');ids.add(t.receipt.id);
  const nextInput={...input,observation:result.observation,expectedRevision:result.observation.revision},next=projectHomeostasis(nextInput);
  const p=current.anatomy,q=next.anatomy;
  check(next.physicalTimeS>=current.physicalTimeS&&eq(regionScope(p),regionScope(q))&&eq(topology(p),topology(q)),'explicit topology migration required');
  const continuity=comparePerfusio({...p,contract:'PRF-C05'},{...q,contract:'PRF-C05'});
  check(!continuity.added.length&&!continuity.removed.length&&!continuity.geometry.added.length&&!continuity.geometry.removed.length,'explicit compartment migration required');
  const repair=t.receipt.kind==='repair-tissue'&&t.receipt.result?.actorId===current.actorId?observeRepair({beforeInput:input,result}):null;
  if(repair)ownRepairs++;
  const old=counters(current);
  for(const r of next.anatomy.regions){
   const b=old.get(r.id),d=cumulative(b.integrity,r.integrity);
   if(d){check(d.repairApplied===(repair?.regionId===r.id?repair.receipt.result.pointsRestored:0)&&d.repairMaterialG===(repair?.regionId===r.id?repair.receipt.result.repairMaterialG:0)&&d.repairSpentUJ===(repair?.regionId===r.id?repair.receipt.result.repairWorkUJ:0),'repair receipt required');peaks.set(r.id,Math.max(peaks.get(r.id),r.integrity.damage));}
  }
  for(const c of next.cycles){const b=current.cycles.find(x=>x.id===c.id);check(b&&(c.samples===null?b.samples===null:delta(b.samples,c.samples)<=1),'cycle sample continuity');}
  input=nextInput;current=next;
 }
 const old=counters(initial),fresh=counters(current);
 const regionalHistory=current.regions.map(r=>{
  const a=old.get(r.id),b=fresh.get(r.id),d=cumulative(a.integrity,b.integrity);
  return {id:r.id,initialDamage:a.integrity?.damage??null,currentDamage:b.integrity?.damage??null,peakObservedDamage:peaks.get(r.id),damageBalance:d,unmetVitalDeltaUJ:a.energy&&b.energy?delta(a.energy.unmetVitalUJ,b.energy.unmetVitalUJ):null,materialMassDeltaKg:b.nativeMassKg-a.nativeMassKg};
 });
 const cycleHistory=current.cycles.map(c=>{const b=initial.cycles.find(x=>x.id===c.id);return {id:c.id,samplesElapsed:delta(b.samples,c.samples),completedCycles:delta(b.completedCycles,c.completedCycles)};});
 return {version:1,contract:'HOM-C07-window',worldId:current.worldId,organismId:current.organismId,actorId:current.actorId,fromRevision:initial.physicalRevision,toRevision:current.physicalRevision,elapsedPhysicalS:current.physicalTimeS-initial.physicalTimeS,observations:results.length+1,observedOwnRepairs:ownRepairs,regionalHistory,cycleHistory,current,longevityConclusion:'not-inferred'};
}
export function checkpointHomeostasis(initialInput,results=[]){return {version:1,contract:'HOM-C07-checkpoint',window:summarizeHomeostasis(initialInput,results)};}
export function restoreHomeostasis(checkpoint,initialInput,results=[]){
 check(checkpoint?.version===1&&checkpoint.contract==='HOM-C07-checkpoint','checkpoint contract');
 const rebuilt=summarizeHomeostasis(initialInput,results);
 check(eq(checkpoint.window,rebuilt),'checkpoint mismatch');return rebuilt;
}
