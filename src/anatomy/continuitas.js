// CONTINUITAS C09: persistent anatomy and native vascular edge incarnation history.
import {initialRenovatio,advanceRenovatio} from './renovatio.js';
import {projectHomeostasis} from './homeostasis.js';
import {projectPhysicalTransition} from '../projection/physical-observation.js';
import {canonical,id} from '../core/validation.js';
const check=(x,m)=>{if(!x)throw Error('MORPHOS CONTINUITAS: '+m);};
const eq=(a,b)=>canonical(a)===canonical(b),copy=structuredClone;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const ppm=x=>nat(x)&&x<=1000000;
const sorted=a=>[...a].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
const key=(...x)=>JSON.stringify(x);
const actor=(o,id)=>o.actors.find(x=>x.id===id);
const rawNetworks=(o,id)=>actor(o,id).metabolism?.vascularNetworks??[];
const declarations=n=>n.edges.map(e=>({id:e.id,a:e.a,b:e.b,conductanceGPerPaS:e.conductanceGPerPaS,maxRateGps:e.maxRateGps}));
function stripped(n){const {edges,topologyRevision,ledger,...rest}=n;const {fractions,...counters}=ledger;return {...rest,ledger:counters};}
function endpoints(p){return sorted(p.anatomy.networks).flatMap(n=>sorted(n.connections).map(e=>({id:e.id,networkId:n.nativeNetworkId,edgeId:e.nativeEdgeId,from:e.from,to:e.to})));}
function regionRegistry(p){return sorted(p.anatomy.regions).map(r=>({id:r.id,bodyId:r.bodyId,slotId:r.slotId,attachmentId:r.attachmentId,bornRevision:p.physicalRevision}));}
export function projectCapacityResponse(input){
 const p=projectHomeostasis(input),raw=rawNetworks(input.observation,p.actorId);
 const networks=p.anatomy.networks.map(n=>{
  const v=raw.find(x=>x.networkId===n.nativeNetworkId),a=v.aeternitas;
  if(!a)return {id:n.id,regions:null,edges:null,status:'not-modeled'};
  check(a.version===1&&a.actorId===p.actorId&&a.networkId===n.nativeNetworkId&&a.physicalTimeS===p.physicalTimeS&&Array.isArray(a.regions)&&a.regions.length===n.nodes.length,'capacity scope');
  const map=new Map(a.regions.map(r=>[r.bodyId,r]));check(map.size===a.regions.length,'capacity region uniqueness');
  const regions=n.nodes.map(node=>{
   const r=map.get(node.bodyId),s=n.regionalResources?.find(x=>x.bodyId===node.bodyId);
   check(r&&s?.integrity&&ppm(r.integrityPPM)&&ppm(r.motorPPM)&&ppm(r.vascularPPM)&&r.motorPPM>=r.integrityPPM&&r.vascularPPM>=r.integrityPPM&&r.damage===s.integrity.damage&&r.integrityPPM===s.integrity.integrityPPM&&r.remainingWorkUJ===s.energy.remainingUJ&&r.reserveDeficitUJ===s.energy.deficitUJ&&r.liquidDeficitG===node.deficitG,'capacity regional witness');
   check(['integrity-limited','resource-limited','snapshot-adequate'].includes(r.status)&&(r.status==='snapshot-adequate'?r.reserveDeficitUJ===0&&r.liquidDeficitG===0:r.status==='resource-limited'?r.reserveDeficitUJ>0||r.liquidDeficitG>0:true),'capacity status');
   return {id:node.id,bodyId:node.bodyId,motorPPM:r.motorPPM,vascularPPM:r.vascularPPM,integrityPPM:r.integrityPPM,status:r.status};
  });
  const edges=v.edges.map(e=>{
   const base=Math.min(map.get(e.a).vascularPPM,map.get(e.b).vascularPPM),ex=v.perturbation?.regions;
   let exposure=0;if(ex){const x=ex.find(r=>r.bodyId===e.a),y=ex.find(r=>r.bodyId===e.b);check(ppm(x?.exposurePPM)&&ppm(y?.exposurePPM),'exposure witness');exposure=Math.max(x.exposurePPM,y.exposurePPM);}
   const factor=Math.floor(base*(1000000-exposure)/1000000);
   check(e.vascularFactorPPM===factor&&e.effectiveConductanceGPerPaS===e.conductanceGPerPaS*(factor/1000000)&&e.effectiveMaxRateGps===e.maxRateGps*(factor/1000000),'capacity edge witness');
   return {edgeId:e.id,vascularFactorPPM:factor,effectiveConductanceGPerPaS:e.effectiveConductanceGPerPaS,effectiveMaxRateGps:e.effectiveMaxRateGps};
  });
  check(a.status===(regions.every(r=>r.status==='snapshot-adequate')?'snapshot-adequate':'at-risk'),'capacity network status');
  return {id:n.id,regions,edges,status:a.status};
 });
 return {version:1,contract:'CNT-C09-capacity',worldId:p.worldId,organismId:p.organismId,actorId:p.actorId,physicalRevision:p.physicalRevision,networks,passiveStrengthRestored:null,lifetimeGuarantee:null};
}
export function initialContinuitas(input){
 const renovation=initialRenovatio(input),p=renovation.current;
 return {version:1,contract:'CNT-C09',renovation,regions:regionRegistry(p),edges:endpoints(p).map(e=>({...e,incarnationId:key(e.id,p.physicalRevision),bornRevision:p.physicalRevision,retiredRevision:null,predecessor:null})),rewirings:[],capacity:projectCapacityResponse(input)};
}
function verifyRewire(before,after,receipt,actorId){
 const r=receipt.result;
 check(r?.contractVersion===1&&r.actorId===actorId&&r.physicalTimeDeltaS===0&&r.mechanicalEnergyChangeJ===0&&before.physicalTimeS===after.physicalTimeS,'rewire scope');
 check(['bodies','slots','links','assemblies','joints','grips','balances'].every(k=>eq(before[k],after[k])),'rewire changed physical matter or constraints');
 const a=rawNetworks(before,actorId),b=rawNetworks(after,actorId),x=a.find(n=>n.networkId===r.networkId),y=b.find(n=>n.networkId===r.networkId);
 const quiet=n=>!n.perturbation||(n.perturbation.phaseDelaySamples===0&&n.perturbation.regions.every(r=>r.exposurePPM===0));
 check(x&&y&&quiet(x)&&quiet(y)&&a.length===b.length,'supported unperturbed network');
 const old=x.topologyRevision??0;
 check(nat(old)&&nat(y.topologyRevision)&&y.topologyRevision===old+1&&r.topologyRevision===y.topologyRevision,'topology revision');
 check(eq(declarations(x),r.edgesBefore)&&eq(declarations(y),r.edgesAfter)&&r.edgesBefore.length===r.edgesAfter.length,'edge receipt');
 check(r.edgesBefore.every((e,i)=>e.id===r.edgesAfter[i].id&&e.conductanceGPerPaS===r.edgesAfter[i].conductanceGPerPaS&&e.maxRateGps===r.edgesAfter[i].maxRateGps)&&r.edgesBefore.some((e,i)=>e.a!==r.edgesAfter[i].a||e.b!==r.edgesAfter[i].b),'edge law continuity');
 check(eq(stripped(x),stripped(y))&&x.elapsedS===0&&r.retainedTransportG===x.ledger.transportedG&&r.retainedPumpWorkUJ===(x.ledger.pumpWorkUJ??0)&&eq(r.discardedFractionalDemand,x.ledger.fractions)&&eq(y.ledger.fractions,y.edges.map(e=>({edgeId:e.id,from:null,carryG:0}))),'network ledger continuity');
 const normalize=o=>o.actors.map(z=>z.id===actorId?{...z,metabolism:{...z.metabolism,vascularNetworks:z.metabolism.vascularNetworks.map(n=>n.networkId===r.networkId?null:n)}}:z);
 check(eq(normalize(before),normalize(after)),'unrelated actor mutation');
 return r;
}
export function advanceContinuitas(checkpoint,beforeInput,result){
 check(checkpoint?.version===1&&checkpoint.contract==='CNT-C09'&&Array.isArray(checkpoint.edges)&&Array.isArray(checkpoint.rewirings),'checkpoint schema');
 const before=projectHomeostasis(beforeInput);
 check(eq(before,checkpoint.renovation.current)&&eq(projectCapacityResponse(beforeInput),checkpoint.capacity),'checkpoint native head');
 const t=projectPhysicalTransition(before.worldId,beforeInput.observation,result);check(t.status==='committed','committed revision required');id(t.receipt.id);
 const nextInput={...beforeInput,observation:result.observation,expectedRevision:result.observation.revision},after=projectHomeostasis(nextInput);
 check(eq(checkpoint.regions.map(({bornRevision,...r})=>r),regionRegistry(after).map(({bornRevision,...r})=>r)),'explicit native compartment migration required');
 let renovation,edges=copy(checkpoint.edges),rewirings=copy(checkpoint.rewirings);
 const active=edges.filter(e=>e.retiredRevision===null),old=endpoints(before),fresh=endpoints(after);
 check(active.length===old.length&&new Set(edges.map(e=>e.incarnationId)).size===edges.length&&old.every(e=>active.some(x=>x.id===e.id&&x.from===e.from&&x.to===e.to&&x.networkId===e.networkId&&x.edgeId===e.edgeId)),'edge registry head');
 if(t.receipt.kind==='reconfigure-vascular-network'&&t.receipt.result?.actorId===before.actorId){
  const r=verifyRewire(beforeInput.observation,result.observation,t.receipt,before.actorId);
  check(!before.anatomy.conduits.length&&!after.anatomy.conduits.length,'funded conduit reconfiguration requires geometry contract');
  const changes=[];
  for(const e of fresh){const previous=active.find(x=>x.id===e.id);check(previous,'new edge requires native identity contract');
   if(previous.from!==e.from||previous.to!==e.to){
    check(e.networkId===r.networkId,'unrelated edge change');
    const stored=edges.find(x=>x.incarnationId===previous.incarnationId);stored.retiredRevision=after.physicalRevision;
    const incarnationId=key(e.id,after.physicalRevision);check(!edges.some(x=>x.incarnationId===incarnationId),'incarnation reuse');
    edges.push({...e,incarnationId,bornRevision:after.physicalRevision,retiredRevision:null,predecessor:previous.incarnationId});changes.push({previous:previous.incarnationId,next:incarnationId});
   }
  }
  check(fresh.length===old.length&&changes.length>0&&rewirings.length<1024,'rewire history');
  rewirings.push({transactionId:t.receipt.id,physicalRevision:after.physicalRevision,networkId:r.networkId,topologyRevision:r.topologyRevision,changes});
  // A logical rewire changes no material/energy/time. Preserve all prior REN counters.
  check(nat(checkpoint.renovation.transitions+1),'transition capacity');
  renovation={...copy(checkpoint.renovation),transitions:checkpoint.renovation.transitions+1,current:after};
 }else{
  check(eq(old,fresh),'unattested reconfiguration');
  renovation=advanceRenovatio(checkpoint.renovation,beforeInput,result);
 }
 return {...copy(checkpoint),renovation,edges,rewirings,capacity:projectCapacityResponse(nextInput)};
}
export function replayContinuitas(initialInput,results=[]){
 check(Array.isArray(results),'native history');let c=initialContinuitas(initialInput),input=initialInput;
 for(const r of results){c=advanceContinuitas(c,input,r);input={...input,observation:r.observation,expectedRevision:r.observation.revision};}return c;
}
export function restoreContinuitas(checkpoint,initialInput,results=[]){
 const c=replayContinuitas(initialInput,results);check(eq(c,checkpoint),'historical checkpoint mismatch');return c;
}
