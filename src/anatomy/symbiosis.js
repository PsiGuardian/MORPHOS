// SYMBIOSIS C19 — receipt-backed exchange network, not an ecological decision policy.
import {initialRadiatio,advanceRadiatio} from './radiatio.js';
import {projectPhysicalTransition} from '../projection/physical-observation.js';
import {canonical,id,ref,fields} from '../core/validation.js';
const check=(x,m)=>{if(!x)throw Error('MORPHOS SYMBIOSIS: '+m);};
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b),order=(a,b)=>a<b?-1:a>b?1:0;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const add=(a,b)=>{check(nat(a)&&nat(b)&&nat(a+b),'counter capacity');return a+b;};
const idx=(a,k='id')=>new Map(a.map(r=>[r[k],r]));
const key=(...x)=>canonical(x);
function reserves(rows){
 check(Array.isArray(rows)&&rows.length<=128,'reserve budget');
 const seen=new Set();
 return rows.map(r=>{fields(r,['slotId','organismId']);id(r.slotId);id(r.organismId);check(!seen.has(r.slotId),'unique reserve attribution');seen.add(r.slotId);return cp(r);}).sort((a,b)=>order(a.slotId,b.slotId));
}
function verifyReserves(configuration,o,bindings){
 const slots=idx(o.slots),mapped=new Set(o.bodies.map(b=>b.materialSlotId)),bound=new Set(bindings.map(a=>a.organismId));
 for(const r of configuration)check(slots.has(r.slotId)&&!mapped.has(r.slotId)&&slots.get(r.slotId).kind!=='gas'&&bound.has(r.organismId),'reserve attribution requires observed living actor and nonbody slot');
}
function stocks(s){return new Map(s.materialStocks.flatMap(m=>['solid','liquid','vapour'].map(p=>[key(m.ref,p),BigInt(m[p+'G'])])));}
function witness(head,frame,result,command){
 const a=head.ecology.census.nativeHead.observation,b=frame.observation;
 check(eq(b,result.observation),'published observation mismatch');
 const t=projectPhysicalTransition(head.worldId,a,result);
 check(t.status==='committed'&&command?.id===t.receipt.id&&command.kind===t.receipt.kind&&command.expectedRevision===a.revision,'native command witness');
 if(command.kind!=='matter'||command.operation?.kind!=='transfer')return null;
 const c=command.operation,r=t.receipt.result,from=head.reserves.find(x=>x.slotId===c.from),to=head.reserves.find(x=>x.slotId===c.to);
 if(!from||!to||from.organismId===to.organismId)return null;
 check(eq(head.ecology.census.associations.filter(x=>x.retiredTick===null).map(x=>({organismId:x.organismId,actorId:x.actorId})).sort((a,b)=>order(a.organismId,b.organismId)),[...frame.associations].sort((a,b)=>order(a.organismId,b.organismId))),'exchange association continuity');
 const associations=idx(frame.associations,'organismId'),payer=[from,to].find(x=>associations.get(x.organismId)?.actorId===c.actor);
 check(payer&&r?.id===command.id&&r.kind==='transfer'&&r.from===c.from&&r.to===c.to&&r.grams===c.grams&&nat(c.grams)&&c.grams>0&&nat(r.workUJ)&&['solid','liquid'].includes(c.phase)&&nat(c.constituent)&&a.balances.constituents[c.constituent]&&a.physicalTimeS===b.physicalTimeS,'exchange receipt');
 const materialRef=a.balances.constituents[c.constituent].ref;ref(materialRef);const k=key(materialRef,c.phase);
 const x=idx(a.slots),y=idx(b.slots);
 check(x.size===y.size&&[...x.keys()].every(id=>y.has(id)),'slot continuity');
 for(const [id,s] of x){const p=stocks(s),q=stocks(y.get(id));
  for(const z of new Set([...p.keys(),...q.keys(),k])){
   const delta=z===k?(id===c.from?-c.grams:id===c.to?c.grams:0):0;
   check((q.get(z)??0n)-(p.get(z)??0n)===BigInt(delta),'exact material transfer');
  }
 }
 check(['bodies','links','joints','grips','assemblies'].every(k=>eq(a[k],b[k])),'unchanged mechanics');
 const actors=idx(a.actors),after=idx(b.actors);check(actors.size===after.size,'actor coverage');
 for(const [id,p] of actors){const q=after.get(id);check(q,'actor continuity');
  const {workRemainingUJ:w,...other}=p,{workRemainingUJ:v,...next}=q;
  check(eq(other,next)&&nat(w)&&nat(v)&&w-v===(id===c.actor?r.workUJ:0),'payer debit');
 }
 const {workRemainingUJ:aw,workSpentUJ:as,...ar}=a.balances,{workRemainingUJ:bw,workSpentUJ:bs,...br}=b.balances;
 check(eq(ar,br)&&[aw,as,bw,bs].every(nat)&&aw-bw===r.workUJ&&bs-as===r.workUJ,'world conservation');
 return {transactionId:command.id,revision:b.revision,from:from.organismId,to:to.organismId,payer:payer.organismId,fromSlotId:c.from,toSlotId:c.to,materialRef:cp(materialRef),phase:c.phase,grams:c.grams,handlingWorkUJ:r.workUJ,consent:null,biologicalCredit:null,benefit:null};
}
function network(exchanges){
 const m=new Map(),vertices=new Set(),payerDebits=new Map();
 for(const x of exchanges){
  vertices.add(x.from);vertices.add(x.to);
  const k=key(x.from,x.to,x.materialRef,x.phase),v=m.get(k)??{from:x.from,to:x.to,materialRef:cp(x.materialRef),phase:x.phase,grams:0,transactions:0};
  v.grams=add(v.grams,x.grams);v.transactions=add(v.transactions,1);m.set(k,v);
  payerDebits.set(x.payer,add(payerDebits.get(x.payer)??0,x.handlingWorkUJ));
 }
 const edges=[...m.values()],pairs=[];
 for(const a of [...vertices].sort(order))for(const b of [...vertices].sort(order))if(order(a,b)<0){
  const forward=edges.filter(x=>x.from===a&&x.to===b),reverse=edges.filter(x=>x.from===b&&x.to===a);
  if(forward.length||reverse.length)pairs.push({a,b,forward:cp(forward),reverse:cp(reverse),bidirectionalExchange:!!forward.length&&!!reverse.length,dependence:null,interactionOutcome:null});
 }
 return {vertices:[...vertices].sort(order),edges,pairs,payerDebits:[...payerDebits].sort(([a],[b])=>order(a,b)).map(([organismId,handlingWorkUJ])=>({organismId,handlingWorkUJ})),ecologicalClassification:null};
}
export function initialSymbiosis(worldId,configuration,attributions=[]){
 return {version:1,contract:'SYM-C19',worldId,ecology:initialRadiatio(worldId,configuration),reserves:reserves(attributions),exchanges:[],network:network([]),cochanges:[],observedTransactions:[]};
}
export function advanceSymbiosis(head,frame,transition=null){
 check(head?.version===1&&head.contract==='SYM-C19'&&head.ecology.worldId===head.worldId&&head.observedTransactions.length<128,'registry head');
 check(eq(reserves(head.reserves),head.reserves),'reserve normalization');
 const first=head.ecology.frames.length===0;
 if(first)check(transition===null,'initial observation has no transition');
 else{
  const prev=head.ecology.census.nativeHead.observation;
  if(frame.observation.revision!==prev.revision){
   check(transition&&frame.observation.revision===prev.revision+1,'consecutive physical receipt required');
  }else check(transition===null,'no new physical transaction');
 }
 const ecology=advanceRadiatio(head.ecology,frame);
 verifyReserves(head.reserves,frame.observation,frame.associations);
 const exchanges=cp(head.exchanges),transactions=cp(head.observedTransactions);
 if(transition){
  fields(transition,['command','result']);const {command,result}=transition;id(command.id);
  check(!transactions.includes(command.id),'duplicate transaction');
  const x=witness(head,frame,result,command);if(x)exchanges.push(x);
  transactions.push(command.id);
 }
 const cochanges=cp(head.cochanges),prev=head.ecology.frames.at(-1),now=ecology.frames.at(-1),rows=idx(now.rows,'organismId');
 if(prev){
  const prior=idx(prev.rows,'organismId'),tr=idx(ecology.trajectories.filter(t=>t.toBarrier===now.barrier),'organismId');
  for(const pair of network(exchanges).pairs){
   if(![pair.a,pair.b].every(k=>rows.has(k)&&prior.has(k)&&tr.has(k)))continue;
   cochanges.push({a:pair.a,b:pair.b,fromBarrier:prev.barrier,toBarrier:now.barrier,aMorphologyDelta:cp(tr.get(pair.a).morphologyDelta),bMorphologyDelta:cp(tr.get(pair.b).morphologyDelta),causalCoevolution:null});
  }
 }
 return {...cp(head),ecology,exchanges,network:network(exchanges),cochanges,observedTransactions:transactions};
}
export function replaySymbiosis(worldId,configuration,attributions,events){
 check(Array.isArray(events)&&events.length<=128,'history budget');let s=initialSymbiosis(worldId,configuration,attributions);
 for(const e of events){fields(e,['frame','transition']);s=advanceSymbiosis(s,e.frame,e.transition);}return s;
}
export function restoreSymbiosis(checkpoint,worldId,configuration,attributions,events){
 const r=replaySymbiosis(worldId,configuration,attributions,events);check(eq(r,checkpoint),'historical checkpoint mismatch');return r;
}
