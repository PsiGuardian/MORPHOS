// PERFUSIO C05: read-only regional native work accounting and anatomical continuity.
import {proposeAngiogenesis,compareAngiogenesis} from './angiogenesis.js';
import {canonical,ref} from '../core/validation.js';
const check=(x,m)=>{if(!x)throw Error('MORPHOS PERFUSIO: '+m);};
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const sum=xs=>xs.reduce((a,b)=>a+BigInt(b),0n);
const copy=structuredClone;
const eq=(a,b)=>canonical(a)===canonical(b);
const counterKeys=['remainingUJ','allocatedUJ','releasedUJ','receivedUJ','exportedUJ','pumpSpentUJ','vitalSpentUJ','vitalDueUJ','unmetVitalUJ','targetWorkUJ','vitalRateUJPerS','deficitUJ'];
const cumulative=['allocatedUJ','releasedUJ','receivedUJ','exportedUJ','pumpSpentUJ','vitalSpentUJ','vitalDueUJ','unmetVitalUJ','repairSpentUJ'];
function scope(x,n,v,time){check(x?.version===1&&x.networkId===n.nativeNetworkId&&x.actorId===v.actorId&&x.physicalTimeS===time,'native scope');}
function mapped(rows,n){check(Array.isArray(rows)&&rows.length===n.nodes.length,'region coverage');const m=new Map(rows.map(r=>[r.bodyId,r]));check(m.size===rows.length&&n.nodes.every(x=>m.has(x.bodyId)),'region identity');return m;}
export function projectPerfusio(input){
 const anatomy=proposeAngiogenesis(input),o=input.observation,time=o.physicalTimeS,a=o.actors.find(x=>x.id===anatomy.actorId),native=a.metabolism?.vascularNetworks??[];
 check(nat(a.workRemainingUJ),'actor work reserve');
 let allocated=0n,unallocated=null;
 const networks=anatomy.networks.map(n=>{
  const raw=native.find(x=>x.networkId===n.nativeNetworkId),p=raw.perfusion,r=raw.regeneration;
  if(p===undefined||p===null){check(r==null,'repair requires perfusion');return {...n,regionalResources:null,regionalRemainingUJ:null,pumpRegionId:null};}
  scope(p,n,anatomy,time);
  check(p.unit==='microjoule'&&nat(p.regionalRemainingUJ)&&p.actorRemainingUJ===a.workRemainingUJ&&nat(p.actorUnallocatedUJ)&&p.actorUnallocatedUJ<=p.actorRemainingUJ,'actor reserve witness');
  check(unallocated===null||unallocated===p.actorUnallocatedUJ,'inconsistent unallocated reserve');unallocated=p.actorUnallocatedUJ;
  const pump=raw.pump,ledger=raw.ledger;
  check(pump&&nat(pump.contractSamples)&&pump.contractSamples>0&&nat(pump.relaxSamples)&&pump.relaxSamples>0&&Number.isFinite(pump.sampleS)&&pump.sampleS>0&&nat(ledger?.samples)&&nat(ledger?.pumpWorkUJ),'pump witness');
  const count=pump.contractSamples+pump.relaxSamples,period=pump.sampleS*count,delay=raw.perturbation?.phaseDelaySamples??0;
  check(nat(count)&&nat(delay)&&delay<=64,'native phase delay');
  const phaseIndex=((ledger.samples-delay)%count+count)%count,phase=phaseIndex<pump.contractSamples?'contraction':'relaxation';
  if(raw.perturbation)check(raw.perturbation.effectivePhaseIndex===phaseIndex,'effective phase witness');
  check(raw.phase===phase&&Number.isFinite(period),'native phase');
  const edge=n.connections.find(e=>e.nativeEdgeId===pump.edgeId);check(edge,'pump edge');
  const pm=mapped(p.regions,n),rm=r==null?null:mapped(r.regions,n);
  if(rm)scope(r,n,anatomy,time);
  const regionalResources=n.nodes.map(node=>{
   const x=pm.get(node.bodyId),repair=rm?.get(node.bodyId);
   check(counterKeys.every(k=>nat(x[k]))&&x.targetWorkUJ>0&&(repair?nat(x.repairSpentUJ):x.repairSpentUJ===undefined)&&Number.isFinite(x.lastIncomingS)&&x.lastIncomingS>=0&&x.lastIncomingS<=time&&Number.isFinite(x.sinceIncomingS)&&x.sinceIncomingS===time-x.lastIncomingS,'regional values');
   check(sum([x.allocatedUJ,x.receivedUJ])===sum([x.remainingUJ,x.releasedUJ,x.exportedUJ,x.pumpSpentUJ,x.vitalSpentUJ,x.repairSpentUJ??0]),'regional conservation');
   check(sum([x.vitalSpentUJ,x.unmetVitalUJ])===BigInt(x.vitalDueUJ)&&x.vitalDueUJ===Math.floor(time*x.vitalRateUJPerS)&&x.deficitUJ===Math.max(0,x.targetWorkUJ-x.remainingUJ),'vital/deficit witness');
   const status=x.deficitUJ===0?'adequate':x.sinceIncomingS>=2*period?'delivery-deficit':'reserve-deficit';
   check(x.deliveryStatus===status,'delivery status');
   let integrity=null;
   if(repair){
    const y=repair;ref(y.repairConstituent);
    check(['damage','damageApplied','repairApplied','repairMaterialG','repairSpentUJ','integrityPPM','remainingWorkUJ','repairPointsPerG','repairUJPerG','maxUsefulRepairG','fundedRepairG'].every(k=>nat(y[k]))&&y.damage<=1000000&&y.integrityPPM===1000000-y.damage&&y.remainingWorkUJ===x.remainingUJ&&y.repairSpentUJ===x.repairSpentUJ&&y.repairPointsPerG>0&&y.repairUJPerG>0,'repair witness');
    check(BigInt(y.repairMaterialG)*BigInt(y.repairUJPerG)===BigInt(y.repairSpentUJ)&&BigInt(y.repairApplied)<=BigInt(y.repairMaterialG)*BigInt(y.repairPointsPerG)&&y.maxUsefulRepairG===Math.ceil(y.damage/y.repairPointsPerG)&&y.fundedRepairG===Math.min(y.maxUsefulRepairG,Math.floor(x.remainingUJ/y.repairUJPerG)),'repair budget');
    check(y.status===(y.damage===0?'intact':x.remainingUJ<y.repairUJPerG?'unfunded-damage':'repairable-by-model'),'repair status');
    integrity={...copy(y),model:r.model,mechanicalCapacityRestored:null};
   }
   return {id:node.id,rootId:node.rootId,bodyId:node.bodyId,liquidG:node.liquidG,liquidDeficitG:node.deficitG,pressurePa:node.pressurePa,energy:copy(x),integrity,pumpSource:node.id===edge.from};
  });
  const rows=p.regions;
  check(sum(rows.map(x=>x.remainingUJ))===BigInt(p.regionalRemainingUJ)&&sum(rows.map(x=>x.receivedUJ))===sum(rows.map(x=>x.exportedUJ))&&sum(rows.map(x=>x.pumpSpentUJ))===BigInt(ledger.pumpWorkUJ),'network conservation');
  allocated+=BigInt(p.regionalRemainingUJ);
  return {...n,regionalResources,regionalRemainingUJ:p.regionalRemainingUJ,pumpRegionId:edge.from,phase,...(raw.perturbation?{effectivePhaseIndex:phaseIndex,phaseDelaySamples:delay}:{}),cyclePeriodS:period,phaseMeaning:'network sample phase; not observed tissue strain',repairModel:r?.model??null};
 });
 check(allocated<=BigInt(a.workRemainingUJ)&&(unallocated===null||allocated+BigInt(unallocated)===BigInt(a.workRemainingUJ)),'aggregate actor allocation');
 return {...anatomy,contract:'PRF-C05',physicalTimeS:time,networks,actorRemainingUJ:a.workRemainingUJ,regionalRemainingUJ:unallocated===null?null:Number(allocated),actorUnallocatedUJ:unallocated,status:'read-only-projection'};
}
export function comparePerfusio(previous,next){
 check(previous?.contract==='PRF-C05'&&next?.contract==='PRF-C05'&&previous.worldId===next.worldId&&previous.organismId===next.organismId&&previous.actorId===next.actorId&&next.physicalRevision>previous.physicalRevision&&next.physicalTimeS>=previous.physicalTimeS,'scope/revision');
 const geometry=compareAngiogenesis({...previous,contract:'ANG-C04'},{...next,contract:'ANG-C04'});
 const oldRoots=new Map(previous.roots.map(r=>[r.id,r]));
 for(const r of next.roots){const old=oldRoots.get(r.id);if(old)check(old.slotId===r.slotId&&old.bodyId===r.bodyId&&old.attachmentId===r.attachmentId,'explicit anatomical migration required');}
 const old=new Map(previous.networks.flatMap(n=>n.regionalResources??[]).map(r=>[r.id,r])),fresh=new Map(next.networks.flatMap(n=>n.regionalResources??[]).map(r=>[r.id,r]));
 const retained=[],added=[],removed=[];
 for(const r of fresh.values()){
  const b=old.get(r.id);if(!b){added.push(r.id);continue;}
  check(b.rootId===r.rootId&&b.bodyId===r.bodyId,'explicit regional migration required');
  check(cumulative.every(k=>(r.energy[k]??0)>=(b.energy[k]??0)),'counter regression');
  retained.push({id:r.id,liquidDeltaG:r.liquidG-b.liquidG,workDeltaUJ:r.energy.remainingUJ-b.energy.remainingUJ,integrityDeltaPPM:b.integrity&&r.integrity?r.integrity.integrityPPM-b.integrity.integrityPPM:null});
 }
 for(const id of old.keys())if(!fresh.has(id))removed.push(id);
 return {version:1,fromRevision:previous.physicalRevision,toRevision:next.physicalRevision,geometry,retained,added,removed,status:'observed-difference-not-transfer-proof'};
}
// Persist a derived projection only; restore requires the matching native observation and explicit bindings.
export function checkpointPerfusio(input){return {version:1,contract:'PRF-C05-checkpoint',projection:projectPerfusio(input)};}
export function restorePerfusio(checkpoint,input){
 check(checkpoint?.version===1&&checkpoint.contract==='PRF-C05-checkpoint','checkpoint schema');
 const derived=projectPerfusio(input);check(eq(checkpoint.projection,derived),'checkpoint differs from native observation');return derived;
}
