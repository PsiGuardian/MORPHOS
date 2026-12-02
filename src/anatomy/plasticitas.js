// PLASTICITAS C10: perturbation and structural adaptation observation, never intervention authority.
import {initialContinuitas,advanceContinuitas,projectCapacityResponse} from './continuitas.js';
import {projectHomeostasis} from './homeostasis.js';
import {verifyAnchorContinuity} from './anchor-continuity.js';
import {canonical,id} from '../core/validation.js';
const check=(x,m)=>{if(!x)throw Error('MORPHOS PLASTICITAS: '+m);};
const eq=(a,b)=>canonical(a)===canonical(b),copy=structuredClone;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const ppm=x=>nat(x)&&x<=1000000;
export function projectPlasticitas(input){
 const p=projectHomeostasis(input),capacity=projectCapacityResponse(input),raw=input.observation.actors.find(a=>a.id===p.actorId).metabolism?.vascularNetworks??[];
 const networks=p.anatomy.networks.map(n=>{
  const v=raw.find(x=>x.networkId===n.nativeNetworkId),e=v.perturbation;
  if(!e)return {id:n.id,exposure:null,edges:null,phaseDelaySamples:null,effectivePhaseIndex:null};
  check(Array.isArray(e.regions)&&e.regions.length===n.nodes.length,'exposure coverage');
  const map=new Map(e.regions.map(r=>[r.bodyId,r]));check(map.size===e.regions.length,'exposure identity');
  const exposure=n.nodes.map(node=>{
   const r=map.get(node.bodyId);
   check(r&&ppm(r.exposurePPM)&&nat(r.phaseDelaySamples)&&r.phaseDelaySamples<=64&&Array.isArray(r.pulseIds)&&r.pulseIds.length<=128&&new Set(r.pulseIds).size===r.pulseIds.length&&(r.exposurePPM===0?r.phaseDelaySamples===0&&r.pulseIds.length===0:r.pulseIds.length>0),'regional exposure witness');r.pulseIds.forEach(id);
   return {id:node.id,bodyId:node.bodyId,exposurePPM:r.exposurePPM,phaseDelaySamples:r.phaseDelaySamples,pulseIds:copy(r.pulseIds)};
  });
  const a=v.aeternitas;
  const edges=v.edges.map(edge=>{
   const base=a?Math.min(...a.regions.filter(r=>r.bodyId===edge.a||r.bodyId===edge.b).map(r=>r.vascularPPM)):1000000;
   const exposurePPM=Math.max(map.get(edge.a).exposurePPM,map.get(edge.b).exposurePPM),factor=Math.floor(base*(1000000-exposurePPM)/1000000);
   check(ppm(base)&&edge.vascularFactorPPM===factor&&edge.effectiveConductanceGPerPaS===edge.conductanceGPerPaS*(factor/1000000)&&edge.effectiveMaxRateGps===edge.maxRateGps*(factor/1000000),'effective edge witness');
   return {edgeId:edge.id,exposurePPM,vascularFactorPPM:factor,effectiveConductanceGPerPaS:edge.effectiveConductanceGPerPaS,effectiveMaxRateGps:edge.effectiveMaxRateGps};
  });
  const delay=e.phaseDelaySamples;
  check(nat(delay)&&delay<=64,'phase delay');
  let effectivePhaseIndex=null;
  if(v.pump){const edge=v.edges.find(x=>x.id===v.pump.edgeId),count=v.pump.contractSamples+v.pump.relaxSamples,s=v.ledger.samples;
   check(edge&&nat(count)&&count>0&&nat(s)&&delay===map.get(edge.a).phaseDelaySamples,'pump source delay');
   effectivePhaseIndex=((s-delay)%count+count)%count;
   check(e.effectivePhaseIndex===effectivePhaseIndex&&v.phase===(effectivePhaseIndex<v.pump.contractSamples?'contraction':'relaxation'),'effective phase');
  }else check(delay===0,'unmodeled pump delay');
  return {id:n.id,exposure,edges,phaseDelaySamples:delay,effectivePhaseIndex};
 });
 return {version:1,contract:'PLA-C10-projection',worldId:p.worldId,organismId:p.organismId,actorId:p.actorId,physicalRevision:p.physicalRevision,physicalTimeS:p.physicalTimeS,networks,capacity,regions:p.anatomy.regions.map(r=>({id:r.id,bodyId:r.bodyId,attachmentId:r.attachmentId,nativeGeometry:copy(r.nativeGeometry),nativeMassKg:r.nativeMassKg,integrityPPM:r.integrity?.integrityPPM??null,tissueStressPa:null,tissueStrain:null})),status:'observed-not-adaptive-command'};
}
const exposures=p=>p.networks.flatMap(n=>n.exposure??[]);
export function initialPlasticitas(input){
 const current=projectPlasticitas(input);
 return {version:1,contract:'PLA-C10',continuity:initialContinuitas(input),current,peaks:exposures(current).map(r=>({id:r.id,peakExposurePPM:r.exposurePPM})),migrations:[],observedPulses:[]};
}
export function advancePlasticitas(checkpoint,input,result){
 check(checkpoint?.version===1&&checkpoint.contract==='PLA-C10'&&eq(checkpoint.current,projectPlasticitas(input)),'checkpoint head');
 const continuity=advanceContinuitas(checkpoint.continuity,input,result);
 const nextInput={...input,observation:result.observation,expectedRevision:result.observation.revision},current=projectPlasticitas(nextInput);
 const migrations=verifyAnchorContinuity(input.observation,result.observation,result.receipt,current.actorId);
 const r=result.receipt,observedPulses=copy(checkpoint.observedPulses);
 if(r.kind==='emit-psi-pulse'){
  const x=r.result;
  check(x?.contractVersion===1&&x.pulse?.id===r.id&&x.physicalTimeDeltaS===0&&x.mechanicalEnergyImportedJ===0&&x.pulse.issuedTimeS===current.physicalTimeS&&nat(x.pulse.workUJ)&&x.pulse.workUJ>0&&nat(x.externalRemainingUJ)&&nat(x.externalSpentUJ)&&x.externalSpentUJ>=x.pulse.workUJ,'pulse receipt');
  check(['bodies','slots','joints','links','grips','balances'].every(k=>eq(input.observation[k],result.observation[k])),'pulse changed matter or mechanics');
  check(!observedPulses.some(p=>p.transactionId===r.id)&&observedPulses.length<128,'pulse history');
  observedPulses.push({transactionId:r.id,revision:current.physicalRevision,receipt:copy(x)});
 }
 const prior=new Map(checkpoint.peaks.map(r=>[r.id,r.peakExposurePPM])),rows=exposures(current);
 check(prior.size===checkpoint.peaks.length&&prior.size===rows.length&&rows.every(r=>prior.has(r.id)&&ppm(prior.get(r.id))),'exposure history coverage');
 const peaks=rows.map(r=>({id:r.id,peakExposurePPM:Math.max(prior.get(r.id),r.exposurePPM)}));
 check(checkpoint.migrations.length+(migrations.length?1:0)<=1024,'migration history');
 return {version:1,contract:'PLA-C10',continuity,current,peaks,migrations:[...copy(checkpoint.migrations),...(migrations.length?[{transactionId:r.id,revision:current.physicalRevision,joints:migrations}]:[])],observedPulses};
}
export function replayPlasticitas(initialInput,results=[]){
 check(Array.isArray(results),'native history');let c=initialPlasticitas(initialInput),input=initialInput;
 for(const r of results){c=advancePlasticitas(c,input,r);input={...input,observation:r.observation,expectedRevision:r.observation.revision};}return c;
}
export function restorePlasticitas(checkpoint,initialInput,results=[]){
 const c=replayPlasticitas(initialInput,results);check(eq(c,checkpoint),'historical checkpoint mismatch');return c;
}
