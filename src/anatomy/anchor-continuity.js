// Read-only witness of conservative native migration of an existing joint.
import {canonical} from '../core/validation.js';
const eq=(a,b)=>canonical(a)===canonical(b),check=(x,m)=>{if(!x)throw Error('MORPHOS anchor continuity: '+m);};
const v=x=>Array.isArray(x)&&x.length===3&&x.every(Number.isFinite);
const sub=(a,b)=>a.map((x,i)=>x-b[i]),norm=x=>Math.hypot(...x);
const near=(a,b)=>v(a)&&v(b)&&norm(sub(a,b))<=1e-10;
const scope=j=>[j.id,j.a,j.b,j.ownerBody,j.kind];
const loc=j=>[j.anchorALocalM,j.anchorBLocalM];
const world=j=>[j.anchorAWorldM,j.anchorBWorldM];
export function verifyAnchorContinuity(before,after,receipt,actorId){
 const a=before.joints,b=after.joints,old=new Map(a.map(j=>[j.id,j])),now=new Map(b.map(j=>[j.id,j]));
 check(old.size===a.length&&now.size===b.length&&a.length===b.length&&a.every(j=>now.has(j.id)&&eq(scope(j),scope(now.get(j.id)))),'joint identity');
 const t=receipt.kind==='repair-tissue'?receipt.result?.transfer:receipt.result;
 const eligible=['repair-tissue','transfer-body-material'].includes(receipt.kind)&&t?.actorId===actorId;
 const witnesses=eligible?(t.jointChanges??[]):[];
 check(Array.isArray(witnesses)&&new Set(witnesses.map(w=>w.jointId)).size===witnesses.length,'unique joint witnesses');
 const migrations=witnesses.filter(w=>w.migration),records=[];
 const actor=before.actors.find(x=>x.id===actorId);
 for(const j of a){
  const n=now.get(j.id),w=migrations.find(x=>x.jointId===j.id);
  if(!w){check(eq(loc(j),loc(n)),'explicit native attachment migration required');continue;}
  check(eligible&&actor&&j.ownerBody===actor.mechanicalBodyId&&(j.a===t.from||j.a===t.to||j.b===t.from||j.b===t.to)&&t.physicalTimeDeltaS===0&&before.physicalTimeS===after.physicalTimeS&&Number.isFinite(t.mechanicalEnergyChangeJ)&&Math.abs(t.mechanicalEnergyChangeJ)<=1e-8,'migration scope');
  const m=w.migration,d=m.worldDisplacementM;
  check(eq(loc(j),loc(m.before))&&near(j.anchorAWorldM,m.before.anchorAWorldM)&&near(j.anchorBWorldM,m.before.anchorBWorldM)&&eq(loc(n),loc(w))&&near(n.anchorAWorldM,w.anchorAWorldM)&&near(n.anchorBWorldM,w.anchorBWorldM),'migration anchors');
  check(v(d)&&norm(d)<=.05+1e-12&&near(sub(n.anchorAWorldM,j.anchorAWorldM),d)&&near(sub(n.anchorBWorldM,j.anchorBWorldM),d),'equal world displacement');
  check(['min','max','maxMotorEffort'].every(k=>(j[k]??null)===(n[k]??null)),'simultaneous limit migration unsupported');
  records.push({jointId:j.id,before:{local:loc(j),world:world(j)},after:{local:loc(n),world:world(n)},worldDisplacementM:d});
 }
 check(records.length===migrations.length,'unknown migration witness');return structuredClone(records);
}
