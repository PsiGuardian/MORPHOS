// INFRASTRUCTURA C30 — declared service hypotheses, replayed native transfers.
// Mechanical connections are optional policy prerequisites, NOT physical conduits.
import {initialTerritorium,advanceTerritorium,trialTerritorialChange,describeTerritorium} from './territorium.js';
import {canonical,id,ref,fields,integer} from '../core/validation.js';
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b),order=(a,b)=>a<b?-1:a>b?1:0;
const check=(x,m)=>{if(!x)throw Error('MORPHOS INFRASTRUCTURA: '+m);};
const uniq=a=>new Set(a).size===a.length,nat=x=>Number.isSafeInteger(x)&&x>=0;
const add=(a,b)=>{check(nat(a)&&nat(b)&&nat(a+b),'counter limit');return a+b;};
const materialKey=r=>canonical([r.slotId,r.materialRef,r.phase]);
const stock=(r,m,phase)=>r.materialStocks.find(x=>eq(x.ref,m))?.[phase+'G']??0;
function configuration(c,territory){
 fields(c,['interfaces','demands']);const resourceIds=territory.configuration.resourceSlotIds;
 check(Array.isArray(c.interfaces)&&c.interfaces.length>=1&&c.interfaces.length<=32&&uniq(c.interfaces.map(x=>x.id)),'interface budget');
 const tuples=[];
 for(const e of c.interfaces){
  fields(e,['id','fromSlot','toSlot','materialRef','phase','requiredConnections']);[e.id,e.fromSlot,e.toSlot].forEach(id);ref(e.materialRef);
  check(resourceIds.includes(e.fromSlot)&&resourceIds.includes(e.toSlot)&&e.fromSlot!==e.toSlot&&['solid','liquid'].includes(e.phase),'resource interface');
  check(Array.isArray(e.requiredConnections)&&e.requiredConnections.length<=8&&uniq(e.requiredConnections.map(x=>x.id)),'connection prerequisites');
  for(const k of e.requiredConnections){fields(k,['id','a','b','kind']);[k.id,k.a,k.b,k.kind].forEach(id);check(k.a!==k.b&&[k.a,k.b].every(b=>territory.configuration.sites.some(s=>s.bodyIds.includes(b))),'structural endpoints');}
  tuples.push(canonical([e.fromSlot,e.toSlot,e.materialRef,e.phase,e.requiredConnections]));
 }
 check(uniq(tuples),'duplicate interface');
 check(Array.isArray(c.demands)&&c.demands.length>=1&&c.demands.length<=32&&uniq(c.demands.map(x=>x.id)),'demand budget');
 for(const d of c.demands){fields(d,['id','slotId','materialRef','phase','targetG']);id(d.id);id(d.slotId);ref(d.materialRef);check(resourceIds.includes(d.slotId)&&['solid','liquid'].includes(d.phase),'demand scope');integer(d.targetG,1,1e9,'stock target');}
 check(uniq(c.demands.map(materialKey)),'unique stock targets');
 const refs=territory.current.worldBalances.constituents.map(x=>x.ref);
 check([...c.interfaces,...c.demands].every(x=>refs.some(r=>eq(r,x.materialRef))),'native constituent reference');
 return cp(c);
}
function available(edge,connections){
 return edge.requiredConnections.filter(k=>!connections.some(e=>e.id===k.id&&e.kind===k.kind&&([e.a,e.b].sort(order).join('|')===[k.a,k.b].sort(order).join('|')))).map(k=>k.id);
}
function demands(c,current){
 return c.demands.map(d=>{
  const r=current.resources.find(r=>r.slotId===d.slotId);check(r,'observed demand slot');
  const currentG=stock(r,d.materialRef,d.phase);
  return {...cp(d),siteId:r.siteId,currentG,deficitG:Math.max(0,d.targetG-currentG),satisfiedG:Math.min(d.targetG,currentG),biologicalNeed:null};
 });
}
function inspect(c,t){
 const v=t.current,interfaces=c.interfaces.map(e=>{
  const a=v.resources.find(r=>r.slotId===e.fromSlot),b=v.resources.find(r=>r.slotId===e.toSlot);check(a&&b,'observed interfaces');
  const missing=available(e,v.connections);
  return {...cp(e),fromSite:a.siteId,toSite:b.siteId,fromPositionM:cp(a.positionM),toPositionM:cp(b.positionM),distanceM:Math.hypot(...a.positionM.map((x,i)=>x-b.positionM[i])),sourceStockG:stock(a,e.materialRef,e.phase),destinationNominalRemainingM3:b.nominalRemainingM3,missingConnections:missing,status:missing.length?'structural-prerequisite-absent':'candidate-available',physicalCapacityGPerS:null,actualConduit:null};
 });
 const ds=demands(c,v);
 // Directed reachability on declared active interfaces by constituent and phase.
 const groups=[];
 for(const e of interfaces){const k=canonical([e.materialRef,e.phase]);if(groups.some(g=>g.key===k))continue;
  const es=interfaces.filter(x=>canonical([x.materialRef,x.phase])===k&&x.status==='candidate-available');
  const vertices=[...new Set(interfaces.filter(x=>canonical([x.materialRef,x.phase])===k).flatMap(x=>[x.fromSlot,x.toSlot]))].sort(order);
  const reach=vertices.map(from=>{const seen=new Set([from]),q=[from];for(let i=0;i<q.length;i++)for(const r of es)if(r.fromSlot===q[i]&&!seen.has(r.toSlot)){seen.add(r.toSlot);q.push(r.toSlot);}return {from,to:[...seen].filter(x=>x!==from).sort(order)};});
  groups.push({key:k,materialRef:cp(e.materialRef),phase:e.phase,reachability:reach,physicalCapacity:null});
 }
 return {version:1,contract:'INF-C30-observation',worldId:t.worldId,revision:v.revision,interfaces,demands:ds,networks:groups,observedFlows:cp(t.cumulativeTransfers),totalDeficitG:ds.reduce((n,d)=>add(n,d.deficitG),0),physicalTimeS:v.physicalTimeS,serviceFunction:null};
}
export function initialInfrastructura(provider,worldId,baseline,territoryConfiguration,serviceConfiguration){
 const territory=initialTerritorium(provider,worldId,baseline,territoryConfiguration),configurationValue=configuration(serviceConfiguration,territory);
 return {version:1,contract:'INF-C30',configuration:configurationValue,territory,current:inspect(configurationValue,territory),history:[],attemptIds:[],status:'isolated-service-registry'};
}
function validateHead(provider,h){
 check(h?.version===1&&h.contract==='INF-C30'&&h.history.length<32,'service history budget');
 const t=h.territory,c=configuration(h.configuration,t);
 check(eq(describeTerritorium(provider,t.worldId,t.checkpoint,t.configuration),t.current)&&eq(inspect(c,t),h.current),'service head mismatch');return c;
}
function demandDelta(a,b){
 return b.demands.map(d=>{const p=a.demands.find(x=>x.id===d.id);return {id:d.id,initialG:p.currentG,finalG:d.currentG,deficitBeforeG:p.deficitG,deficitAfterG:d.deficitG,deficitReductionG:p.deficitG-d.deficitG};});
}
// Entire schedule is atomic in the detached TERRITORIUM trial. Native access,
// stock, energy and transport laws still decide whether transfers succeed.
export function trialDistribution(provider,h,schedule){
 const c=validateHead(provider,h);fields(schedule,['id','transfers']);id(schedule.id);check(schedule.id.length<=48&&!h.attemptIds.includes(schedule.id)&&Array.isArray(schedule.transfers)&&schedule.transfers.length>=1&&schedule.transfers.length<=8,'schedule budget');
 const t=h.territory,commands=[],blocked=[];
 for(const [i,s] of schedule.transfers.entries()){
  fields(s,['interfaceId','actorId','grams']);id(s.interfaceId);id(s.actorId);integer(s.grams,1,1e9,'transfer grams');
  const e=h.current.interfaces.find(x=>x.id===s.interfaceId);check(e&&t.configuration.actors.some(a=>a.actorId===s.actorId),'interface and actor');
  if(e.missingConnections.length)blocked.push({interfaceId:e.id,missingConnections:cp(e.missingConnections)});
  const constituent=t.current.worldBalances.constituents.findIndex(r=>eq(r.ref,e.materialRef));check(constituent>=0,'constituent');
  commands.push({id:'inf:'+schedule.id+':'+i,kind:'matter',expectedRevision:t.current.revision+i,operation:{kind:'transfer',actor:s.actorId,from:e.fromSlot,to:e.toSlot,constituent,phase:e.phase,grams:s.grams}});
 }
 const event={id:'inf:'+schedule.id,commands};
 if(blocked.length)return {version:1,contract:'INF-C30-trial',schedule:cp(schedule),status:'prerequisite-blocked',blocked,reason:null,workUJ:null,grossTransferredG:null,flows:[],demandDelta:null,liveAdmission:null};
 const trial=trialTerritorialChange(provider,t,event);
 if(trial.status!=='native-prepared')return {version:1,contract:'INF-C30-trial',schedule:cp(schedule),status:'native-refused',blocked:[],reason:trial.reason,workUJ:null,grossTransferredG:null,flows:[],demandDelta:null,liveAdmission:null};
 check(trial.transfers.length===schedule.transfers.length,'native flow count');
 const flows=trial.transfers.map((f,i)=>({...cp(f),interfaceId:schedule.transfers[i].interfaceId}));
 const observation=inspect(c,{...t,current:trial.current,cumulativeTransfers:[...t.cumulativeTransfers,...trial.transfers]});
 return {version:1,contract:'INF-C30-trial',schedule:cp(schedule),status:'native-prepared',blocked:[],reason:null,workUJ:trial.workUJ,grossTransferredG:flows.reduce((n,f)=>add(n,f.grams),0),flows,demandDelta:demandDelta(h.current,observation),totalDeficitReductionG:h.current.totalDeficitG-observation.totalDeficitG,event,checkpoint:trial.checkpoint,observation,liveAdmission:null};
}
export function compareDistributionSchedules(provider,h,schedules){
 check(Array.isArray(schedules)&&schedules.length>=2&&schedules.length<=4&&uniq(schedules.map(s=>s.id)),'comparison budget');
 const trials=schedules.map(s=>trialDistribution(provider,h,s));
 return {version:1,contract:'INF-C30-comparison',baseRevision:h.current.revision,trials,selection:null};
}
// Interruption means loss of a declared prerequisite, not proof of actual hydraulic failure.
export function advanceInfrastructura(provider,h,event){
 const c=validateHead(provider,h);fields(event,['id','kind','payload']);id(event.id);check(!h.attemptIds.includes(event.id),'duplicate attempt');
 let territory=h.territory,result;
 if(event.kind==='distribution'){
  result=trialDistribution(provider,h,event.payload);
  if(result.status==='native-prepared'){territory=advanceTerritorium(provider,territory,result.event);check(eq(territory.checkpoint,result.checkpoint),'native distribution replay');}
 }else if(event.kind==='structure'){
  check(event.payload.commands.every(cmd=>['funded-constrain','release-constraint','funded-attach-joint','detach-joint'].includes(cmd.kind)),'structural event only');
  territory=advanceTerritorium(provider,territory,event.payload);result=territory.history.at(-1).result;
 }else throw Error('MORPHOS INFRASTRUCTURA: unsupported event');
 const current=inspect(c,territory),prior=new Map(h.current.interfaces.map(e=>[e.id,e.status]));
 const delta={interrupted:current.interfaces.filter(e=>prior.get(e.id)==='candidate-available'&&e.status!=='candidate-available').map(e=>e.id),restored:current.interfaces.filter(e=>prior.get(e.id)!=='candidate-available'&&e.status==='candidate-available').map(e=>e.id),demands:demandDelta(h.current,current)};
 return {...cp(h),territory,current,history:[...cp(h.history),{event:cp(event),result,delta}],attemptIds:[...h.attemptIds,event.id]};
}
export function replayInfrastructura(provider,worldId,baseline,territoryConfig,serviceConfig,events){
 check(Array.isArray(events)&&events.length<=32,'event budget');let s=initialInfrastructura(provider,worldId,baseline,territoryConfig,serviceConfig);for(const e of events)s=advanceInfrastructura(provider,s,e);return s;
}
export function restoreInfrastructura(provider,record,worldId,baseline,territoryConfig,serviceConfig,events){
 const r=replayInfrastructura(provider,worldId,baseline,territoryConfig,serviceConfig,events);check(eq(r,record),'historical checkpoint mismatch');return r;
}
export function exportInfrastructureEvidence(provider,record,worldId,baseline,territoryConfig,serviceConfig,events){
 const r=restoreInfrastructura(provider,record,worldId,baseline,territoryConfig,serviceConfig,events);
 return {version:1,contract:'INF-C30-evidence',worldId,current:r.current,history:r.history.map(x=>({eventId:x.event.id,kind:x.event.kind,status:x.result.status,workUJ:x.result.workUJ??null,delta:x.delta,flows:x.result.flows??[],reason:x.result.reason??null})),personalEvidence:false,recipientReevaluationRequired:true,liveAdmission:null};
}
