// REGENERATIO C06 — observed repair, not a tissue solver or physical writer.
import {projectPerfusio,comparePerfusio} from './perfusio.js';
import {projectPhysicalWorld,projectPhysicalTransition} from '../projection/physical-observation.js';
import {canonical,id,ref} from '../core/validation.js';
const check=(x,m)=>{if(!x)throw Error('MORPHOS REGENERATIO: '+m);};
const eq=(a,b)=>canonical(a)===canonical(b),copy=structuredClone;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-12+1e-8*Math.max(Math.abs(a),Math.abs(b));
const index=(rows,k='id')=>new Map(rows.map(r=>[r[k],r]));
const shapeVolume=s=>s.kind==='box'?8*s.halfM.reduce((a,b)=>a*b,1):s.kind==='sphere'?4*Math.PI*s.radiusM**3/3:NaN;
export function projectRegeneratio(input){
 const p=projectPerfusio(input),world=projectPhysicalWorld(input.worldId,input.observation),bodies=index(world.bodies.map(b=>({...b,id:b.native.id})));
 const regions=p.roots.map(r=>{
  const n=p.networks.find(n=>n.nodes.some(x=>x.rootId===r.id)),resource=n?.regionalResources?.find(x=>x.rootId===r.id),b=bodies.get(r.bodyId);
  check(b,'native body');
  return {id:r.id,regionId:r.regionId,attachmentId:r.attachmentId,bodyId:r.bodyId,slotId:r.slotId,networkId:n?.nativeNetworkId??null,integrity:copy(resource?.integrity??null),energy:copy(resource?.energy??null),nativeGeometry:copy(b.geometry),nativeMassKg:b.native.massKg,mechanicalCapacityRestored:null};
 });
 const owned=new Set(regions.map(r=>r.bodyId));
 const joints=world.joints.filter(j=>owned.has(j.native.a)||owned.has(j.native.b)).map(j=>copy(j.native));
 return {...p,contract:'REG-C06',regions,joints,status:'read-only-projection'};
}
function materialMap(slot){
 const m=new Map();for(const s of slot.materialStocks)for(const phase of ['solidG','liquidG','vapourG'])m.set(canonical([s.ref,phase]),BigInt(s[phase]));return m;
}
function verifyStocks(before,after,t){
 const a=index(before.slots),b=index(after.slots),k=canonical([t.constituent,'solidG']);
 check(a.size===b.size&&a.has(t.from)&&a.has(t.to)&&[...a.keys()].every(id=>b.has(id)),'slot continuity');
 for(const [id,s] of a){
  const x=materialMap(s),y=materialMap(b.get(id));
  for(const key of new Set([...x.keys(),...y.keys(),k])){
   const delta=key===k?BigInt(id===t.to?t.grams:id===t.from?-t.grams:0):0n;
   check((y.get(key)??0n)-(x.get(key)??0n)===delta,'constituent transfer');
  }
 }
}
function topology(p){return p.networks.map(n=>({id:n.id,constituent:n.constituent,nodes:n.nodes.map(x=>[x.id,x.rootId,x.bodyId]).sort(),edges:n.connections.map(x=>[x.id,x.from,x.to]).sort()})).sort((a,b)=>a.id.localeCompare(b.id));}
export function observeRepair({beforeInput,result}={}){
 const before=projectRegeneratio(beforeInput),obs=result?.observation;
 const transition=projectPhysicalTransition(before.worldId,beforeInput.observation,result);
 check(transition.status==='committed'&&transition.receipt.kind==='repair-tissue','committed repair required');
 const receipt=transition.receipt,r=receipt.result,t=r?.transfer;
 id(receipt.id);
 check(r?.contractVersion===1&&t?.contractVersion===1&&r.actorId===before.actorId&&t.actorId===before.actorId&&r.bodyId===t.to&&t.from!==t.to&&t.phase==='solid'&&r.physicalTimeDeltaS===0&&t.physicalTimeDeltaS===0&&r.mechanicalCapacityRestored===false,'receipt scope');
 check(nat(t.grams)&&t.grams>0&&r.repairMaterialG===t.grams&&nat(t.workUJ)&&r.handlingWorkUJ===t.workUJ&&nat(r.repairWorkUJ)&&nat(r.pointsRestored)&&r.pointsRestored>0,'receipt quantities');ref(t.constituent);
 const afterInput={...beforeInput,observation:obs,expectedRevision:obs.revision},after=projectRegeneratio(afterInput);
 check(before.physicalTimeS===after.physicalTimeS&&eq(topology(before),topology(after)),'time/network continuity');
 const continuity=comparePerfusio({...before,contract:'PRF-C05'},{...after,contract:'PRF-C05'});
 check(continuity.added.length===0&&continuity.removed.length===0,'regional continuity');
 const old=index(before.regions),fresh=index(after.regions);
 check(old.size===fresh.size&&[...old.keys()].every(k=>fresh.has(k)),'anatomical continuity');
 const target=before.regions.find(x=>x.bodyId===t.to&&x.networkId===r.networkId),next=target&&fresh.get(target.id);
 check(target?.integrity&&next?.integrity&&eq(target.integrity.repairConstituent,t.constituent),'repair constituent identity');
 const x=target.integrity,y=next.integrity;
 check(r.damageBefore===x.damage&&r.damageAfter===y.damage&&r.integrityPPM===y.integrityPPM&&x.damage-y.damage===r.pointsRestored&&r.pointsRestored===Math.min(x.damage,t.grams*x.repairPointsPerG),'integrity change');
 check(x.repairPointsPerG===y.repairPointsPerG&&x.repairUJPerG===y.repairUJPerG&&eq(x.repairConstituent,y.repairConstituent)&&BigInt(r.repairWorkUJ)===BigInt(t.grams)*BigInt(x.repairUJPerG)&&y.damageApplied===x.damageApplied&&y.repairApplied-x.repairApplied===r.pointsRestored&&y.repairMaterialG-x.repairMaterialG===t.grams&&y.repairSpentUJ-x.repairSpentUJ===r.repairWorkUJ,'repair counters');
 for(const [k,b] of old){
  const a=fresh.get(k),isTarget=k===target.id;
  check(b.bodyId===a.bodyId&&b.slotId===a.slotId&&b.attachmentId===a.attachmentId,'attachment continuity');
  if(b.energy){check(a.energy&&a.energy.remainingUJ-b.energy.remainingUJ===(isTarget?-r.repairWorkUJ:0)&&(a.energy.repairSpentUJ??0)-(b.energy.repairSpentUJ??0)===(isTarget?r.repairWorkUJ:0),'regional work change');
   for(const field of ['allocatedUJ','releasedUJ','receivedUJ','exportedUJ','pumpSpentUJ','vitalSpentUJ','vitalDueUJ','unmetVitalUJ'])check(a.energy[field]===b.energy[field],'unrelated regional counter');
  }else check(a.energy===null,'unexpected regional allocation');
  if(!isTarget)check(eq(b.integrity,a.integrity),'unrelated integrity change');
 }
 const debit=BigInt(r.repairWorkUJ)+BigInt(t.workUJ);
 check(BigInt(before.actorRemainingUJ)-BigInt(after.actorRemainingUJ)===debit,'actor work debit');
 const bo=beforeInput.observation,ao=obs;verifyStocks(bo,ao,t);
 const bb=bo.balances,ab=ao.balances;
 check(eq(bb.constituents,ab.constituents)&&nat(bb.workRemainingUJ)&&nat(ab.workRemainingUJ)&&nat(bb.workSpentUJ)&&nat(ab.workSpentUJ)&&BigInt(bb.workRemainingUJ)-BigInt(ab.workRemainingUJ)===debit&&BigInt(ab.workSpentUJ)-BigInt(bb.workSpentUJ)===debit&&bb.heatUJ===ab.heatUJ&&bb.latentUJ===ab.latentUJ,'world material/work ledger');
 const bodiesBefore=index(bo.bodies),bodiesAfter=index(ao.bodies);
 check(Array.isArray(t.changes)&&t.changes.length===2&&new Set(t.changes.map(c=>c.bodyId)).size===2&&[t.from,t.to].every(k=>t.changes.some(c=>c.bodyId===k)),'remesh coverage');
 for(const c of t.changes){
  const b=bodiesBefore.get(c.bodyId),a=bodiesAfter.get(c.bodyId);
  check(b&&a&&b.materialSlotId===c.bodyId&&a.materialSlotId===c.bodyId&&c.massBeforeKg===b.massKg&&c.massAfterKg===a.massKg&&close(c.volumeBeforeM3,shapeVolume(b.shape))&&close(c.volumeAfterM3,shapeVolume(a.shape))&&close(a.massKg-b.massKg,(c.bodyId===t.to?t.grams:-t.grams)/1000),'native remesh witness');
 }
 const jkey=j=>[j.id,j.a,j.b,j.ownerBody,j.kind,j.anchorALocalM,j.anchorBLocalM];
 check(eq(bo.joints.map(jkey),ao.joints.map(jkey)),'native joint attachment continuity');
 return {version:1,contract:'REG-C06-repair',worldId:before.worldId,organismId:before.organismId,actorId:before.actorId,transactionId:receipt.id,fromRevision:before.physicalRevision,toRevision:after.physicalRevision,regionId:target.id,receipt:copy(receipt),before,after,continuity,mechanicalCapacityRestored:false,status:'observed-native-repair'};
}
export function checkpointRegeneratio(input){return {version:1,contract:'REG-C06-checkpoint',projection:projectRegeneratio(input)};}
export function restoreRegeneratio(checkpoint,input){
 check(checkpoint?.version===1&&checkpoint.contract==='REG-C06-checkpoint','checkpoint contract');
 const p=projectRegeneratio(input);check(eq(checkpoint.projection,p),'checkpoint mismatch');return p;
}
export function restoreRepair(record,input){
 const rebuilt=observeRepair(input);check(eq(record,rebuilt),'repair record mismatch');return rebuilt;
}
