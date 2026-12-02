// ARCHITECTURA C27 — spatial description and native structural experiments.
import {projectPhysicalWorld} from '../projection/physical-observation.js';
import {describeObservedComposition} from './compositio.js';
import {canonical,id,fields,integer,number,vec} from '../core/validation.js';
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b),order=(a,b)=>a<b?-1:a>b?1:0;
const check=(v,m)=>{if(!v)throw Error('MORPHOS ARCHITECTURA: '+m);};
const uniq=a=>new Set(a).size===a.length,idx=(a,k='id')=>new Map(a.map(r=>[r[k],r]));
const nat=x=>Number.isSafeInteger(x)&&x>=0;
function ports(provider){
 const p=provider?.cinematicaPhysicalWorldPort,o=provider?.physicalObservationPortV5,f=provider?.fabricationPort;
 check(p?.version===5&&o?.version===5&&f?.version===1&&['observe','prepare','observeInstruments','observeWear','observeMaintenance'].every(k=>typeof f[k]==='function'),'native architecture ports');
 return {p,o,f};
}
function restore(provider,checkpoint){
 const {p}=ports(provider),s=p.restore(cp(checkpoint));check(eq(p.checkpoint(s),checkpoint),'checkpoint witness');p.audit(s);return s;
}
function domain(grid){
 fields(grid,['originM','cellSizeM','dimensions']);vec(grid.originM,3,-100,100,'origin');number(grid.cellSizeM,.001,10,'cell size');
 check(Array.isArray(grid.dimensions)&&grid.dimensions.length===3,'grid dimensions');grid.dimensions.forEach(x=>integer(x,1,64,'grid dimension'));
 check(grid.dimensions.reduce((a,b)=>a*b,1)<=32768,'grid cell budget');return cp(grid);
}
function ids(a){check(Array.isArray(a)&&a.length>=1&&a.length<=64&&uniq(a),'structure scope');a.forEach(id);return [...a].sort(order);}
function bounds(b){
 const g=b.geometry,q=g.orientationXYZW,p=g.positionM;
 const aligned=g.kind==='box'&&q.slice(0,3).every(x=>x===0)&&Math.abs(q[3])===1;
 // Exact identity-aligned box bounds; other shapes use enclosing spheres.
 const radius=aligned?null:g.kind==='convex'?Math.max(...g.verticesM.map(v=>Math.hypot(...v))):Math.hypot(...g.sizeM)/2;
 const h=aligned?g.sizeM.map(v=>v/2):[radius,radius,radius];
 return {id:b.native.id,lo:p.map((x,i)=>x-h[i]),hi:p.map((x,i)=>x+h[i]),exactBox:aligned};
}
export function describeArchitectureSpace(worldId,observation,bodyIds,grid){
 const scope=ids(bodyIds),g=domain(grid),p=projectPhysicalWorld(worldId,observation),by=idx(p.bodies.map(b=>({...b,id:b.native.id})));
 check(scope.every(k=>by.has(k)),'observed bodies required');
 // Selected structure only: other bodies, terrain, fluids and dynamic obstructions are not modeled.
 const obstacles=scope.map(k=>bounds(by.get(k))),[nx,ny,nz]=g.dimensions,n=nx*ny*nz;
 const coord=i=>[i%nx,Math.floor(i/nx)%ny,Math.floor(i/(nx*ny))],index=([x,y,z])=>x+nx*(y+ny*z);
 const adjacent=(i,diagonal=false)=>{
  const c=coord(i),out=[];
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++){
   if(!(dx||dy||dz)||!diagonal&&Math.abs(dx)+Math.abs(dy)+Math.abs(dz)!==1)continue;
   const d=[c[0]+dx,c[1]+dy,c[2]+dz];if(d.every((x,j)=>x>=0&&x<g.dimensions[j]))out.push(index(d));
  }return out;
 };
 const boundary=i=>coord(i).some((x,j)=>x===0||x===g.dimensions[j]-1);
 // Open cell interiors: touching faces alone are not interior overlap.
 const states=Array.from({length:n},(_,i)=>{
  const c=coord(i),lo=c.map((x,j)=>g.originM[j]+x*g.cellSizeM),hi=c.map((x,j)=>g.originM[j]+(x+1)*g.cellSizeM);
  if(obstacles.some(b=>b.exactBox&&lo.every((x,j)=>x>=b.lo[j]&&hi[j]<=b.hi[j])))return 'filled-box';
  return obstacles.some(b=>lo.every((x,j)=>x<b.hi[j]&&hi[j]>b.lo[j]))?'uncertain':'free';
 });
 function flood(pass,diagonal){
  const seen=new Set(),queue=[];for(let i=0;i<n;i++)if(boundary(i)&&pass(states[i])){seen.add(i);queue.push(i);}
  for(let i=0;i<queue.length;i++)for(const j of adjacent(queue[i],diagonal))if(!seen.has(j)&&pass(states[j])){seen.add(j);queue.push(j);}
  return seen;
 }
 const exterior=flood(s=>s==='free',false),possible=flood(s=>s!=='filled-box',true);
 const labels=states.map((s,i)=>s!=='free'?s:exterior.has(i)?'boundary-connected':possible.has(i)?'unresolved-free':'interior-candidate');
 const regions=[],seen=new Set();
 for(let i=0;i<n;i++)if(states[i]==='free'&&!seen.has(i)){
  const cells=[i],interfaces=[];seen.add(i);
  for(let j=0;j<cells.length;j++)for(const k of adjacent(cells[j])){
   if(states[k]==='free'&&!seen.has(k)){seen.add(k);cells.push(k);}
   else if(states[k]!=='free')interfaces.push({freeCell:coord(cells[j]),neighborCell:coord(k),neighborState:states[k]});
  }
  regions.push({id:'region-'+regions.length,cells:cells.map(coord),boundaryConnected:cells.some(k=>exterior.has(k)),possibleBoundaryConnection:cells.some(k=>possible.has(k)),volumeM3:cells.length*g.cellSizeM**3,interfaces,boundaryFaces:cells.flatMap(k=>coord(k).flatMap((x,j)=>[...(x===0?[{cell:coord(k),axis:j,sign:-1}]:[]),...(x===g.dimensions[j]-1?[{cell:coord(k),axis:j,sign:1}]:[])]))});
 }
 const counts=Object.fromEntries(['filled-box','uncertain','boundary-connected','unresolved-free','interior-candidate'].map(k=>[k,labels.filter(x=>x===k).length]));
 return {version:1,contract:'ARC-C27-space',worldId,revision:p.revision,bodyIds:scope,grid:g,labels,counts,volumesM3:Object.fromEntries(Object.entries(counts).map(([k,v])=>[k,v*g.cellSizeM**3])),regions,model:'finite grid of selected bodies; open cell interiors; six-neighbor free paths and optimistic 26-neighbor uncertain paths',continuousEnclosure:null,navigability:null,actorClearance:null};
}
function observe(provider,worldId,s,config){
 const {p,o,f}=ports(provider),v=o.world(s,{includeContacts:false}),inventory=f.observe(s),scope=ids(config.bodyIds),set=new Set(scope),stock=inventory.slots.filter(r=>r.body&&set.has(r.body.id));
 check(stock.length===scope.length&&stock.every(r=>r.anatomicalOwnerActorId===null),'nonanatomical material bodies');
 const edges=inventory.connections.filter(e=>set.has(e.a)&&set.has(e.b)),external=inventory.connections.filter(e=>set.has(e.a)!==set.has(e.b));
 const seen=new Set(),hierarchy=[];
 for(const root of scope)if(!seen.has(root)){
  const queue=[{bodyId:root,parentBodyId:null,depth:0}];seen.add(root);
  for(let i=0;i<queue.length;i++){
   const r=queue[i];for(const k of edges.flatMap(e=>e.a===r.bodyId?[e.b]:e.b===r.bodyId?[e.a]:[]).sort(order))if(!seen.has(k)){seen.add(k);queue.push({bodyId:k,parentBodyId:r.bodyId,depth:r.depth+1});}
  }hierarchy.push(queue);
 }
 const rows=f.observeInstruments(s).filter(r=>set.has(r.connectorBodyId)||edges.some(e=>e.id===r.jointId));
 const wear=f.observeWear(s).filter(r=>set.has(r.bodyId)),maintenance=f.observeMaintenance(s).filter(r=>set.has(r.bodyId));
 const slotIds=new Set([...stock.map(r=>r.slotId),...edges.map(r=>r.materialSlotId).filter(x=>x!==null)]);
 const massG=inventory.slots.filter(r=>slotIds.has(r.slotId)).reduce((n,r)=>n+r.massG,0);
 check(nat(massG)&&eq(inventory.balances.constituentG,p.audit(s).constituentG),'stock witness');
 const composition=describeObservedComposition(worldId,v,{rootRole:'part-0',bindings:scope.map((bodyId,i)=>({role:'part-'+i,bodyId}))});
 return {revision:v.revision,physicalTimeS:v.physicalTimeS,bodyIds:scope,composition,stock,edges,external,hierarchy,nativeStockMassG:massG,space:describeArchitectureSpace(worldId,v,scope,config.grid),degradation:{fatigue:rows,wear,maintenance},loadCapacity:null,architecturalFunction:null};
}
export function initialArchitectura(provider,worldId,baseline,configuration){
 id(worldId);fields(configuration,['bodyIds','grid']);const config={bodyIds:ids(configuration.bodyIds),grid:domain(configuration.grid)},s=restore(provider,baseline);
 return {version:1,contract:'ARC-C27',worldId,config,checkpoint:cp(baseline),current:observe(provider,worldId,s,config),history:[],status:'isolated-architecture'};
}
export function trialArchitectureExtension(provider,head,event){
 check(head?.version===1&&head.contract==='ARC-C27'&&head.history.length<64,'history budget');
 fields(event,['plan','addBodyIds']);check(Array.isArray(event.addBodyIds)&&uniq(event.addBodyIds),'extension scope');event.addBodyIds.forEach(id);
 check(event.addBodyIds.every(k=>!head.config.bodyIds.includes(k)),'fresh structure member');
 const {p,f}=ports(provider),s=restore(provider,head.checkpoint);
 check(eq(observe(provider,head.worldId,s,head.config),head.current),'architecture head mismatch');
 const plan=event.plan;
 check(plan?.version===1&&plan.expectedRevision===head.current.revision&&Array.isArray(plan.stages)&&plan.stages.length>=1&&plan.stages.length<=16,'native plan');
 const scope=ids([...head.config.bodyIds,...event.addBodyIds]),set=new Set(scope);
 for(const stage of plan.stages){
  const c=stage.command;check(['funded-constrain','release-constraint','funded-attach-joint','advance','service-instrument-joint'].includes(c?.kind),'architecture operation scope');
  if(c.kind==='funded-constrain')check(set.has(c.body),'structure grip scope');
  if(c.kind==='funded-attach-joint')check([c.a,c.b,c.connectorBodyId].every(k=>set.has(k)),'structure connection scope');
  if(c.kind==='service-instrument-joint')check(head.current.edges.some(e=>e.id===c.jointId),'existing structure joint');
 }
 let out;
 try{out=f.prepare(s,cp(plan));}catch(e){if(!(e instanceof RangeError)||!/^HYDROS EXSECUTIO: stage /.test(e.message))throw e;check(eq(p.checkpoint(s),head.checkpoint),'refusal mutated baseline');return {version:1,contract:'ARC-C27-trial',status:'native-refused',reason:String(e.message),workUJ:null,receipt:null,liveAdmission:null};}
 check(out.committed===false&&out.expectedRevision===head.current.revision&&out.finalRevision===head.current.revision+plan.stages.length&&out.receipt.stages.length===plan.stages.length,'native plan witness');
 const next=restore(provider,out.checkpoint),a=p.audit(s),b=p.audit(next);
 check(eq(a.constituentG,b.constituentG)&&a.workRemainingUJ-b.workRemainingUJ===out.receipt.workUJ&&b.workSpentUJ-a.workSpentUJ===out.receipt.workUJ,'native mass/work closure');
 const config={...cp(head.config),bodyIds:scope},current=observe(provider,head.worldId,next,config);
 check(event.addBodyIds.every(k=>current.hierarchy.some(g=>g.some(r=>r.bodyId===k)&&g.some(r=>head.config.bodyIds.includes(r.bodyId)))),'extension must connect to existing structure');
 check(eq(p.checkpoint(s),head.checkpoint),'source changed');
 const edgeKey=e=>canonical([e.id,e.kind,e.a,e.b,e.materialSlotId]),old=new Set(head.current.edges.map(edgeKey)),now=new Set(current.edges.map(edgeKey));
 return {version:1,contract:'ARC-C27-trial',status:'native-prepared',reason:null,workUJ:out.receipt.workUJ,receipt:cp(out.receipt),checkpoint:cp(out.checkpoint),config,current,delta:{addedBodies:cp(event.addBodyIds),addedConnections:current.edges.filter(e=>!old.has(edgeKey(e))),removedConnections:head.current.edges.filter(e=>!now.has(edgeKey(e))),nativeStockMassDeltaG:current.nativeStockMassG-head.current.nativeStockMassG},liveAdmission:null};
}
export function advanceArchitectura(provider,head,event){
 const t=trialArchitectureExtension(provider,head,event);check(t.status==='native-prepared','successful native candidate required');
 return {...cp(head),config:t.config,checkpoint:t.checkpoint,current:t.current,history:[...cp(head.history),{event:cp(event),receipt:t.receipt,delta:t.delta}]};
}
export function replayArchitectura(provider,worldId,baseline,configuration,events){
 check(Array.isArray(events)&&events.length<=64,'history budget');let s=initialArchitectura(provider,worldId,baseline,configuration);for(const e of events)s=advanceArchitectura(provider,s,e);return s;
}
export function restoreArchitectura(provider,checkpoint,worldId,baseline,configuration,events){
 const r=replayArchitectura(provider,worldId,baseline,configuration,events);check(eq(r,checkpoint),'historical checkpoint mismatch');return r;
}
export function exportArchitectureEvidence(provider,checkpoint,worldId,baseline,configuration,events){
 const r=restoreArchitectura(provider,checkpoint,worldId,baseline,configuration,events);
 return {version:1,contract:'ARC-C27-evidence',worldId,revision:r.current.revision,composition:r.current.composition,connections:r.current.edges,space:r.current.space,degradation:r.current.degradation,history:r.history,personalEvidence:false,recipientReevaluationRequired:true,liveAdmission:null};
}
