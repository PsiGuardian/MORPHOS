// RENOVATIO C08: incremental observation of native material turnover.
import {projectHomeostasis,summarizeHomeostasis} from './homeostasis.js';
import {canonical,id,ref} from '../core/validation.js';
const check=(x,m)=>{if(!x)throw Error('MORPHOS RENOVATIO: '+m);};
const eq=(a,b)=>canonical(a)===canonical(b),copy=structuredClone;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const add=(a,b)=>{const n=a+b;check(nat(a)&&nat(b)&&nat(n),'counter capacity');return n;};
const phases=['solidG','liquidG','vapourG'];
const index=(rows,k='id')=>new Map(rows.map(r=>[r[k],r]));
const key=(r,phase)=>canonical([r,phase]);
const order=(a,b)=>a.key<b.key?-1:a.key>b.key?1:0;
function stock(slot){
 const m=new Map();for(const s of slot.materialStocks)for(const phase of phases)m.set(key(s.ref,phase),{ref:copy(s.ref),phase,grams:s[phase]});return m;
}
function frame(input,p){
 const slots=index(input.observation.slots);
 return p.anatomy.regions.map(r=>{
  const s=slots.get(r.slotId);check(s,'regional slot');return {id:r.id,bodyId:r.bodyId,slotId:r.slotId,attachmentId:r.attachmentId,stocks:[...stock(s)].map(([key,v])=>({key,...v})).sort(order)};
 });
}
function shapeVolume(s){return s.kind==='box'?8*s.halfM.reduce((a,b)=>a*b,1):s.kind==='sphere'?4*Math.PI*s.radiusM**3/3:NaN;}
const close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-12+1e-8*Math.max(Math.abs(a),Math.abs(b));
function verifiedTransfer(before,after,receipt,actorId){
 const repair=receipt.kind==='repair-tissue',t=repair?receipt.result?.transfer:receipt.result;
 if(!repair&&receipt.kind!=='transfer-body-material')return null;
 if(t?.actorId!==actorId)return null;
 check(t.contractVersion===1&&t.from!==t.to&&nat(t.grams)&&t.grams>0&&nat(t.workUJ)&&['solid','liquid'].includes(t.phase)&&['distribution','intake','excretion'].includes(t.purpose)&&t.physicalTimeDeltaS===0&&before.physicalTimeS===after.physicalTimeS,'transfer receipt');
 ref(t.constituent);id(t.from);id(t.to);
 const k=key(t.constituent,t.phase+'G'),a=index(before.slots),b=index(after.slots);
 check(a.size===b.size&&a.has(t.from)&&a.has(t.to)&&[...a.keys()].every(id=>b.has(id)),'slot continuity');
 for(const [id,s] of a){const x=stock(s),y=stock(b.get(id));
  for(const z of new Set([...x.keys(),...y.keys(),k])){
   const delta=z===k?(id===t.to?t.grams:id===t.from?-t.grams:0):0;
   check(BigInt(y.get(z)?.grams??0)-BigInt(x.get(z)?.grams??0)===BigInt(delta),'transfer stock witness');
  }
 }
 check(Array.isArray(t.changes)&&t.changes.length===2&&new Set(t.changes.map(c=>c.bodyId)).size===2,'remesh coverage');
 const ba=index(before.bodies),bb=index(after.bodies);
 for(const id of [t.from,t.to]){
  const c=t.changes.find(x=>x.bodyId===id),x=ba.get(id),y=bb.get(id);
  check(c&&x&&y&&x.materialSlotId===id&&y.materialSlotId===id&&c.massBeforeKg===x.massKg&&c.massAfterKg===y.massKg&&close(c.volumeBeforeM3,shapeVolume(x.shape))&&close(c.volumeAfterM3,shapeVolume(y.shape))&&close(y.massKg-x.massKg,(id===t.to?t.grams:-t.grams)/1000),'native remesh witness');
 }
 const owner=before.actors.find(a=>a.id===actorId),owned=new Set([owner.mechanicalBodyId,...owner.segmentBodyIds]);
 check(t.purpose==='distribution'?owned.has(t.from)&&owned.has(t.to):t.purpose==='intake'?!owned.has(t.from)&&owned.has(t.to):owned.has(t.from)&&!owned.has(t.to),'transfer ownership');
 const x=before.balances,y=after.balances;
 check(eq(x.constituents,y.constituents)&&x.heatUJ===y.heatUJ&&x.latentUJ===y.latentUJ,'world material witness');
 // Fuel conversion is a separate native contract; refuse until its energy witness is projected.
 check(t.energyConversion==null,'fuel conversion requires dedicated contract');
 const debit=BigInt(t.workUJ)+BigInt(repair?receipt.result.repairWorkUJ:0);
 check([x.workRemainingUJ,y.workRemainingUJ,x.workSpentUJ,y.workSpentUJ].every(nat)&&BigInt(x.workRemainingUJ)-BigInt(y.workRemainingUJ)===debit&&BigInt(y.workSpentUJ)-BigInt(x.workSpentUJ)===debit,'world work witness');
 return {key:k,from:t.from,to:t.to,grams:t.grams,kind:receipt.kind,purpose:t.purpose};
}
export function initialRenovatio(input){
 const current=projectHomeostasis(input);
 return {version:1,contract:'REN-C08',startRevision:current.physicalRevision,startTimeS:current.physicalTimeS,transitions:0,verifiedTransfers:0,current,regions:frame(input,current).map(r=>({...r,stocks:r.stocks.map(s=>({...s,initialG:s.grams,observedInG:0,observedOutG:0,verifiedInG:0,verifiedOutG:0})),peakDamage:current.regions.find(x=>x.id===r.id).damage})),capacityRestoration:'not-inferred'};
}
function attachmentFrame(o){return o.joints.map(j=>[j.id,j.a,j.b,j.ownerBody,j.kind,j.anchorALocalM,j.anchorBLocalM]);}
export function advanceRenovatio(checkpoint,beforeInput,result){
 check(checkpoint?.version===1&&checkpoint.contract==='REN-C08'&&nat(checkpoint.transitions)&&nat(checkpoint.verifiedTransfers),'checkpoint contract');
 const before=projectHomeostasis(beforeInput);
 check(eq(checkpoint.current,before),'checkpoint/native head mismatch');
 check(eq(attachmentFrame(beforeInput.observation),attachmentFrame(result.observation)),'explicit native attachment migration required');
 const w=summarizeHomeostasis(beforeInput,[result]),after=w.current;
 const nextInput={...beforeInput,observation:result.observation,expectedRevision:result.observation.revision};
 const t=verifiedTransfer(beforeInput.observation,result.observation,result.receipt,before.actorId);
 const old=index(checkpoint.regions),oldFrame=index(frame(beforeInput,before)),nextFrame=frame(nextInput,after);
 check(old.size===checkpoint.regions.length&&old.size===nextFrame.length,'region coverage');
 const regions=nextFrame.map(r=>{
  const prev=old.get(r.id),prior=oldFrame.get(r.id);
  check(prev&&prior&&prev.bodyId===r.bodyId&&prev.slotId===r.slotId&&prev.attachmentId===r.attachmentId,'regional identity');
  const a=index(prev.stocks,'key'),b=index(r.stocks,'key'),c=index(prior.stocks,'key');
  check(a.size===prev.stocks.length&&[...c.keys()].every(k=>a.has(k)),'stock history coverage');
  const stocks=[...new Set([...a.keys(),...b.keys()])].map(k=>{
   const x=a.get(k),y=b.get(k),z=c.get(k),sample=y??x;
   const grams=y?.grams??0,was=z?.grams??0,initialG=x?.initialG??0;
   check(nat(grams)&&nat(was)&&nat(initialG)&&(!x||x.grams===was),'stock head mismatch');
   const observedInG=add(x?.observedInG??0,Math.max(0,grams-was)),observedOutG=add(x?.observedOutG??0,Math.max(0,was-grams));
   const verifiedInG=add(x?.verifiedInG??0,t?.key===k&&t.to===r.slotId?t.grams:0),verifiedOutG=add(x?.verifiedOutG??0,t?.key===k&&t.from===r.slotId?t.grams:0);
   check(BigInt(initialG)+BigInt(observedInG)-BigInt(observedOutG)===BigInt(grams)&&verifiedInG<=observedInG&&verifiedOutG<=observedOutG,'turnover balance');
   return {key:k,ref:copy(sample.ref),phase:sample.phase,grams,initialG,observedInG,observedOutG,verifiedInG,verifiedOutG};
  }).sort(order);
  const damage=after.regions.find(x=>x.id===r.id).damage;
  return {...r,stocks,peakDamage:damage===null?null:Math.max(prev.peakDamage,damage)};
 });
 return {...checkpoint,transitions:add(checkpoint.transitions,1),verifiedTransfers:add(checkpoint.verifiedTransfers,t?1:0),current:after,regions,capacityRestoration:'not-inferred'};
}
// Full audit from original native history. Incremental head validation is not authentication of prior totals.
export function replayRenovatio(initialInput,results){
 check(Array.isArray(results),'native history');let c=initialRenovatio(initialInput),input=initialInput;
 for(const r of results){c=advanceRenovatio(c,input,r);input={...input,observation:r.observation,expectedRevision:r.observation.revision};}
 return c;
}
export function restoreRenovatio(checkpoint,initialInput,results){
 const c=replayRenovatio(initialInput,results);check(eq(c,checkpoint),'historical checkpoint mismatch');return c;
}
