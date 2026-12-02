// RADIATIO C18 — spatial/stock ecology of observed anatomy, not inferred niche or accessibility.
import {initialSpeciatio,advanceSpeciatio,compareExpressedMorphologies} from './speciatio.js';
import {canonical,id,ref,fields} from '../core/validation.js';
const check=(x,m)=>{if(!x)throw Error('MORPHOS RADIATIO: '+m);};
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b),order=(a,b)=>a<b?-1:a>b?1:0;
const finite=x=>typeof x==='number'&&Number.isFinite(x),nat=x=>Number.isSafeInteger(x)&&x>=0;
const v3=x=>Array.isArray(x)&&x.length===3&&x.every(finite);
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const index=(a,k='id')=>new Map(a.map(r=>[r[k],r]));
const sorted=a=>[...a].sort((a,b)=>order(a.id,b.id));
const cell=(position,size)=>{const a=position.map(x=>Math.floor(x/size));check(a.every(Number.isSafeInteger),'spatial index');return a;};
const key=a=>JSON.stringify(a);
function config(c){
 fields(c,['cellSizeM','neighborhoodM','includeAnimals','sites']);
 check(finite(c.cellSizeM)&&c.cellSizeM>0&&finite(c.neighborhoodM)&&c.neighborhoodM>=0&&typeof c.includeAnimals==='boolean'&&Array.isArray(c.sites)&&c.sites.length<=128,'ecological configuration');
 const ids=new Set(),stocks=new Set();
 for(const s of c.sites){
  fields(s,['id','slotId','materialRef','phase','kind']);id(s.id);id(s.slotId);id(s.kind);ref(s.materialRef);
  const k=canonical([s.slotId,s.materialRef,s.phase]);check(['solid','liquid'].includes(s.phase)&&!ids.has(s.id)&&!stocks.has(k),'unique resource stock');ids.add(s.id);stocks.add(k);
 }
 return {...cp(c),sites:sorted(c.sites)};
}
function resourceSnapshot(observation,sites,size){
 const slots=index(observation.slots),bodySlots=new Set(observation.bodies.map(b=>b.materialSlotId));
 return sites.map(s=>{
  const slot=slots.get(s.slotId);
  check(slot&&!bodySlots.has(s.slotId)&&slot.kind!=='gas'&&v3(slot.positionM),'declared environmental slot required');
  const material=slot.materialStocks.find(m=>eq(m.ref,s.materialRef)),grams=material?.[s.phase+'G']??0;
  check(nat(grams),'native stock');
  return {...cp(s),positionM:cp(slot.positionM),cell:cell(slot.positionM,size),grams,availability:'stock-not-acquisition'};
 });
}
function neighborhood(rows,radius){
 const edges=[],adj=rows.map(()=>[]);
 for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
  const distanceM=dist(rows[i].positionM,rows[j].positionM);check(finite(distanceM),'spatial distance');
  if(distanceM<=radius){adj[i].push(j);adj[j].push(i);edges.push({a:rows[i].organismId,b:rows[j].organismId,distanceM});}
 }
 const seen=new Set(),components=[];
 for(let i=0;i<rows.length;i++)if(!seen.has(i)){
  const q=[i],members=[];seen.add(i);
  while(q.length){const j=q.pop();members.push(rows[j].organismId);for(const k of adj[j])if(!seen.has(k)){seen.add(k);q.push(k);}}
  components.push({members:members.sort(order)});
 }
 return {radiusM:radius,edges,components,isolationInference:null};
}
function capacities(actor){
 const rows=(actor.metabolism?.vascularNetworks??[]).flatMap(n=>n.aeternitas?.regions??[]);
 // Native declared relative capacities only, not a measure of task performance.
 if(!rows.length)return null;
 check(rows.every(r=>nat(r.motorPPM)&&r.motorPPM<=1000000&&nat(r.vascularPPM)&&r.vascularPPM<=1000000),'capacity witness');
 return {regionsObserved:rows.length,minMotorPPM:Math.min(...rows.map(r=>r.motorPPM)),minVascularPPM:Math.min(...rows.map(r=>r.vascularPPM)),completeBodyCoverage:new Set(rows.map(r=>r.bodyId)).size===1+actor.segmentBodyIds.length&&[actor.mechanicalBodyId,...actor.segmentBodyIds].every(id=>rows.some(r=>r.bodyId===id))};
}
export function initialRadiatio(worldId,configuration){
 const c=config(configuration);
 return {version:1,contract:'RAD-C18',worldId,configuration:c,census:initialSpeciatio(worldId,{includeAnimals:c.includeAnimals}),frames:[],trajectories:[]};
}
export function advanceRadiatio(head,frame){
 check(head?.version===1&&head.contract==='RAD-C18'&&Array.isArray(head.frames)&&head.frames.length<128&&head.census?.worldId===head.worldId&&head.frames.length===head.census.frames.length,'registry head');
 const c=config(head.configuration),census=advanceSpeciatio(head.census,frame),native=census.frames.at(-1),o=frame.observation,actors=index(o.actors),bio=index(frame.view.organisms);
 check(eq(c,head.configuration),'configuration normalization');
 const resources=resourceSnapshot(o,c.sites,c.cellSizeM);
 const groupOf=new Map();
 for(const [i,g] of native.classification.groups.entries())for(const k of g.members)groupOf.set(k,i);
 const rows=native.rows.map(r=>{
  const actor=actors.get(r.actorId),b=bio.get(r.organismId);check(v3(actor.positionM)&&finite(actor.reachM)&&actor.reachM>=0,'native reach');
  return {...cp(r),kind:b.kind,nativeSpecies:b.species,cell:cell(r.positionM,c.cellSizeM),morphologyGroup:groupOf.get(r.organismId),
   resources:resources.map(s=>{const distanceM=dist(actor.positionM,s.positionM);check(finite(distanceM),'resource distance');return {siteId:s.id,distanceM,stockG:s.grams,withinReachCandidate:s.grams>0&&distanceM<=actor.reachM,accessibleG:null};}),
   capacity:capacities(actor),ecologicalNiche:null};
 });
 const cells=new Map();
 function bucket(v){const k=key(v);if(!cells.has(k))cells.set(k,{cell:cp(v),organisms:[],sites:[],groupCounts:[]});return cells.get(k);}
 for(const r of rows)bucket(r.cell).organisms.push(r.organismId);
 for(const r of resources)bucket(r.cell).sites.push(r.id);
 for(const b of cells.values()){
  const counts=new Map();
  for(const id of b.organisms){const g=groupOf.get(id);counts.set(g,(counts.get(g)??0)+1);}
  b.groupCounts=[...counts].sort((a,b)=>a[0]-b[0]).map(([group,count])=>({group,count}));
 }
 const populationByKind=['human',...(c.includeAnimals?['animal']:[])].map(kind=>{
  const living=frame.view.organisms.filter(r=>r.kind===kind),observed=rows.filter(r=>r.kind===kind);
  return {kind,living:living.length,observed:observed.length,unobserved:living.length-observed.length};
 });
 const ecological={barrier:native.barrier,tick:native.tick,physicalRevision:native.physicalRevision,physicalTimeS:native.physicalTimeS,rows,resources,cells:[...cells.values()].sort((a,b)=>order(key(a.cell),key(b.cell))),neighborhood:neighborhood(rows,c.neighborhoodM),populationByKind,nicheInference:null};
 const trajectories=cp(head.trajectories),prev=head.frames.at(-1),prior=index(prev?.rows??[],'organismId');
 if(prev){
  for(const r of rows){
   const b=prior.get(r.organismId);if(!b)continue;
   check(b.actorId===r.actorId,'actor continuity');
   const displacementM=dist(b.positionM,r.positionM),elapsedPhysicalS=ecological.physicalTimeS-prev.physicalTimeS;
   check(finite(displacementM)&&finite(elapsedPhysicalS)&&elapsedPhysicalS>=0,'trajectory witness');
   trajectories.push({organismId:r.organismId,fromBarrier:prev.barrier,toBarrier:ecological.barrier,elapsedPhysicalS,fromCell:cp(b.cell),toCell:cp(r.cell),displacementM,cellChanged:!eq(b.cell,r.cell),morphologyDelta:compareExpressedMorphologies(b.descriptor,r.descriptor),priorResources:cp(b.resources),laterResources:cp(r.resources),migrationInference:null});
  }
 }
 return {...cp(head),census,frames:[...cp(head.frames),ecological],trajectories};
}
// Descriptive Pearson over consecutive paired observations. Repeated individuals are not independent.
export function correlateRadiatio(head,siteId){
 check(head?.contract==='RAD-C18'&&head.configuration.sites.some(s=>s.id===siteId),'site scope');
 const pairs=head.trajectories.map(t=>{const s=t.priorResources.find(r=>r.siteId===siteId);check(s,'resource history');return {organismId:t.organismId,fromBarrier:t.fromBarrier,toBarrier:t.toBarrier,priorStockG:s.stockG,priorDistanceM:s.distanceM,extentChangeM:t.morphologyDelta.extentDistanceM};});
 const n=pairs.length;let coefficient=null;
 if(n>=3){
  const mx=pairs.reduce((s,p)=>s+p.priorDistanceM,0)/n,my=pairs.reduce((s,p)=>s+p.extentChangeM,0)/n;
  let xx=0,yy=0,xy=0;for(const p of pairs){const x=p.priorDistanceM-mx,y=p.extentChangeM-my;xx+=x*x;yy+=y*y;xy+=x*y;}
  if(xx>0&&yy>0&&[xx,yy,xy].every(finite))coefficient=Math.max(-1,Math.min(1,(xy/Math.sqrt(xx))/Math.sqrt(yy)));
 }
 return {siteId,pairs,sampleCount:n,distinctOrganisms:new Set(pairs.map(p=>p.organismId)).size,pearsonDistanceVsExtentChange:coefficient,causalInference:null,independentSamples:false};
}
export function replayRadiatio(worldId,configuration,frames){
 check(Array.isArray(frames)&&frames.length<=128,'history budget');let s=initialRadiatio(worldId,configuration);for(const f of frames)s=advanceRadiatio(s,f);return s;
}
export function restoreRadiatio(checkpoint,worldId,configuration,frames){
 const r=replayRadiatio(worldId,configuration,frames);check(eq(r,checkpoint),'historical checkpoint mismatch');return r;
}
