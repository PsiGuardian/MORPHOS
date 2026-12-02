// ZC-01: read-only projection of authoritative ledger and observed adjacent changes.
import {id,jsonData,requireThat as requireValue} from '../core/validation.js';
const check=(x,m)=>requireValue(x,'ZC-01: '+m);
const nat=x=>Number.isSafeInteger(x)&&x>=0,copy=structuredClone,eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),cmp=(a,b)=>a<b?-1:a>b?1:0;
const order=(a,b)=>a.tick-b.tick||cmp(a.organismId,b.organismId)||cmp(a.type,b.type);
const fields=['ageTicks','stage','growth','gestation','physiology'];
const qualified=(w,k,x)=>typeof x==='string'&&x.startsWith(w+':'+k+':')&&/^[1-9][0-9]*$/.test(x.slice(w.length+k.length+2))&&Number.isSafeInteger(Number(x.slice(w.length+k.length+2)));
const supported=(c,k)=>k==='human'?c.humanLineage:c.animalLineage;
function rows(view,w){
 check(view?.schema===1&&view.worldId===w&&nat(view.tick)&&Array.isArray(view.organisms)&&view.organisms.length<=10000,'representation boundary');
 const m=new Map();for(const r of view.organisms){jsonData(r);check(['human','animal'].includes(r.kind)&&qualified(w,r.kind,r.id)&&r.id===w+':'+r.kind+':'+r.nativeId&&typeof r.species==='string'&&!m.has(r.id),'representation identity');m.set(r.id,r);}
 return m;
}
function header(p,w,from,tick){check(p?.schema===1&&p.worldId===w&&p.afterTick===from&&p.tick===tick&&Array.isArray(p.events)&&p.events.length<=50000,'event cursor');}
function lifecycleEvent(e,w,from,tick,cap){
 jsonData(e);check(['founder','birth','death'].includes(e.type)&&['human','animal'].includes(e.kind)&&qualified(w,e.kind,e.organismId)&&supported(cap,e.kind)&&nat(e.tick)&&e.tick>from&&e.tick<=tick&&e.eventId===e.organismId+':'+e.type+':'+e.tick&&typeof e.species==='string'&&(e.kind!=='human'||e.species==='human'),'lifecycle event');
 if(e.type!=='death')check(Array.isArray(e.parents)&&e.parents.every(p=>qualified(w,e.kind,p))&&(e.type==='founder'?e.parents.length===0:e.parents.length>0),'parent identity');
}
function validateChanges(previous,view,now,packet,w){
 if(previous===null||view.tick!==previous.tick+1){check(packet===null,'changes unavailable outside adjacent observed ticks');return null;}
 if(packet===null)return null; // consumer may not have requested this optional read
 header(packet,w,previous.tick,view.tick);
 const prior=rows(previous,w),expected=[];
 for(const [key,r] of now){const old=prior.get(key);if(!old)continue;
  check(old.kind===r.kind&&old.species===r.species&&old.bornTick===r.bornTick,'surviving identity changed');
  const changes={};for(const k of fields)if(!eq(old[k],r[k]))changes[k]={before:copy(old[k]??null),after:copy(r[k]??null)};
  if(Object.keys(changes).length)expected.push({eventId:key+':biological-change:'+view.tick,type:'biological-change',organismId:key,kind:r.kind,species:r.species,tick:view.tick,fields:changes});
 }
 expected.sort((a,b)=>cmp(a.organismId,b.organismId));check(eq(packet.events,expected),'native observed changes disagree with adjacent representations');return copy(packet.events);
}
export class BiologicalEventProjection{
 #world;#previous=null;#cap=null;#events=[];#ledger=new Map();
 constructor({worldId}={}){id(worldId);this.#world=worldId;}
 get cursor(){return this.#previous?.tick??-1;}
 apply({view,lifecycle,changes=null}={}){
  const now=rows(view,this.#world),from=this.cursor;
  check(view.tick>=from,'clock regression');header(lifecycle,this.#world,from,view.tick);
  const c=lifecycle.capabilities;
  check(typeof c?.humanLineage==='boolean'&&typeof c?.animalLineage==='boolean'&&(!this.#cap||eq(this.#cap,c)),'lineage capability changed');
  check(this.#events.length+lifecycle.events.length<=50000,'history budget');
  const ledger=new Map(this.#ledger),updated=new Map(),eventIds=new Set();
  for(let i=0;i<lifecycle.events.length;i++){
   const e=lifecycle.events[i];lifecycleEvent(e,this.#world,from,view.tick,c);
   check(!eventIds.has(e.eventId)&&(i===0||order(lifecycle.events[i-1],e)<0),'duplicate or unordered event');eventIds.add(e.eventId);
   const item=updated.get(e.organismId)??copy(ledger.get(e.organismId)??{origin:null,death:null});
   const key=e.type==='death'?'death':'origin';check(item[key]===null,'duplicate lifecycle identity');item[key]=copy(e);updated.set(e.organismId,item);
  }
  for(const [key,item] of updated){check(item.origin&&(!item.death||item.death.tick>=item.origin.tick&&item.death.kind===item.origin.kind&&item.death.species===item.origin.species),'inconsistent lifecycle');ledger.set(key,item);}
  for(const [key,r] of now){if(supported(c,r.kind)){const a=ledger.get(key);check(a?.origin&&!a.death&&a.origin.tick===r.bornTick&&a.origin.species===r.species,'living identity disagrees with ledger');}}
  const prior=this.#previous?rows(this.#previous,this.#world):new Map();
  const observedChanges=validateChanges(this.#previous,view,now,changes,this.#world);
  const disappearances=[...prior.keys()].filter(k=>!now.has(k)).map(organismId=>({organismId,status:ledger.get(organismId)?.death?'confirmed-death':'absence-without-death-witness',death:copy(ledger.get(organismId)?.death??null)}));
  const result=copy({version:1,worldId:this.#world,afterTick:from,tick:view.tick,capabilities:c,events:lifecycle.events,observedChanges,disappearances,locomotionAuthority:'unchanged'});
  this.#previous=copy(view);this.#cap=copy(c);this.#events.push(...copy(lifecycle.events));this.#ledger=ledger;return result;
 }
 checkpoint(){return copy({version:1,worldId:this.#world,previousRepresentation:this.#previous,capabilities:this.#cap,events:this.#events});}
 static restore(s){
  check(s?.version===1,'checkpoint version');const p=new BiologicalEventProjection({worldId:s.worldId});
  if(s.previousRepresentation===null){check(s.capabilities===null&&Array.isArray(s.events)&&s.events.length===0,'empty checkpoint');return p;}
  p.apply({view:s.previousRepresentation,lifecycle:{schema:1,worldId:s.worldId,afterTick:-1,tick:s.previousRepresentation.tick,capabilities:s.capabilities,events:s.events}});return p;
 }
}
