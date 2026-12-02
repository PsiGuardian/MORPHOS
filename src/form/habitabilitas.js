// HABITABILITAS C28 — geometric clearance and native environmental evidence.
// No locomotion, room thermodynamics, utility or admission is inferred.
import {describeArchitectureSpace} from './architectura.js';
import {projectPhysicalWorld,projectPhysicalTransition} from '../projection/physical-observation.js';
import {canonical,id,fields,integer,number} from '../core/validation.js';
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b),order=(a,b)=>a<b?-1:a>b?1:0;
const check=(v,m)=>{if(!v)throw Error('MORPHOS HABITABILITAS: '+m);};
const idx=(a,k='id')=>new Map(a.map(r=>[r[k],r])),uniq=a=>new Set(a).size===a.length,nat=x=>Number.isSafeInteger(x)&&x>=0;
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const radius=g=>g.kind==='convex'?Math.max(...g.verticesM.map(v=>Math.hypot(...v))):g.kind==='ellipsoid'?Math.max(...g.sizeM)/2:Math.hypot(...g.sizeM)/2;
function envelope(b){
 const g=b.geometry,p=g.positionM,q=g.orientationXYZW;
 const half=g.kind==='box'&&q.slice(0,3).every(x=>x===0)&&Math.abs(q[3])===1?g.sizeM.map(v=>v/2):Array(3).fill(radius(g));
 return {id:b.native.id,lo:p.map((x,i)=>x-half[i]),hi:p.map((x,i)=>x+half[i])};
}
function gridOps(g){
 const [nx,ny,nz]=g.dimensions,n=nx*ny*nz,h=g.cellSizeM;
 const inside=c=>Array.isArray(c)&&c.length===3&&c.every((x,j)=>nat(x)&&x<g.dimensions[j]);
 const index=([x,y,z])=>x+nx*(y+ny*z),coord=i=>[i%nx,Math.floor(i/nx)%ny,Math.floor(i/(nx*ny))];
 const center=i=>coord(i).map((x,j)=>g.originM[j]+(x+.5)*h);
 const adjacent=i=>{const c=coord(i),out=[];for(let j=0;j<3;j++)for(const d of [-1,1]){const k=[...c];k[j]+=d;if(inside(k))out.push(index(k));}return out;};
 return {n,h,inside,index,coord,center,adjacent};
}
function configuration(c){
 fields(c,['bodyIds','grid','actors','storageSlotIds']);
 for(const [a,limit] of [[c.bodyIds,64],[c.storageSlotIds,64]]){check(Array.isArray(a)&&a.length<=limit&&uniq(a),'scope IDs');a.forEach(id);}
 check(c.bodyIds.length>0&&Array.isArray(c.actors)&&c.actors.length>=1&&c.actors.length<=8&&uniq(c.actors.map(x=>x.actorId)),'actor budget');
 for(const a of c.actors){fields(a,['actorId','marginM','routes']);id(a.actorId);number(a.marginM,0,10,'clearance margin');
  check(Array.isArray(a.routes)&&a.routes.length<=8&&uniq(a.routes.map(x=>x.id)),'route budget');
  for(const r of a.routes){fields(r,['id','fromCell','toCell']);id(r.id);}
 }
 return cp(c);
}
function routesFor(p,g,a){
 const actors=idx(p.actors),actor=actors.get(a.actorId),body=idx(p.bodies.map(b=>({...b,id:b.native.id})));
 check(actor&&actor.mechanicalBodyId!==null,'native actor binding');
 const owned=[actor.mechanicalBodyId,...actor.segmentBodyIds],primary=body.get(actor.mechanicalBodyId);
 check(primary&&owned.every(k=>body.has(k)),'complete observed anatomy');
 const enclosingRadiusM=Math.max(...owned.map(k=>dist(primary.geometry.positionM,body.get(k).geometry.positionM)+radius(body.get(k).geometry)));
 const clearanceM=enclosingRadiusM+a.marginM;check(Number.isFinite(clearanceM),'anatomical envelope');
 const blockers=p.bodies.filter(b=>!owned.includes(b.native.id)).map(envelope),G=gridOps(g);
 // Use a conservative axis-aligned cube enclosing the actor's current full pose.
 // Each straight axis edge is checked against every other observed rigid body.
 const safe=(u,v)=>{
  const lo=u.map((x,i)=>Math.min(x,v[i])-clearanceM),hi=u.map((x,i)=>Math.max(x,v[i])+clearanceM);
  return lo.every((x,i)=>x>=g.originM[i]&&hi[i]<=g.originM[i]+g.dimensions[i]*G.h)&&blockers.every(b=>lo.some((x,i)=>x>b.hi[i]+1e-10||hi[i]<b.lo[i]-1e-10));
 };
 const nodes=Array.from({length:G.n},(_,i)=>{const c=G.center(i);return safe(c,c);});
 const routes=a.routes.map(r=>{
  check(G.inside(r.fromCell)&&G.inside(r.toCell),'route endpoints in grid');
  const start=G.index(r.fromCell),end=G.index(r.toCell);
  const prev=new Int32Array(G.n);prev.fill(-2);const queue=[];
  if(nodes[start]&&nodes[end]){prev[start]=-1;queue.push(start);}
  for(let i=0;i<queue.length&&prev[end]===-2;i++){
   const k=queue[i];for(const j of G.adjacent(k))if(nodes[j]&&prev[j]===-2&&safe(G.center(k),G.center(j))){prev[j]=k;queue.push(j);}
  }
  const path=[];if(prev[end]!==-2){for(let k=end;k!==-1;k=prev[k])path.push(G.coord(k));path.reverse();}
  return {id:r.id,fromCell:cp(r.fromCell),toCell:cp(r.toCell),status:path.length?'geometric-route-candidate':'no-route-in-conservative-grid',cells:path,lengthM:path.length?(path.length-1)*G.h:null,physicalNavigation:null};
 });
 return {actorId:a.actorId,bodyIds:owned,referencePositionM:cp(primary.geometry.positionM),enclosingRadiusM,clearanceM,freeCenterCount:nodes.filter(Boolean).length,routes,poseModel:'fixed current anatomy enclosed by sphere and swept axis-aligned cube',terrainClearance:null,actualTraversal:null};
}
export function describeHabitat(provider,worldId,baseline,config){
 id(worldId);const c=configuration(config),p=provider?.cinematicaPhysicalWorldPort,o=provider?.physicalObservationPortV5;
 check(p?.version===5&&o?.version===5,'native provider');
 const state=p.restore(cp(baseline));check(eq(p.checkpoint(state),baseline),'baseline witness');p.audit(state);
 return observe(worldId,o.world(state,{includeContacts:false}),c);
}
function observe(worldId,v,c){
 const projection=projectPhysicalWorld(worldId,v),space=describeArchitectureSpace(worldId,v,c.bodyIds,c.grid),G=gridOps(space.grid);
 const slots=idx(v.slots),bound=new Set([...v.bodies.map(b=>b.materialSlotId),...v.links.filter(l=>!l.broken).map(l=>l.materialSlotId)].filter(x=>x!==null));
 const storage=c.storageSlotIds.map(id=>{
  const s=slots.get(id);check(s&&!bound.has(id),'unmapped unreserved storage slot required');
  const cell=s.positionM.map((x,i)=>Math.floor((x-space.grid.originM[i])/G.h)),inside=G.inside(cell);
  return {slotId:id,positionM:cp(s.positionM),cell:inside?cell:null,locationClass:inside?space.labels[G.index(cell)]:'outside-domain',kind:s.kind,massG:s.massG,materialStocks:cp(s.materialStocks),nativeCapacityM3:s.kind==='gas'?null:s.capacityM3,nativeOccupiedM3:s.kind==='gas'?null:s.volumeM3,nominalRemainingM3:s.kind==='gas'?null:Math.max(0,s.capacityM3-s.volumeM3),heatCapacityJK:s.heatCapacityJK,temperatureK:null,accessibleStorageM3:null};
 });
 return {version:1,contract:'HAB-C28-observation',worldId,revision:v.revision,physicalTimeS:v.physicalTimeS,space,actors:c.actors.map(a=>routesFor(projection,space.grid,a)),storage,thermal:{worldHeatUJ:v.balances.heatUJ,worldLatentUJ:v.balances.latentUJ,roomTemperatureK:null,heatFluxW:null},confinement:{discreteInteriorM3:space.volumesM3['interior-candidate'],unresolvedFreeM3:space.volumesM3['unresolved-free'],watertight:null,airtight:null,pressurePa:null},utility:null,habitability:null};
}
// Native passive liquid exchange and phase change on explicitly declared storage slots.
// No physical room-flow or thermal coupling is implied by point-based location.
export function trialHabitatExchange(provider,worldId,baseline,config,operations){
 const c=configuration(config),p=provider?.cinematicaPhysicalWorldPort,o=provider?.physicalObservationPortV5;
 const initial=describeHabitat(provider,worldId,baseline,c);let state=p.restore(cp(baseline)),v=o.world(state,{includeContacts:false});const journal=[];
 check(Array.isArray(operations)&&operations.length<=16&&uniq(operations.map(r=>r.id)),'exchange budget');
 for(const op of operations){
  fields(op,['id','kind','from','to','constituent'],op.kind==='flow'?['conductanceM2ps','durationS']:op.kind==='phase'?['grams','evaporate']:[]);
  id(op.id);check(['flow','phase'].includes(op.kind)&&c.storageSlotIds.includes(op.from)&&c.storageSlotIds.includes(op.to)&&op.from!==op.to,'native environmental operation scope');integer(op.constituent,0,v.balances.constituents.length-1,'constituent');
  if(op.kind==='flow'){number(op.conductanceM2ps,0,1e4,'conductance');number(op.durationS,1e-6,100,'duration');}
  else {integer(op.grams,1,1e9,'phase grams');check(typeof op.evaporate==='boolean','phase direction');}
  const {id:transactionId,...operation}=op,command={id:transactionId,kind:'matter',expectedRevision:v.revision,operation},saved=p.checkpoint(state);
  let r;try{r=o.stepWorld(state,command,{includeContacts:false});}catch(e){if(!(e instanceof RangeError))throw e;check(eq(p.checkpoint(state),saved),'native refusal changed source');return {version:1,contract:'HAB-C28-exchange',initial,journal,final:observe(worldId,v,c),checkpoint:saved,refusal:{operation:cp(op),reason:String(e.message)},status:'native-refused-partial-sandbox',liveAdmission:null};}
  const t=projectPhysicalTransition(worldId,v,r),next=r.observation,q=t.receipt.result,ref=v.balances.constituents[op.constituent].ref;
  check(t.status==='committed'&&t.receipt.id===op.id&&q.kind===op.kind&&nat(q.grams)&&eq(v.balances.constituents,next.balances.constituents)&&v.physicalTimeS===next.physicalTimeS,'native exchange continuity');
  const before=idx(v.slots),after=idx(next.slots),phaseFrom=op.kind==='phase'&&!op.evaporate?'vapour':'liquid',phaseTo=op.kind==='phase'&&op.evaporate?'vapour':'liquid';
  check(before.size===after.size&&[...before.keys()].every(k=>after.has(k)),'slot continuity');
  const stocks=s=>new Map(s.materialStocks.flatMap(m=>['solid','liquid','vapour'].map(ph=>[canonical([m.ref,ph]),m[ph+'G']])));
  const fromKey=canonical([ref,phaseFrom]),toKey=canonical([ref,phaseTo]);
  for(const [k,s] of before){const x=stocks(s),y=stocks(after.get(k));for(const key of new Set([...x.keys(),...y.keys(),fromKey,toKey])){
   const delta=(k===op.from&&key===fromKey?-q.grams:0)+(k===op.to&&key===toKey?q.grams:0);
   check((y.get(key)??0)-(x.get(key)??0)===delta,'exact phase/stock delta');
  }}
  const b=v.balances,n=next.balances,latent=op.kind==='phase'?q.latentTransferUJ:0;
  check(Number.isSafeInteger(latent)&&(op.kind!=='phase'||q.grams===op.grams)&&n.latentUJ-b.latentUJ===latent&&b.heatUJ-n.heatUJ===latent&&n.workRemainingUJ===b.workRemainingUJ&&n.workSpentUJ===b.workSpentUJ,'native thermal/work closure');
  check(['bodies','joints','links','grips','actors'].every(k=>eq(v[k],next[k])),'unchanged mechanics');
  journal.push({operation:cp(op),receipt:cp(t.receipt),materialRef:cp(ref),grams:q.grams,latentTransferUJ:latent,fromClass:observe(worldId,v,c).storage.find(s=>s.slotId===op.from).locationClass,toClass:observe(worldId,next,c).storage.find(s=>s.slotId===op.to).locationClass});
  state=r.state;v=next;
 }
 return {version:1,contract:'HAB-C28-exchange',initial,journal,final:observe(worldId,v,c),checkpoint:p.checkpoint(state),refusal:null,status:'native-slot-exchange-in-sandbox',liveAdmission:null};
}
export function compareHabitatConfigurations(provider,worldId,alternatives,config){
 check(Array.isArray(alternatives)&&alternatives.length>=2&&alternatives.length<=4&&uniq(alternatives.map(a=>a.id)),'comparison budget');
 const rows=alternatives.map(a=>{fields(a,['id','baseline']);id(a.id);return {id:a.id,observation:describeHabitat(provider,worldId,a.baseline,config)};});
 return {version:1,contract:'HAB-C28-comparison',rows,matchedCausalExperiment:false,selection:null};
}
export function verifyHabitatExchange(provider,worldId,baseline,config,operations,record){
 const r=trialHabitatExchange(provider,worldId,baseline,config,operations);check(eq(r,record),'exchange evidence mismatch');return r;
}
export function exportHabitatEvidence(provider,worldId,baseline,config,operations,record){
 const r=verifyHabitatExchange(provider,worldId,baseline,config,operations,record);
 return {version:1,contract:'HAB-C28-evidence',worldId,initial:r.initial,final:r.final,journal:r.journal,refusal:r.refusal,personalEvidence:false,recipientReevaluationRequired:true,liveAdmission:null};
}
