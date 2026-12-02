// INSTRUMENTUM C24 — native contact and funded transformation evidence.
import {projectPhysicalWorld,projectPhysicalTransition} from '../projection/physical-observation.js';
import {describeObservedComposition} from '../form/compositio.js';
import {composeGestureSequence,bindGestureTargets} from './gestus.js';
import {id,fields,number,integer,canonical,vec} from '../core/validation.js';
const check=(x,m)=>{if(!x)throw Error('MORPHOS INSTRUMENTUM: '+m);};
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b),order=(a,b)=>a<b?-1:a>b?1:0;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const sub=(a,b)=>a.map((x,i)=>x-b[i]),norm=a=>Math.hypot(...a);
function ports(provider){
 const p=provider?.cinematicaPhysicalWorldPort,o=provider?.physicalObservationPortV5,f=provider?.fabricationPort;
 check(p?.version===5&&o?.version===5&&f?.version===1&&typeof f.observeTool==='function','native ARTIFEX provider');return {p,o,f};
}
function restore(provider,baseline){
 const {p}=ports(provider),s=p.restore(cp(baseline));check(eq(p.checkpoint(s),baseline),'baseline witness');p.audit(s);return s;
}
export function describeInstrumentContacts(worldId,observation,{actorId,instrumentBodyId,targetBodyId}){
 id(actorId);id(instrumentBodyId);id(targetBodyId);
 check(observation?.schemaVersion===5,'physical v5 required');
 const p=projectPhysicalWorld(worldId,observation),a=p.actors.find(x=>x.id===actorId),tool=p.bodies.find(x=>x.native.id===instrumentBodyId),target=p.bodies.find(x=>x.native.id===targetBodyId);
 check(a&&a.mechanicalBodyId!==null&&tool&&target&&tool!==target&&tool.native.materialSlotId!==null&&target.native.materialSlotId!==null,'material roles');
 const owned=new Set([a.mechanicalBodyId,...a.segmentBodyIds]);check(!owned.has(instrumentBodyId)&&!owned.has(targetBodyId),'external instrument and target required');
 check(p.contacts.status==='available','native contact manifold required');
 const pair=(x,y)=>p.contacts.points.filter(c=>c.a===x&&c.b===y||c.a===y&&c.b===x).map(c=>({pointM:cp(c.pointM),normalFromFirst:c.a===x?cp(c.normalAtoB):c.normalAtoB.map(v=>-v),penetrationM:c.penetrationM,feature:c.feature}));
 const gripRows=observation.grips.filter(g=>g.b===instrumentBodyId&&owned.has(g.a)).map(g=>({id:g.id,group:g.group,manipulatorBodyId:g.a,status:g.status,anchorALocalM:cp(g.anchorALocalM),anchorBLocalM:cp(g.anchorBLocalM),maxForceN:g.maxForceN,maxTorqueNm:g.maxTorqueNm,preloadN:g.preloadN}));
 return {version:1,contract:'INS-C24-contacts',worldId,physicalRevision:p.revision,actorId,instrumentBodyId,targetBodyId,geometry:describeObservedComposition(worldId,observation,{rootRole:'instrument',bindings:[{role:'instrument',bodyId:instrumentBodyId},{role:'target',bodyId:targetBodyId}]}),manipulatorContacts:[...owned].sort(order).map(bodyId=>({bodyId,points:pair(bodyId,instrumentBodyId)})),directContacts:[...owned].sort(order).map(bodyId=>({bodyId,points:pair(bodyId,targetBodyId)})),instrumentContacts:pair(instrumentBodyId,targetBodyId),grips:gripRows,transmittedForceN:null,discoveredFunction:null};
}
export function observeInstrumentEnvelope(provider,worldId,baseline,query){
 fields(query,['actorId','toolBodyId','bodyId','gripGroup','cutAreaM2','processZoneM']);
 const {o,f}=ports(provider),s=restore(provider,baseline),observation=o.world(s,{includeContacts:true}),contacts=describeInstrumentContacts(worldId,observation,{actorId:query.actorId,instrumentBodyId:query.toolBodyId,targetBodyId:query.bodyId});
 const envelope=f.observeTool(s,cp(query));
 check(eq(ports(provider).p.checkpoint(s),baseline),'observation mutated source');
 check(envelope.model==='uniaxial-elastic-envelope-v1'&&typeof envelope.admissible==='boolean'&&nat(envelope.workUJ),'native envelope witness');
 return {version:1,contract:'INS-C24-envelope',contacts,query:cp(query),envelope:cp(envelope),physicalAuthority:'HYDROS',actualTransmittedForceN:null};
}
export function composeInstrumentGesture(provider,worldId,baseline,{rootRole,bindings,channels,clips,jointMapping}){
 const {o}=ports(provider),s=restore(provider,baseline),d=describeObservedComposition(worldId,o.world(s,{includeContacts:false}),{rootRole,bindings}),sequence=composeGestureSequence(channels,clips);
 return {version:1,contract:'INS-C24-gesture',sequence,targets:sequence.frames.map(f=>bindGestureTargets(sequence,f.timeS,d,jointMapping)),physicalExecution:null};
}
// Same physical baseline, same cut hypothesis; control has no admitted grip.
// This is an admission comparison, NOT a direct hand-cut or measured efficiency experiment.
export function compareInstrumentedCut(provider,worldId,baseline,protocol){
 fields(protocol,['namespace','actorId','instrumentBodyId','targetBodyId','newBodyId','grip','cut']);
 const {namespace,actorId,instrumentBodyId,targetBodyId,newBodyId,grip,cut}=protocol;
 for(const k of [namespace,actorId,instrumentBodyId,targetBodyId,newBodyId])id(k);
 check(namespace.length<=48&&new Set([instrumentBodyId,targetBodyId,newBodyId]).size===3,'distinct roles');
 fields(grip,['manipulatorBody','contactIndices','preloadN','maxForceN','maxTorqueNm','releaseDistanceM']);id(grip.manipulatorBody);
 fields(cut,['normalXYZ','offsetM','partitionRatio','cutAreaM2','processZoneM']);
 vec(cut.normalXYZ,3,-1e6,1e6,'plane normal');check(norm(cut.normalXYZ)>0,'plane normal');
 number(cut.offsetM,-100,100,'offset');number(cut.cutAreaM2,1e-10,1e4,'declared cut area');number(cut.processZoneM,1e-9,.001,'process zone');
 fields(cut.partitionRatio,['numerator','denominator']);integer(cut.partitionRatio.numerator,1,1e6,'ratio');integer(cut.partitionRatio.denominator,2,1e6,'ratio');check(cut.partitionRatio.numerator<cut.partitionRatio.denominator,'proper ratio');
 const {p,o,f}=ports(provider),initial=restore(provider,baseline),initialObs=o.world(initial,{includeContacts:true}),initialAudit=p.audit(initial);
 const contact=describeInstrumentContacts(worldId,initialObs,{actorId,instrumentBodyId,targetBodyId});
 check(contact.grips.every(g=>g.status!=='active')&&!initialObs.bodies.some(b=>b.id===newBodyId)&&!initialObs.slots.some(s=>s.id===newBodyId),'fresh ungripped baseline');
 const group=namespace+'-grip',command=s=>({id:namespace+'-cut',kind:'cut-solid-body',expectedRevision:s.revision,actor:actorId,bodyId:targetBodyId,newBodyId,cutMode:'convex-plane-v1',normalXYZ:cp(cut.normalXYZ),offsetM:cut.offsetM,partitionRatio:cp(cut.partitionRatio),toolBodyId:instrumentBodyId,gripGroup:group,constitutiveMode:'uniaxial-elastic-envelope-v1',processZoneM:cut.processZoneM});
 function run(held){
  let s=restore(provider,baseline),journal=[],refusal=null,envelope=null,interfaceObservation=null;
  function step(c){
   const before=p.checkpoint(s),old=o.world(s,{includeContacts:false});let r;
   try{r=o.stepWorld(s,c,{includeContacts:false});}catch(e){if(!(e instanceof RangeError))throw e;check(eq(p.checkpoint(s),before),'native refusal altered checkpoint');refusal={command:cp(c),reason:String(e.message)};return false;}
   const projected=projectPhysicalTransition(worldId,old,r);check(projected.status==='committed'&&r.receipt.id===c.id&&r.receipt.kind===c.kind,'native receipt continuity');
   const a=p.audit(s),b=p.audit(r.state),work=r.receipt.result.workUJ;
   check(nat(work)&&a.workRemainingUJ-b.workRemainingUJ===work&&b.workSpentUJ-a.workSpentUJ===work&&eq(b.constituentG,a.constituentG),'native mass and work closure');
   s=r.state;journal.push({command:cp(c),receipt:cp(r.receipt)});return true;
  }
  if(held&&step({id:namespace+'-hold',kind:'funded-constrain',expectedRevision:s.revision,actor:actorId,body:instrumentBodyId,group,constraintKind:'grip',...cp(grip)})){
   interfaceObservation=describeInstrumentContacts(worldId,o.world(s,{includeContacts:true}),{actorId,instrumentBodyId,targetBodyId});
   check(interfaceObservation.grips.some(g=>g.group===group&&g.status==='active'),'native active grip');
   const query={actorId,toolBodyId:instrumentBodyId,bodyId:targetBodyId,gripGroup:group,cutAreaM2:cut.cutAreaM2,processZoneM:cut.processZoneM};
   try{envelope=f.observeTool(s,query);}catch(e){if(!(e instanceof RangeError))throw e;envelope={status:'native-envelope-unavailable',reason:String(e.message)};}
  }
  if(!refusal)step(command(s));
  const audit=p.audit(s),last=journal.find(x=>x.command.kind==='cut-solid-body')?.receipt.result??null;
  if(last){
   check(last.toolBodyId===instrumentBodyId&&last.bodyId===targetBodyId&&last.newBodyId===newBodyId&&last.constitutive?.admissible===true,'native instrumented partition witness');
   check(last.fragments.length===2&&last.fragments.every(x=>x.massKg>0),'fragment witness');
   check(Math.abs(last.cutAreaM2-cut.cutAreaM2)<=1e-9*Math.max(1,cut.cutAreaM2),'declared area mismatch');
  }
  return {status:last?'native-partition-realized-in-sandbox':refusal?'native-refused':'not-realized',interfaceObservation,envelope,journal,refusal,fragments:last?cp(last.fragments):[],nativeConstitutive:last?cp(last.constitutive):null,workSpentUJ:initialAudit.workRemainingUJ-audit.workRemainingUJ,physicalTimeDeltaS:o.world(s,{includeContacts:false}).physicalTimeS-initialObs.physicalTimeS,checkpoint:p.checkpoint(s)};
 }
 const control=run(false),instrumented=run(true);
 check(eq(p.checkpoint(initial),baseline),'source changed');
 return {version:1,contract:'INS-C24-comparison',worldId,baselineRevision:initialObs.revision,protocol:cp(protocol),initialContacts:contact,control,instrumented,comparison:{controlKind:'same-partition-request-without-active-grip',workDeltaUJ:instrumented.workSpentUJ-control.workSpentUJ,observedPartitionDifference:instrumented.fragments.length-control.fragments.length,efficiencyGain:null,directManualAlternative:null},status:'isolated-native-admission-comparison',liveAdmission:null};
}
export function verifyInstrumentedCut(provider,worldId,baseline,protocol,record){
 const r=compareInstrumentedCut(provider,worldId,baseline,protocol);check(eq(r,record),'instrument evidence mismatch');return r;
}
export function exportInstrumentEvidence(provider,worldId,baseline,protocol,record){
 const r=verifyInstrumentedCut(provider,worldId,baseline,protocol,record);
 return {version:1,contract:'INS-C24-experiment-evidence',worldId,baselineRevision:r.baselineRevision,protocol:cp(protocol),control:{status:r.control.status,refusal:r.control.refusal,workSpentUJ:r.control.workSpentUJ},instrumented:{status:r.instrumented.status,fragments:r.instrumented.fragments,workSpentUJ:r.instrumented.workSpentUJ,nativeConstitutive:r.instrumented.nativeConstitutive,refusal:r.instrumented.refusal,receiptIds:r.instrumented.journal.map(x=>x.receipt.id)},comparison:r.comparison,personalEvidence:false,autonomousDiscovery:null,selection:null};
}
