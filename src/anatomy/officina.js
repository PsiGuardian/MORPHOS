// OFFICINA C26 — persistent candidate-world fabrication history; no physical or cognitive authority.
import {describeObservedComposition} from '../form/compositio.js';
import {canonical,id,fields,integer,number} from '../core/validation.js';
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b),order=(a,b)=>a<b?-1:a>b?1:0;
const check=(x,m)=>{if(!x)throw Error('MORPHOS OFFICINA: '+m);};
const nat=x=>Number.isSafeInteger(x)&&x>=0,uniq=x=>new Set(x).size===x.length;
const add=(a,b)=>{check(nat(a)&&nat(b)&&nat(a+b),'counter limit');return a+b;};
const index=(a,k='id')=>new Map(a.map(r=>[r[k],r]));
const close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(a),Math.abs(b));
function ports(provider){
 const p=provider?.cinematicaPhysicalWorldPort,o=provider?.physicalObservationPortV5,f=provider?.fabricationPort;
 check(p?.version===5&&o?.version===5&&f?.version===1&&typeof f.prepare==='function'&&typeof f.observeInstruments==='function','native fabrication ports');
 return {p,o,f};
}
function restore(provider,checkpoint){
 const {p}=ports(provider),s=p.restore(cp(checkpoint));check(eq(p.checkpoint(s),checkpoint),'checkpoint witness');p.audit(s);return s;
}
function configuration(c){
 fields(c,['stations','maintenanceDamageThreshold']);number(c.maintenanceDamageThreshold,0,1,'maintenance observation threshold');
 check(Array.isArray(c.stations)&&c.stations.length>=1&&c.stations.length<=16,'station budget');
 for(const s of c.stations){
  fields(s,['id','actorId','manipulatorBodyId','instrumentBodyIds','stockSlotIds']);[s.id,s.actorId,s.manipulatorBodyId].forEach(id);
  for(const a of [s.instrumentBodyIds,s.stockSlotIds]){check(Array.isArray(a)&&a.length<=32&&uniq(a),'station associations');a.forEach(id);}
 }
 check(uniq(c.stations.map(s=>s.id)),'station identity');
 check(uniq(c.stations.flatMap(s=>s.stockSlotIds)),'unambiguous stock attribution');
 return cp(c);
}
function observe(provider,worldId,s,config,products){
 const {p,o,f}=ports(provider),v=o.world(s,{includeContacts:false}),inventory=f.observe(s),audit=p.audit(s);
 check(eq(inventory.balances.constituentG,audit.constituentG)&&inventory.revision===v.revision,'inventory witness');
 const actors=index(v.actors),bodies=index(v.bodies),slots=index(inventory.slots,'slotId');
 const stations=config.stations.map(t=>{
  const a=actors.get(t.actorId);check(a&&[a.mechanicalBodyId,...a.segmentBodyIds].includes(t.manipulatorBodyId)&&bodies.has(t.manipulatorBodyId),'owned station manipulator');
  const roleBindings=[{role:'manipulator',bodyId:t.manipulatorBodyId}];
  const instruments=t.instrumentBodyIds.map((id,i)=>{
   const b=bodies.get(id);check(b&&b.materialSlotId!==null&&!v.actors.some(x=>[x.mechanicalBodyId,...x.segmentBodyIds].includes(id)),'nonanatomical instrument');
   const stock=slots.get(b.materialSlotId);check(stock&&stock.body?.id===id,'instrument stock');
   roleBindings.push({role:'instrument-'+i,bodyId:id});return {bodyId:id,slotId:stock.slotId,positionM:cp(b.positionM),massG:stock.massG,heldBy:cp(stock.heldBy)};
  });
  const stocks=t.stockSlotIds.map(id=>{const x=slots.get(id);check(x,'declared stock');return {slotId:id,massG:x.massG,positionM:cp(x.positionM),representation:x.representation};});
  const geometry=describeObservedComposition(worldId,v,{rootRole:'manipulator',bindings:roleBindings});
  return {id:t.id,actorId:t.actorId,positionM:cp(bodies.get(t.manipulatorBodyId).positionM),instruments,stocks,geometry,accessibility:null};
 });
 const instrumentIds=new Set(config.stations.flatMap(s=>s.instrumentBodyIds));
 const maintenance=f.observeInstruments(s).filter(r=>instrumentIds.has(r.connectorBodyId)).map(r=>({jointId:r.jointId,connectorBodyId:r.connectorBodyId,damage:r.damage,status:r.status,loadedSamples:r.loadedSamples,policy:cp(r.policy),inspectionSuggested:r.status!=='active'||r.damage>=config.maintenanceDamageThreshold}));
 const currentProducts=products.map(x=>{const b=bodies.get(x.bodyId),stock=b&&slots.get(b.materialSlotId);check(b&&stock&&close(b.massKg*1000,stock.massG),'product continuity');return {...cp(x),currentMassG:stock.massG,positionM:cp(b.positionM),shape:cp(b.shape)};});
 return {revision:v.revision,physicalTimeS:v.physicalTimeS,stations,inventory,products:currentProducts,maintenance,wearObserved:false,maintenanceExecuted:null};
}
export function initialOfficina(provider,worldId,baseline,config){
 id(worldId);const configurationValue=configuration(config),s=restore(provider,baseline);
 return {version:1,contract:'OFF-C26',worldId,configuration:configurationValue,checkpoint:cp(baseline),current:observe(provider,worldId,s,configurationValue,[]),products:[],batches:[],attemptIds:[],workByActor:[],status:'isolated-workshop'};
}
function prepare(head,candidate){
 fields(candidate,['id','budgets','stages']);id(candidate.id);check(candidate.id.length<=48&&Array.isArray(candidate.stages)&&candidate.stages.length>=1&&candidate.stages.length<=4,'batch budget');
 check(Array.isArray(candidate.budgets)&&candidate.budgets.length>=1&&candidate.budgets.length<=16,'actor budget');
 for(const b of candidate.budgets){fields(b,['actorId','maxWorkUJ']);id(b.actorId);check(nat(b.maxWorkUJ),'work budget');}
 check(uniq(candidate.budgets.map(b=>b.actorId)),'actor budget identity');
 const stock=index(head.current.inventory.slots,'slotId'),known=new Set([...stock.keys(),...head.products.map(x=>x.bodyId)]),available=new Set([...head.configuration.stations.flatMap(t=>t.stockSlotIds),...head.products.map(p=>p.bodyId)]);
 const instruments=new Set(head.configuration.stations.flatMap(t=>t.instrumentBodyIds)),commands=[],goals=[],dependencies=[],producer=new Map(head.products.map(p=>[p.bodyId,p.lastOperationId]));
 for(const [i,t] of candidate.stages.entries()){
  fields(t,['stationId','instrumentBodyId','targetBodyId','newBodyId','grip','cut']);[t.stationId,t.instrumentBodyId,t.targetBodyId,t.newBodyId].forEach(id);
  const station=head.configuration.stations.find(s=>s.id===t.stationId);
  check(station&&station.instrumentBodyIds.includes(t.instrumentBodyId)&&candidate.budgets.some(b=>b.actorId===station.actorId),'station scope');
  check(available.has(t.targetBodyId)&&!known.has(t.newBodyId)&&!instruments.has(t.targetBodyId)&&!instruments.has(t.newBodyId)&&!head.configuration.stations.some(s=>s.manipulatorBodyId===t.targetBodyId),'material provenance and fresh output');
  fields(t.grip,['contactIndices','preloadN','maxForceN','maxTorqueNm','releaseDistanceM']);
  check(Array.isArray(t.grip.contactIndices)&&t.grip.contactIndices.length>=1&&t.grip.contactIndices.length<=4&&uniq(t.grip.contactIndices)&&t.grip.contactIndices.every(i=>Number.isInteger(i)&&i>=0&&i<4),'grip indices');
  fields(t.cut,['partitionRatio'],['axis','normalXYZ','offsetM','processZoneM']);
  fields(t.cut.partitionRatio,['numerator','denominator']);integer(t.cut.partitionRatio.numerator,1,1000000,'numerator');integer(t.cut.partitionRatio.denominator,2,1000000,'denominator');check(t.cut.partitionRatio.numerator<t.cut.partitionRatio.denominator,'ratio');
  const planar=t.cut.normalXYZ!==undefined;
  if(planar){check(t.cut.axis===undefined&&Array.isArray(t.cut.normalXYZ)&&t.cut.normalXYZ.length===3&&t.cut.normalXYZ.every(Number.isFinite)&&Math.hypot(...t.cut.normalXYZ)>0,'plane');number(t.cut.offsetM,-100,100,'offset');number(t.cut.processZoneM,1e-9,.001,'zone');}
  else {integer(t.cut.axis,0,2,'axis');check(t.cut.offsetM===undefined&&t.cut.processZoneM===undefined,'axis partition');}
  const tag='off:'+candidate.id+':'+i,group=tag+':grip',actor=station.actorId,cutId=tag+':cut';
  const geometry=planar?{cutMode:'convex-plane-v1',normalXYZ:cp(t.cut.normalXYZ),offsetM:t.cut.offsetM,constitutiveMode:'uniaxial-elastic-envelope-v1',processZoneM:t.cut.processZoneM}:{axis:t.cut.axis};
  commands.push({command:{id:tag+':hold',kind:'funded-constrain',actor,body:t.instrumentBodyId,manipulatorBody:station.manipulatorBodyId,group,constraintKind:'grip',...cp(t.grip)},witnesses:[{kind:'grip-active',group}]},
   {command:{id:cutId,kind:'cut-solid-body',actor,bodyId:t.targetBodyId,newBodyId:t.newBodyId,toolBodyId:t.instrumentBodyId,gripGroup:group,partitionRatio:cp(t.cut.partitionRatio),...geometry},witnesses:[{kind:'body-present',bodyId:t.newBodyId}]},
   {command:{id:tag+':release',kind:'release-constraint',actor,group},witnesses:[{kind:'grip-released',group}]});
  dependencies.push({operationId:cutId,inputBodyId:t.targetBodyId,producedBy:producer.get(t.targetBodyId)??null,outputs:[t.targetBodyId,t.newBodyId]});
  producer.set(t.targetBodyId,cutId);producer.set(t.newBodyId,cutId);known.add(t.newBodyId);available.add(t.newBodyId);goals.push(t.newBodyId);
 }
 return {plan:{version:1,id:'off:'+candidate.id,expectedRevision:head.current.revision,maxDurationS:0,budgets:cp(candidate.budgets),stages:commands},dependencies,goals};
}
export function trialOfficinaBatch(provider,head,candidate){
 check(head?.version===1&&head.contract==='OFF-C26'&&head.batches.length<64&&!head.attemptIds.includes(candidate.id),'batch history');
 const {p,f}=ports(provider),s=restore(provider,head.checkpoint);
 check(eq(observe(provider,head.worldId,s,head.configuration,head.products),head.current),'workshop head mismatch');
 const {plan,dependencies,goals}=prepare(head,candidate);
 let prepared;
 try{prepared=f.prepare(s,plan);}catch(e){
  if(!(e instanceof RangeError)||!/^HYDROS (EXSECUTIO|COMPOSITIO):/.test(e.message)||/aggregate work closure|unexpected native retry/.test(e.message))throw e;
  check(eq(p.checkpoint(s),head.checkpoint),'refusal changed baseline');
  return {version:1,contract:'OFF-C26-trial',candidate:cp(candidate),dependencies,status:'native-refused',reason:String(e.message),workUJ:null,receipt:null,checkpoint:null,products:null,liveAdmission:null};
 }
 check(prepared.committed===false&&prepared.expectedRevision===head.current.revision&&prepared.receipt.stages.length===plan.stages.length&&prepared.finalRevision===head.current.revision+plan.stages.length,'native preparation continuity');
 const after=restore(provider,prepared.checkpoint),a=p.audit(s),b=p.audit(after),receipt=prepared.receipt;
 check(eq(a.constituentG,b.constituentG)&&a.workRemainingUJ-b.workRemainingUJ===receipt.workUJ&&b.workSpentUJ-a.workSpentUJ===receipt.workUJ,'native mass/work closure');
 const products=new Map(head.products.map(x=>[x.bodyId,cp(x)])),masses=new Map(head.current.inventory.slots.filter(r=>r.body).map(r=>[r.body.id,r.massG]));
 for(const [i,t] of candidate.stages.entries()){
  const stage=receipt.stages[3*i+1],q=stage.receipt.result,dep=dependencies[i],mass=masses.get(t.targetBodyId);
  check(stage.command.id===dep.operationId&&q.bodyId===t.targetBodyId&&q.newBodyId===t.newBodyId&&q.toolBodyId===t.instrumentBodyId&&q.fragments.length===2&&new Set(q.fragments.map(f=>f.bodyId)).size===2&&q.fragments.every(f=>dep.outputs.includes(f.bodyId)&&f.massKg>0)&&close(q.fragments.reduce((n,f)=>n+f.massKg*1000,0),mass),'native product witness');
  const parent=products.get(t.targetBodyId);
  for(const fragment of q.fragments){
   masses.set(fragment.bodyId,fragment.massKg*1000);
   products.set(fragment.bodyId,{bodyId:fragment.bodyId,rootStockId:parent?.rootStockId??t.targetBodyId,parentOperationId:dep.producedBy,lastOperationId:dep.operationId,depth:(parent?.depth??0)+1});
  }
 }
 const list=[...products.values()].sort((a,b)=>order(a.bodyId,b.bodyId)),current=observe(provider,head.worldId,after,head.configuration,list);
 check(goals.every(k=>current.products.some(p=>p.bodyId===k))&&current.products.every(p=>close(p.currentMassG,masses.get(p.bodyId)))&&eq(p.checkpoint(s),head.checkpoint),'product and source closure');
 return {version:1,contract:'OFF-C26-trial',candidate:cp(candidate),dependencies,status:'native-prepared',reason:null,workUJ:receipt.workUJ,receipt:cp(receipt),checkpoint:cp(prepared.checkpoint),products:list,current,liveAdmission:null};
}
export function compareOfficinaBatches(provider,head,candidates){
 check(Array.isArray(candidates)&&candidates.length>=1&&candidates.length<=4&&uniq(candidates.map(x=>x.id)),'comparison budget');
 const goals=c=>c.stages.map(t=>({targetBodyId:t.targetBodyId,newBodyId:t.newBodyId,cut:t.cut}));
 check(candidates.every(c=>eq(goals(c),goals(candidates[0]))),'matched geometric goals');
 const trials=candidates.map(c=>trialOfficinaBatch(provider,head,c));
 return {version:1,contract:'OFF-C26-comparison',baseRevision:head.current.revision,trials,selection:null};
}
// Explicit sandbox choice by caller. Never publishes a native state or consumes live material.
export function advanceOfficina(provider,head,event){
 fields(event,['candidates','selectedId']);id(event.selectedId);
 const comparison=compareOfficinaBatches(provider,head,event.candidates),r=comparison.trials.find(t=>t.candidate.id===event.selectedId);
 check(r?.status==='native-prepared','successful explicit candidate required');
 const costs=new Map(head.workByActor.map(x=>[x.actorId,x.spentUJ]));
 for(const d of r.receipt.debits)costs.set(d.actorId,add(costs.get(d.actorId)??0,d.spentUJ));
 return {...cp(head),checkpoint:r.checkpoint,current:r.current,products:r.products,batches:[...cp(head.batches),{selectedId:event.selectedId,comparison}],attemptIds:[...head.attemptIds,...event.candidates.map(c=>c.id)],workByActor:[...costs].sort(([a],[b])=>order(a,b)).map(([actorId,spentUJ])=>({actorId,spentUJ}))};
}
export function replayOfficina(provider,worldId,baseline,config,events){
 check(Array.isArray(events)&&events.length<=64,'history budget');let s=initialOfficina(provider,worldId,baseline,config);for(const e of events)s=advanceOfficina(provider,s,e);return s;
}
export function restoreOfficina(provider,checkpoint,worldId,baseline,config,events){
 const r=replayOfficina(provider,worldId,baseline,config,events);check(eq(r,checkpoint),'historical checkpoint mismatch');return r;
}
export function exportOfficinaEvidence(provider,checkpoint,worldId,baseline,config,events){
 const r=restoreOfficina(provider,checkpoint,worldId,baseline,config,events);
 return {version:1,contract:'OFF-C26-evidence',worldId,revision:r.current.revision,products:r.current.products,workByActor:r.workByActor,experiments:r.batches.map(b=>({selectedId:b.selectedId,baseRevision:b.comparison.baseRevision,trials:b.comparison.trials.map(t=>({id:t.candidate.id,status:t.status,reason:t.reason,workUJ:t.workUJ,dependencies:t.dependencies,receipt:t.receipt}))})),personalEvidence:false,recipientReevaluationRequired:true,liveAdmission:null};
}
