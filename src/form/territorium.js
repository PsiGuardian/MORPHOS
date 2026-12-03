// TERRITORIUM C29 — common-world spatial, mechanical and material evidence.
// Declared zones are analysis scopes, never ownership, settlements or decisions.
import {describeHabitat} from './habitabilitas.js';
import {projectPhysicalTransition} from '../projection/physical-observation.js';
import {canonical,id,fields,integer,number} from '../core/validation.js';
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b),order=(a,b)=>a<b?-1:a>b?1:0;
const check=(x,m)=>{if(!x)throw Error('MORPHOS TERRITORIUM: '+m);};
const uniq=a=>new Set(a).size===a.length,nat=x=>Number.isSafeInteger(x)&&x>=0;
const idx=(a,k='id')=>new Map(a.map(r=>[r[k],r]));
const add=(a,b)=>{check(nat(a)&&nat(b)&&nat(a+b),'counter limit');return a+b;};
const key=e=>canonical([e.id,e.kind,...[e.a,e.b].sort(order),e.materialSlotId]);
function ports(provider){
 const p=provider?.cinematicaPhysicalWorldPort,o=provider?.physicalObservationPortV5,f=provider?.fabricationPort;
 check(p?.version===5&&o?.version===5&&f?.version===1&&typeof f.observe==='function','native provider');return {p,o,f};
}
function restore(provider,checkpoint){
 const {p}=ports(provider),s=p.restore(cp(checkpoint));check(eq(p.checkpoint(s),checkpoint),'checkpoint witness');p.audit(s);return s;
}
function contains(z,c){return c.every((x,j)=>x>=z.minCell[j]&&x<z.maxCellExclusive[j]);}
function configuration(c){
 fields(c,['grid','sites','actors','resourceSlotIds']);
 fields(c.grid,['originM','cellSizeM','dimensions']);
 check(Array.isArray(c.grid.originM)&&c.grid.originM.length===3&&c.grid.originM.every(Number.isFinite),'grid origin');
 number(c.grid.cellSizeM,.001,10,'cell size');check(Array.isArray(c.grid.dimensions)&&c.grid.dimensions.length===3,'grid dimensions');c.grid.dimensions.forEach(x=>integer(x,1,64,'grid dimension'));check(c.grid.dimensions.reduce((a,b)=>a*b,1)<=32768,'grid budget');
 check(Array.isArray(c.sites)&&c.sites.length>=2&&c.sites.length<=4&&uniq(c.sites.map(s=>s.id)),'site budget');
 for(const s of c.sites){
  fields(s,['id','minCell','maxCellExclusive','anchorCell','bodyIds','stations']);id(s.id);
  for(const a of [s.minCell,s.maxCellExclusive,s.anchorCell])check(Array.isArray(a)&&a.length===3&&a.every(nat),'cell coordinates');
  check(s.minCell.every((x,i)=>x<s.maxCellExclusive[i]&&s.maxCellExclusive[i]<=c.grid.dimensions[i])&&contains(s,s.anchorCell),'site bounds/anchor');
  check(Array.isArray(s.bodyIds)&&s.bodyIds.length>=1&&s.bodyIds.length<=64&&uniq(s.bodyIds),'site bodies');s.bodyIds.forEach(id);
  check(Array.isArray(s.stations)&&s.stations.length<=16&&uniq(s.stations.map(x=>x.id)),'station budget');
  for(const t of s.stations){fields(t,['id','actorId','instrumentBodyIds']);id(t.id);id(t.actorId);check(Array.isArray(t.instrumentBodyIds)&&t.instrumentBodyIds.length<=16&&uniq(t.instrumentBodyIds)&&t.instrumentBodyIds.every(k=>s.bodyIds.includes(k)),'station instrument scope');}
 }
 for(let i=0;i<c.sites.length;i++)for(let j=i+1;j<c.sites.length;j++){const a=c.sites[i],b=c.sites[j];check(!a.minCell.every((x,k)=>x<b.maxCellExclusive[k]&&b.minCell[k]<a.maxCellExclusive[k]),'overlapping sites');}
 const bodies=c.sites.flatMap(s=>s.bodyIds);check(bodies.length<=64&&uniq(bodies)&&uniq(c.sites.flatMap(s=>s.stations.map(t=>t.id))),'unique body/station assignment');
 check(Array.isArray(c.actors)&&c.actors.length>=1&&c.actors.length<=8&&uniq(c.actors.map(x=>x.actorId)),'actor budget');
 for(const a of c.actors){fields(a,['actorId','marginM']);id(a.actorId);number(a.marginM,0,10,'margin');}
 check(c.sites.every(s=>s.stations.every(t=>c.actors.some(a=>a.actorId===t.actorId))),'station actor scope');
 check(Array.isArray(c.resourceSlotIds)&&c.resourceSlotIds.length<=64&&uniq(c.resourceSlotIds),'resource budget');c.resourceSlotIds.forEach(id);
 return cp(c);
}
function components(vertices,edges){
 const adj=new Map(vertices.map(v=>[v,[]]));
 for(const [a,b] of edges){adj.get(a).push(b);adj.get(b).push(a);}
 const seen=new Set(),out=[];
 for(const root of vertices)if(!seen.has(root)){const q=[root];seen.add(root);for(let i=0;i<q.length;i++)for(const n of adj.get(q[i]))if(!seen.has(n)){seen.add(n);q.push(n);}out.push(q.sort(order));}
 return out;
}
function observe(provider,worldId,checkpoint,c){
 const {o,f,p}=ports(provider),s=restore(provider,checkpoint),v=o.world(s,{includeContacts:false}),inventory=f.observe(s);
 check(inventory.revision===v.revision&&eq(inventory.balances.constituentG,p.audit(s).constituentG),'native inventory witness');
 const bodyIds=c.sites.flatMap(t=>t.bodyIds),owner=new Map(c.sites.flatMap(t=>t.bodyIds.map(k=>[k,t.id]))),stock=idx(inventory.slots,'slotId'),byBody=new Map(inventory.slots.filter(r=>r.body).map(r=>[r.body.id,r]));
 check(bodyIds.every(k=>byBody.has(k)&&byBody.get(k).anatomicalOwnerActorId===null),'nonanatomical structural bodies');
 check(c.resourceSlotIds.every(k=>stock.get(k)?.representation==='stock-only'),'unbound resource stocks');
 const pairs=[];for(let i=0;i<c.sites.length;i++)for(let j=i+1;j<c.sites.length;j++)pairs.push({id:'route-'+i+'-'+j,from:c.sites[i].id,to:c.sites[j].id,fromCell:c.sites[i].anchorCell,toCell:c.sites[j].anchorCell});
 const habitat=describeHabitat(provider,worldId,checkpoint,{bodyIds,grid:c.grid,actors:c.actors.map(a=>({...a,routes:pairs.map(({id,fromCell,toCell})=>({id,fromCell,toCell}))})),storageSlotIds:c.resourceSlotIds});
 const locate=pos=>{const cell=pos.map((x,j)=>Math.floor((x-c.grid.originM[j])/c.grid.cellSizeM));return c.sites.find(z=>contains(z,cell))?.id??null;};
 const resources=habitat.storage.map(r=>({...r,siteId:locate(r.positionM)}));
 const actors=habitat.actors.map(a=>{
  const siteId=locate(a.referencePositionM),routes=a.routes.map(r=>({...r,from:pairs.find(x=>x.id===r.id).from,to:pairs.find(x=>x.id===r.id).to}));
  return {...a,siteId,routes,networkComponents:components(c.sites.map(s=>s.id),routes.filter(r=>r.status==='geometric-route-candidate').map(r=>[r.from,r.to]))};
 });
 const connections=inventory.connections.filter(e=>owner.has(e.a)&&owner.has(e.b)),crossConnections=connections.filter(e=>owner.get(e.a)!==owner.get(e.b)).map(e=>({...e,fromSite:owner.get(e.a),toSite:owner.get(e.b)}));
 const [nx,ny]=c.grid.dimensions;
 const sites=c.sites.map(t=>{
  const rr=resources.filter(r=>r.siteId===t.id),present=actors.filter(a=>a.siteId===t.id).map(a=>a.actorId);
  const localLabels={};for(let z=t.minCell[2];z<t.maxCellExclusive[2];z++)for(let y=t.minCell[1];y<t.maxCellExclusive[1];y++)for(let x=t.minCell[0];x<t.maxCellExclusive[0];x++){const k=habitat.space.labels[x+nx*(y+ny*z)];localLabels[k]=(localLabels[k]??0)+1;}
  const freeVolumeM3=['boundary-connected','unresolved-free','interior-candidate'].reduce((n,k)=>n+(localLabels[k]??0),0)*c.grid.cellSizeM**3;
  const slotIds=new Set(t.bodyIds.map(k=>byBody.get(k).slotId));
  // Deposit masses kept separately, so a cross-site bond cannot be counted twice.
  const stations=t.stations.map(q=>({id:q.id,actorId:q.actorId,actorPresent:present.includes(q.actorId),instruments:q.instrumentBodyIds.map(k=>({bodyId:k,positionM:cp(byBody.get(k).positionM),observedSiteId:locate(byBody.get(k).positionM),massG:byBody.get(k).massG,heldBy:cp(byBody.get(k).heldBy)})),productionRate:null}));
  return {id:t.id,bodyIds:cp(t.bodyIds),structuralMassG:[...slotIds].reduce((n,k)=>add(n,stock.get(k).massG),0),resources:rr.map(r=>r.slotId),resourceMassG:rr.reduce((n,r)=>add(n,r.massG),0),presentActorIds:present,freeVolumeM3,freeVolumePerPresentActorM3:present.length?freeVolumeM3/present.length:null,cellCounts:localLabels,stations,populationCapacity:null};
 });
 const deposits=[...new Set(connections.map(e=>e.materialSlotId).filter(x=>x!==null))].sort(order).map(k=>{const r=stock.get(k);check(r?.representation==='reserved-bond-deposit','native bound deposit');return {slotId:k,massG:r.massG};});
 return {version:1,contract:'TER-C29-observation',worldId,revision:v.revision,physicalTimeS:v.physicalTimeS,sites,actors,resources,unassignedResourceIds:resources.filter(r=>r.siteId===null).map(r=>r.slotId),unassignedActorIds:actors.filter(a=>a.siteId===null).map(a=>a.actorId),space:habitat.space,connections,crossConnections,mechanicalBodyComponents:components([...bodyIds].sort(order),connections.map(e=>[e.a,e.b])),siteRelationshipComponents:components(c.sites.map(t=>t.id),crossConnections.map(e=>[e.fromSite,e.toSite])),boundDeposits:deposits,worldBalances:cp(v.balances),populationInference:null,territorialFunction:null};
}
export function describeTerritorium(provider,worldId,baseline,config){id(worldId);return observe(provider,worldId,baseline,configuration(config));}
export function initialTerritorium(provider,worldId,baseline,config){
 const c=configuration(config),current=describeTerritorium(provider,worldId,baseline,c);
 return {version:1,contract:'TER-C29',worldId,configuration:c,checkpoint:cp(baseline),current,history:[],attemptIds:[],cumulativeTransfers:[],status:'isolated-territorial-registry'};
}
function changes(before,after){
 const old=new Set(before.connections.map(key)),now=new Set(after.connections.map(key));
 const routes=x=>x.actors.flatMap(a=>a.routes.filter(r=>r.status==='geometric-route-candidate').map(r=>({actorId:a.actorId,from:r.from,to:r.to})));
 const a=routes(before),b=routes(after),ak=new Set(a.map(canonical)),bk=new Set(b.map(canonical));
 const prior=idx(before.sites);
 return {addedConnections:after.connections.filter(e=>!old.has(key(e))),removedConnections:before.connections.filter(e=>!now.has(key(e))),addedRoutes:b.filter(r=>!ak.has(canonical(r))),removedRoutes:a.filter(r=>!bk.has(canonical(r))),mechanicalComponentsBefore:before.mechanicalBodyComponents.length,mechanicalComponentsAfter:after.mechanicalBodyComponents.length,siteDeltas:after.sites.map(s=>({siteId:s.id,resourceMassDeltaG:s.resourceMassG-prior.get(s.id).resourceMassG,freeVolumeDeltaM3:s.freeVolumeM3-prior.get(s.id).freeVolumeM3,presentActorDelta:s.presentActorIds.length-prior.get(s.id).presentActorIds.length}))};
}
export function trialTerritorialChange(provider,head,event){
 check(head?.version===1&&head.contract==='TER-C29'&&head.history.length<32,'registry budget');
 fields(event,['id','commands']);id(event.id);check(!head.attemptIds.includes(event.id)&&Array.isArray(event.commands)&&event.commands.length>=1&&event.commands.length<=8&&uniq(event.commands.map(c=>c.id)),'event budget');
 const {p,o}=ports(provider),c=configuration(head.configuration),initial=restore(provider,head.checkpoint);
 check(eq(observe(provider,head.worldId,head.checkpoint,c),head.current),'territorial head mismatch');
 const bodyIds=new Set(c.sites.flatMap(t=>t.bodyIds)),actors=new Set(c.actors.map(a=>a.actorId)),journal=[],transfers=[];let s=initial;
 for(const raw of event.commands){
  const cmd=cp(raw);id(cmd.id);check(cmd.expectedRevision===s.revision&&['funded-constrain','release-constraint','funded-attach-joint','detach-joint','matter'].includes(cmd.kind),'native territorial command');
  const v=o.world(s,{includeContacts:false});
  if(cmd.kind==='matter'){
   const t=cmd.operation;check(t?.kind==='transfer'&&actors.has(t.actor)&&c.resourceSlotIds.includes(t.from)&&c.resourceSlotIds.includes(t.to)&&t.from!==t.to&&['solid','liquid'].includes(t.phase),'resource transfer scope');integer(t.constituent,0,v.balances.constituents.length-1,'constituent');integer(t.grams,1,1e9,'grams');
  }else{
   check(actors.has(cmd.actor),'actor scope');
   if(cmd.kind==='funded-constrain')check(bodyIds.has(cmd.body),'grip scope');
   if(cmd.kind==='funded-attach-joint')check([cmd.a,cmd.b,cmd.connectorBodyId].every(k=>bodyIds.has(k)),'connection scope');
   if(cmd.kind==='detach-joint'){const j=v.joints.find(j=>j.id===cmd.jointId);check(j&&bodyIds.has(j.a)&&bodyIds.has(j.b),'detachment scope');}
   if(cmd.kind==='release-constraint')check(v.grips.some(g=>g.group===cmd.group&&bodyIds.has(g.b)&&g.status==='active'),'release scope');
  }
  let r;try{r=o.stepWorld(s,cmd,{includeContacts:false});}catch(e){if(!(e instanceof RangeError))throw e;check(eq(p.checkpoint(initial),head.checkpoint),'source changed');return {version:1,contract:'TER-C29-trial',status:'native-refused',reason:String(e.message),failedCommandId:cmd.id,discardedReceiptIds:journal.map(x=>x.receipt.id),workUJ:null,liveAdmission:null};}
  const t=projectPhysicalTransition(head.worldId,v,r),n=r.observation,q=t.receipt.result,work=q.workUJ??0;
  check(t.status==='committed'&&t.receipt.id===cmd.id&&t.receipt.kind===cmd.kind&&nat(work)&&eq(v.balances.constituents,n.balances.constituents)&&v.balances.workRemainingUJ-n.balances.workRemainingUJ===work&&n.balances.workSpentUJ-v.balances.workSpentUJ===work&&n.physicalTimeS===v.physicalTimeS&&n.balances.heatUJ===v.balances.heatUJ&&n.balances.latentUJ===v.balances.latentUJ,'native conservation and revision');
  if(cmd.kind==='matter'){
   const op=cmd.operation,ref=v.balances.constituents[op.constituent].ref,b=idx(v.slots),a=idx(n.slots);
   check(q.kind==='transfer'&&q.from===op.from&&q.to===op.to&&q.grams===op.grams&&b.size===a.size,'native transfer receipt');
   const stocks=x=>new Map(x.materialStocks.flatMap(m=>['solid','liquid','vapour'].map(ph=>[canonical([m.ref,ph]),m[ph+'G']])));
   const k=canonical([ref,op.phase]);
   for(const [slotId,x] of b){check(a.has(slotId),'slot continuity');const m=stocks(x),z=stocks(a.get(slotId));for(const k0 of new Set([...m.keys(),...z.keys(),k]))check((z.get(k0)??0)-(m.get(k0)??0)===(k0===k?(slotId===op.from?-op.grams:slotId===op.to?op.grams:0):0),'exact resource delta');}
   const from=head.current.resources.find(x=>x.slotId===op.from),to=head.current.resources.find(x=>x.slotId===op.to);
   transfers.push({receiptId:t.receipt.id,actorId:op.actor,fromSlot:op.from,toSlot:op.to,fromSite:from.siteId,toSite:to.siteId,materialRef:cp(ref),phase:op.phase,grams:op.grams,workUJ:work});
  }
  journal.push({command:cmd,receipt:cp(t.receipt),workUJ:work});s=r.state;
 }
 const checkpoint=p.checkpoint(s),current=observe(provider,head.worldId,checkpoint,c),workUJ=journal.reduce((a,r)=>add(a,r.workUJ),0);
 check(eq(p.checkpoint(initial),head.checkpoint)&&head.current.worldBalances.workRemainingUJ-current.worldBalances.workRemainingUJ===workUJ,'source and work closure');
 return {version:1,contract:'TER-C29-trial',status:'native-prepared',reason:null,journal,transfers,workUJ,checkpoint,current,delta:changes(head.current,current),liveAdmission:null};
}
export function advanceTerritorium(provider,head,event){
 const t=trialTerritorialChange(provider,head,event),ok=t.status==='native-prepared';
 return {...cp(head),checkpoint:ok?t.checkpoint:head.checkpoint,current:ok?t.current:head.current,history:[...cp(head.history),{event:cp(event),result:t}],attemptIds:[...head.attemptIds,event.id],cumulativeTransfers:ok?[...cp(head.cumulativeTransfers),...t.transfers]:cp(head.cumulativeTransfers)};
}
export function compareTerritorialConfigurations(provider,worldId,alternatives,config){
 check(Array.isArray(alternatives)&&alternatives.length>=2&&alternatives.length<=4&&uniq(alternatives.map(a=>a.id)),'comparison budget');
 const rows=alternatives.map(a=>{fields(a,['id','baseline']);id(a.id);return {id:a.id,observation:describeTerritorium(provider,worldId,a.baseline,config)};});
 return {version:1,contract:'TER-C29-comparison',rows,contrasts:rows.slice(1).map(r=>({referenceId:rows[0].id,id:r.id,delta:changes(rows[0].observation,r.observation)})),causalInference:null,selection:null};
}
export function replayTerritorium(provider,worldId,baseline,config,events){
 check(Array.isArray(events)&&events.length<=32,'history budget');let s=initialTerritorium(provider,worldId,baseline,config);for(const e of events)s=advanceTerritorium(provider,s,e);return s;
}
export function restoreTerritorium(provider,record,worldId,baseline,config,events){
 const r=replayTerritorium(provider,worldId,baseline,config,events);check(eq(r,record),'historical checkpoint mismatch');return r;
}
export function exportTerritoriumEvidence(provider,record,worldId,baseline,config,events){
 const r=restoreTerritorium(provider,record,worldId,baseline,config,events);
 return {version:1,contract:'TER-C29-evidence',worldId,current:r.current,history:r.history.map(x=>({eventId:x.event.id,status:x.result.status,reason:x.result.reason,workUJ:x.result.workUJ,delta:x.result.delta??null,receipts:x.result.journal?.map(y=>y.receipt)??null})),transfers:r.cumulativeTransfers,personalEvidence:false,recipientReevaluationRequired:true,liveAdmission:null};
}
