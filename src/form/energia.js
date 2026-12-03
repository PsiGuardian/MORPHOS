// ENERGIA C34 — finite native energy lots, actor reserve and funded actuation.
// A declared lot law is not chemistry; independent ledgers are not unified energy.
import {projectPhysicalWorld,projectPhysicalTransition} from '../projection/physical-observation.js';
import {canonical,id,fields,integer,number,vec} from '../core/validation.js';
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b);
const check=(x,m)=>{if(!x)throw Error('MORPHOS ENERGIA: '+m);};
const nat=x=>Number.isSafeInteger(x)&&x>=0,uniq=a=>new Set(a).size===a.length;
const sum=a=>a.reduce((n,x)=>{check(nat(x)&&nat(n+x),'integer ledger');return n+x;},0);
const close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(a),Math.abs(b));
const idx=(a,k='id')=>new Map(a.map(r=>[r[k],r]));
const stocks=s=>new Map(s.materialStocks.flatMap(m=>['solid','liquid','vapour'].map(ph=>[canonical([m.ref,ph]),m[ph+'G']])));
function ports(provider){const p=provider?.cinematicaPhysicalWorldPort,o=provider?.physicalObservationPortV5;check(p?.version===5&&o?.version===5,'native v5 required');return {p,o};}
function restore(provider,baseline){const {p}=ports(provider),s=p.restore(cp(baseline));check(eq(p.checkpoint(s),baseline),'baseline witness');p.audit(s);return s;}
function scope(c){fields(c,['actorIds','sourceBodyIds']);for(const [a,limit] of [[c.actorIds,8],[c.sourceBodyIds,16]]){check(Array.isArray(a)&&a.length>=1&&a.length<=limit&&uniq(a),'scope budget');a.forEach(id);}return cp(c);}
function observe(worldId,v,c){
 const projection=projectPhysicalWorld(worldId,v),b=v.balances;
 check(Array.isArray(b.fuelLots)&&b.fuelLots.length>=1,'native finite lot ledger required');
 const slots=idx(v.slots),bodies=idx(v.bodies),owners=new Set(v.actors.flatMap(a=>[a.mechanicalBodyId,...a.segmentBodyIds]));
 const lots=b.fuelLots.map(r=>{
  const body=bodies.get(r.sourceBodyId),slot=body&&slots.get(body.materialSlotId),materialRef=b.constituents[r.constituent]?.ref;
  check(body&&!body.fixed&&slot&&!owners.has(body.id)&&materialRef&&['solid','liquid'].includes(r.phase)&&eq(body.positionM,slot.positionM),'native source binding');
  check([r.initialG,r.consumedG,r.initialPotentialUJ,r.potentialUJPerG,r.recoverableUJPerG,r.releasedWorkUJ,r.unrecoveredUJ].every(nat)&&r.consumedG<=r.initialG&&r.recoverableUJPerG<=r.potentialUJPerG&&r.initialPotentialUJ===r.initialG*r.potentialUJPerG&&r.releasedWorkUJ===r.consumedG*r.recoverableUJPerG&&r.unrecoveredUJ===r.consumedG*(r.potentialUJPerG-r.recoverableUJPerG),'native finite lot closure');
  const remainingG=r.initialG-r.consumedG,remainingPotentialUJ=remainingG*r.potentialUJPerG;
  check(nat(remainingPotentialUJ)&&remainingPotentialUJ+r.releasedWorkUJ+r.unrecoveredUJ===r.initialPotentialUJ&&(stocks(slot).get(canonical([materialRef,r.phase]))??0)===remainingG,'native source stock closure');
  return {...cp(r),materialRef:cp(materialRef),remainingG,remainingPotentialUJ,positionM:cp(body.positionM),selected:c.sourceBodyIds.includes(r.sourceBodyId)};
 });
 check(c.sourceBodyIds.every(k=>lots.some(r=>r.sourceBodyId===k)),'source scope');
 const actors=c.actorIds.map(k=>{const a=v.actors.find(x=>x.id===k);check(a&&a.mechanicalBodyId!==null,'bound recipient');return {actorId:k,bodyIds:[a.mechanicalBodyId,...a.segmentBodyIds],positionM:cp(a.positionM),workRemainingUJ:a.workRemainingUJ,metabolism:cp(a.metabolism??null)};});
 return {version:1,contract:'ENE-C34-observation',worldId,revision:v.revision,physicalTimeS:v.physicalTimeS,lots,actors,worldLedger:{remainingPotentialUJ:sum(lots.map(x=>x.remainingPotentialUJ)),releasedWorkUJ:sum(lots.map(x=>x.releasedWorkUJ)),unrecoveredUJ:sum(lots.map(x=>x.unrecoveredUJ)),workRemainingUJ:b.workRemainingUJ,workSpentUJ:b.workSpentUJ,heatUJ:b.heatUJ,latentUJ:b.latentUJ},interfaces:lots.filter(l=>l.selected).flatMap(l=>actors.map(a=>({sourceBodyId:l.sourceBodyId,actorId:a.actorId,materialRef:l.materialRef,phase:l.phase,distanceM:Math.hypot(...l.positionM.map((x,i)=>x-a.positionM[i])),admissibleIntake:null}))),sourceModel:'native declared finite lot potential',environmentalCapture:null,chemicalReaction:null,unifiedEnergyResidualJ:null};
}
export function describeEnergyConfiguration(provider,worldId,baseline,configuration){
 id(worldId);const c=scope(configuration),{o}=ports(provider),s=restore(provider,baseline);
 return observe(worldId,o.world(s,{includeContacts:false}),c);
}
function planSpec(plan,c){
 fields(plan,['id','stages','goal']);id(plan.id);check(plan.id.length<=48,'plan id');
 fields(plan.goal,['actorId','minFinalReserveUJ','minActuationWorkUJ']);check(c.actorIds.includes(plan.goal.actorId)&&nat(plan.goal.minFinalReserveUJ)&&nat(plan.goal.minActuationWorkUJ),'declared goal');
 check(Array.isArray(plan.stages)&&plan.stages.length>=1&&plan.stages.length<=32,'stage budget');let duration=0;
 for(const t of plan.stages){
  if(t.kind==='intake'){
   fields(t,['kind','actor','from','to','constituent','phase','grams','sourceShape','targetShape']);check(c.actorIds.includes(t.actor)&&c.sourceBodyIds.includes(t.from)&&t.from!==t.to&&['solid','liquid'].includes(t.phase),'intake scope');id(t.to);integer(t.constituent,0,511,'constituent');integer(t.grams,1,1e9,'grams');
   for(const shape of [t.sourceShape,t.targetShape]){if(shape?.kind==='box'){fields(shape,['kind','halfM']);vec(shape.halfM,3,1e-6,100,'half extents');}else {fields(shape,['kind','radiusM']);check(shape.kind==='sphere','primitive shape');number(shape.radiusM,1e-6,100,'radius');}}
  }else if(t.kind==='advance'){
   fields(t,['kind','durationS','substeps','iterations','skinM','wrenches','contractions']);number(t.durationS,.001,.1,'duration');duration+=t.durationS;integer(t.substeps,1,16,'substeps');integer(t.iterations,1,64,'iterations');number(t.skinM,1e-6,.01,'skin');
   check(Array.isArray(t.wrenches)&&t.wrenches.length<=c.actorIds.length&&uniq(t.wrenches.map(x=>x.actor)),'wrenches');
   for(const w of t.wrenches){fields(w,['actor','forceN','torqueNm']);check(c.actorIds.includes(w.actor),'wrench actor');vec(w.forceN,3,-1e6,1e6,'force');vec(w.torqueNm,3,-1e6,1e6,'torque');}
   check(Array.isArray(t.contractions)&&t.contractions.length<=8&&uniq(t.contractions.map(x=>x.jointId)),'contractions');
   for(const x of t.contractions){fields(x,['actor','jointId','positive','negative','activationCostW']);check(c.actorIds.includes(x.actor),'motor actor');id(x.jointId);number(x.positive,0,1,'positive');number(x.negative,0,1,'negative');number(x.activationCostW,0,1e6,'activation');}
  }else throw Error('MORPHOS ENERGIA: unsupported stage');
 }
 check(duration<=1,'physical duration budget');return cp(plan);
}
function verifyStocks(v,n,op,ref){
 const before=idx(v.slots),after=idx(n.slots),key=canonical([ref,op.phase]);
 check(before.size===after.size,'slot continuity');
 for(const [k,s] of before){check(after.has(k),'slot identity');const a=stocks(s),b=stocks(after.get(k));for(const q of new Set([...a.keys(),...b.keys(),key]))check((b.get(q)??0)-(a.get(q)??0)===(q===key?(k===op.from?-op.grams:k===op.to?op.grams:0):0),'exact phase stock delta');}
}
export function trialEnergyConversion(provider,worldId,baseline,configuration,plan){
 id(worldId);const c=scope(configuration),protocol=planSpec(plan,c),{p,o}=ports(provider),source=restore(provider,baseline);let s=source,v=o.world(s,{includeContacts:false});
 const initial=observe(worldId,v,c),samples=[initial],journal=[];let refusal=null;
 for(const [i,t] of protocol.stages.entries()){
  const before=samples.at(-1),tag='ene:'+protocol.id+':'+i,priorActors=idx(v.actors);
  let command;
  if(t.kind==='intake'){
   const lot=before.lots.find(x=>x.sourceBodyId===t.from);check(lot&&lot.constituent===t.constituent&&lot.phase===t.phase&&before.actors.find(a=>a.actorId===t.actor).bodyIds.includes(t.to),'declared source and recipient');
   const {kind,...rest}=t;command={id:tag,expectedRevision:v.revision,kind:'transfer-body-material',purpose:'intake',...cp(rest)};
  }else{command={id:tag,expectedRevision:v.revision,...cp(t)};}
  const saved=p.checkpoint(s);let r;
  try{r=o.stepWorld(s,command,{includeContacts:false});}catch(e){if(!(e instanceof RangeError))throw e;check(eq(p.checkpoint(s),saved),'refused stage changed source');refusal={stage:i,kind:'native-refused',reason:String(e.message)};break;}
  const tr=projectPhysicalTransition(worldId,v,r),n=r.observation,q=tr.receipt.result,after=observe(worldId,n,c);
  check(tr.status==='committed'&&tr.receipt.id===tag&&tr.receipt.kind===command.kind&&eq(v.balances.constituents,n.balances.constituents),'native continuity');
  const a=before.worldLedger,b=after.worldLedger,credits=new Map(v.actors.map(x=>[x.id,0])),costs=new Map(v.actors.map(x=>[x.id,0]));
  let potentialDebitedUJ=0,workCreditedUJ=0,unrecoveredUJ=0,handlingWorkUJ=0,actuationWorkUJ=0,vitalWorkUJ=0,unmetVitalUJ=0,actuationByActor=[],nativeMechanicalReport=null;
  if(t.kind==='intake'){
   const old=before.lots.find(l=>l.sourceBodyId===t.from),next=after.lots.find(l=>l.sourceBodyId===t.from),e=q.energyConversion;
   check(e&&e.sourceBodyId===t.from&&e.consumedG===t.grams&&nat(q.workUJ)&&q.chemicalConversionUJ===0,'native conversion receipt');
   ({potentialDebitedUJ,workCreditedUJ,unrecoveredUJ}=e);handlingWorkUJ=q.workUJ;
   check([potentialDebitedUJ,workCreditedUJ,unrecoveredUJ].every(nat)&&potentialDebitedUJ===workCreditedUJ+unrecoveredUJ&&old.remainingPotentialUJ-next.remainingPotentialUJ===potentialDebitedUJ&&next.releasedWorkUJ-old.releasedWorkUJ===workCreditedUJ&&next.unrecoveredUJ-old.unrecoveredUJ===unrecoveredUJ&&next.consumedG-old.consumedG===t.grams&&e.remainingPotentialUJ===next.remainingPotentialUJ,'conversion closure');
   check(eq(before.lots.filter(l=>l.sourceBodyId!==t.from),after.lots.filter(l=>l.sourceBodyId!==t.from))&&after.physicalTimeS===before.physicalTimeS,'other lots unchanged');
   verifyStocks(v,n,t,old.materialRef);credits.set(t.actor,workCreditedUJ);costs.set(t.actor,handlingWorkUJ);
  }else{
   check(close(after.physicalTimeS-before.physicalTimeS,t.durationS)&&eq(v.balances.fuelLots,n.balances.fuelLots),'advance lot continuity');
   const receipts=q.actuationReceipts,met=q.metabolism??[];
   check(Array.isArray(receipts)&&Array.isArray(met)&&uniq(met.map(x=>x.actorId)),'native expenditure receipts');
   const owner=new Map(v.actors.map(a=>[a.mechanicalBodyId,a.id]));
   for(const x of receipts){const actor=owner.get(x.body);check(actor&&c.actorIds.includes(actor)&&nat(x.workUJ),'actuation ownership');costs.set(actor,sum([costs.get(actor),x.workUJ]));}
   actuationWorkUJ=sum(receipts.map(x=>x.workUJ));actuationByActor=c.actorIds.map(actorId=>({actorId,workUJ:costs.get(actorId)}));
   for(const x of met){check(priorActors.has(x.actorId)&&[x.vitalWorkUJ,x.unmetVitalUJ,x.requestedVitalUJ,x.actuationWorkUJ].every(nat)&&x.requestedVitalUJ===x.vitalWorkUJ+x.unmetVitalUJ&&x.actuationWorkUJ===costs.get(x.actorId),'vital receipt closure');costs.set(x.actorId,sum([costs.get(x.actorId),x.vitalWorkUJ]));}
   vitalWorkUJ=sum(met.map(x=>x.vitalWorkUJ));unmetVitalUJ=sum(met.map(x=>x.unmetVitalUJ));
   const keys=['energyChangeJ','fractureLossJ','splitResidualJ','projectionChangeJ','impulseChangeJ','freeDriftJ','externalChangeJ'];
   check(keys.every(k=>Number.isFinite(q[k])),'native mechanical report');nativeMechanicalReport=Object.fromEntries(keys.map(k=>[k,q[k]]));
  }
  const spentUJ=sum([...costs.values()]);
  check(n.actors.length===v.actors.length&&n.actors.every(x=>priorActors.has(x.id)&&x.workRemainingUJ===priorActors.get(x.id).workRemainingUJ+credits.get(x.id)-costs.get(x.id)),'actor reserve closure');
  check(a.remainingPotentialUJ-b.remainingPotentialUJ===potentialDebitedUJ&&b.releasedWorkUJ-a.releasedWorkUJ===workCreditedUJ&&b.unrecoveredUJ-a.unrecoveredUJ===unrecoveredUJ&&b.workRemainingUJ===a.workRemainingUJ+workCreditedUJ-spentUJ&&b.workSpentUJ-a.workSpentUJ===spentUJ&&b.heatUJ===a.heatUJ&&b.latentUJ===a.latentUJ,'separate world ledgers');
  journal.push({stage:i,command,receipt:cp(tr.receipt),potentialDebitedUJ,workCreditedUJ,unrecoveredUJ,handlingWorkUJ,actuationWorkUJ,vitalWorkUJ,unmetVitalUJ,spentUJ,actuationByActor,nativeMechanicalReport});
  samples.push(after);s=r.state;v=n;
 }
 const final=samples.at(-1),totals=Object.fromEntries(['potentialDebitedUJ','workCreditedUJ','unrecoveredUJ','handlingWorkUJ','actuationWorkUJ','vitalWorkUJ','unmetVitalUJ','spentUJ'].map(k=>[k,sum(journal.map(j=>j[k]))]));
 const goalActor=protocol.goal.actorId,goalActuationUJ=sum(journal.flatMap(j=>j.actuationByActor.filter(a=>a.actorId===goalActor).map(a=>a.workUJ))),goalReserveUJ=final.actors.find(a=>a.actorId===goalActor).workRemainingUJ;
 check(totals.potentialDebitedUJ===totals.workCreditedUJ+totals.unrecoveredUJ&&totals.spentUJ===totals.handlingWorkUJ+totals.actuationWorkUJ+totals.vitalWorkUJ&&eq(p.checkpoint(source),baseline),'campaign closure');
 const met=goalReserveUJ>=protocol.goal.minFinalReserveUJ&&goalActuationUJ>=protocol.goal.minActuationWorkUJ;
 return {version:1,contract:'ENE-C34-trial',worldId,configuration:c,protocol,initial,final,samples,journal,refusal,metrics:{...totals,goalReserveUJ,goalActuationUJ,conversionRecoveryFraction:totals.potentialDebitedUJ>0?totals.workCreditedUJ/totals.potentialDebitedUJ:null,elapsedPhysicalS:final.physicalTimeS-initial.physicalTimeS,usefulOutputWorkJ:null,thermodynamicEfficiency:null,unrecoveredThermalDisposition:null},status:refusal?'native-refused-partial-sandbox':met?'goal-met-in-sandbox':'goal-unmet',checkpoint:p.checkpoint(s),liveAdmission:null};
}
export function compareEnergyPrograms(provider,worldId,baseline,configuration,plans){
 check(Array.isArray(plans)&&plans.length>=2&&plans.length<=4&&uniq(plans.map(p=>p.id))&&plans.every(p=>eq(p.goal,plans[0].goal)),'matched goal comparison');
 return {version:1,contract:'ENE-C34-comparison',trials:plans.map(p=>trialEnergyConversion(provider,worldId,baseline,configuration,p)),selection:null};
}
export function verifyEnergyConversion(provider,worldId,baseline,configuration,plan,record){
 const r=trialEnergyConversion(provider,worldId,baseline,configuration,plan);check(eq(r,record),'energy evidence mismatch');return r;
}
export function exportEnergyEvidence(provider,worldId,baseline,configuration,plan,record){
 const r=verifyEnergyConversion(provider,worldId,baseline,configuration,plan,record);
 return {version:1,contract:'ENE-C34-evidence',worldId,configuration:r.configuration,protocol:r.protocol,status:r.status,metrics:r.metrics,samples:r.samples,receiptIds:r.journal.map(j=>j.receipt.id),refusal:r.refusal,personalEvidence:false,recipientReevaluationRequired:true,liveAdmission:null};
}
