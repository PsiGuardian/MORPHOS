// Native REPRESENTATION v1 consumer. No ZETA, HYDROS or renderer dependency.
import {jsonData,id,canonical,requireThat as check} from '../core/validation.js';
import {createHumanProjection} from './convergence.js';
import {animalAssetProjection} from '../anatomy/natura.js';
import {animalMorphologyProjection} from '../anatomy/natura-morphology.js';
const nat=n=>Number.isSafeInteger(n)&&n>=0,eq=(a,b)=>canonical(a)===canonical(b),copy=structuredClone;
function freeze(v){if(v&&typeof v==='object'&&!Object.isFrozen(v)){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;}
function options(o){check([1,2].includes(o.visualAlgorithm)&&[1,2].includes(o.animalVisualAlgorithm)&&['near','mid','far'].includes(o.lod),'REPRESENTATION explicit visual algorithm/LOD');}
function pregnancy(g,t){
 if(g===null||g===undefined)return null;
 check(typeof g.active==='boolean','REPRESENTATION gestation status');
 if(!g.active)return 0;
 check(nat(g.dueTick)&&g.dueTick>t,'REPRESENTATION gestation due');
 if(g.conceivedTick===null){check(g.progress===null&&g.elapsedTicks===null&&g.totalTicks===null,'REPRESENTATION unknown gestation');return null;}
 check(nat(g.conceivedTick)&&g.conceivedTick<=t&&g.conceivedTick<g.dueTick&&g.elapsedTicks===t-g.conceivedTick&&g.totalTicks===g.dueTick-g.conceivedTick&&g.progress===g.elapsedTicks/g.totalTicks,'REPRESENTATION gestation ticks');
 return g.progress;
}
function row(world,t,r){
 jsonData(r);check(['human','animal'].includes(r.kind)&&nat(r.nativeId)&&r.nativeId>0&&r.id===world+':'+r.kind+':'+r.nativeId&&typeof r.species==='string'&&nat(r.ageTicks),'REPRESENTATION qualified identity');
 check(r.sex===null||['male','female'].includes(r.sex),'REPRESENTATION sex');
 check(r.growth===null||Number.isFinite(r.growth)&&r.growth>0&&r.growth<=1,'REPRESENTATION growth');
 check(r.inheritedMorphology===null,'REPRESENTATION unsupported inheritance contract');
 check(r.body&&r.body.executionStatus==='unknown'&&['posture','manipulation','objectRefs','targetPosition'].every(k=>r.body[k]===null),'REPRESENTATION unsupported execution contract');
 const p=r.body.position;
 check(p===null||p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&(!Object.hasOwn(p,'y')||Number.isFinite(p.y))&&r.body.positionFrame==='natura-world','REPRESENTATION position');
 check(r.physiology&&typeof r.physiology==='object'&&!Array.isArray(r.physiology),'REPRESENTATION physiology');
 const progress=pregnancy(r.gestation,t);
 if(r.gestation?.active)check(r.sex==='female'&&typeof r.gestation.father==='string'&&r.gestation.father.startsWith(world+':'+r.kind+':'),'REPRESENTATION gestation identity');
 if(r.kind==='human')check(r.species==='human'&&[null,'juvenile','adult','elder'].includes(r.stage),'REPRESENTATION human profile');
 return progress;
}
function input(r,progress,o){
 if(r.kind==='human'){
  const identity={agentId:r.nativeId,sex:r.sex??'unknown',stage:r.stage??'unknown',growth:r.growth,visualAlgorithm:o.visualAlgorithm};
  const physiology={version:1,gestationProgress:progress,...Object.fromEntries(['health','hydration','rest','satiety','energy'].map(k=>[k,r.physiology[k]??null]))};
  return {version:1,identity,physiology,action:{action:'idle'},lod:o.lod};
 }
 return {species:r.species,agentId:r.nativeId,growth:r.growth,pose:{action:'rest',localized:true,airborne:false},...(o.animalVisualAlgorithm===2?{sex:r.sex,gestationProgress:progress}:{})};
}
function project(world,t,r,o,old){
 const progress=row(world,t,r),request=input(r,progress,o),key=canonical(request);
 let geometry=old?.geometry,keyOld=old?.geometryKey;
 if(keyOld!==key)geometry=r.kind==='human'?createHumanProjection(request):['mammoth','wolf','bird','fish'].includes(r.species)?(o.animalVisualAlgorithm===2?animalMorphologyProjection(request):animalAssetProjection(request)):null;
 const p=r.body.position;
 return freeze({version:1,id:r.id,worldId:world,kind:r.kind,native:copy(r),gestationProgress:progress,geometryKey:key,geometry,geometryStatus:geometry===null?'unsupported-species':'available',geometryFrame:'organism-local',positionObservation:copy(p),positionFrame:r.body.positionFrame,placement:p!==null&&Object.hasOwn(p,'y')?{position:[p.x,p.y,p.z],orientation:null}:null,poseStatus:'neutral-visual-reference-not-execution',physicalEvaluation:'not-performed'});
}
// Explicit single-world consumer. Full roster validates the delta, only changed rows are projected.
export class RepresentationPopulation{
 #world;#options;#records=new Map();#tick=null;#limit;
 constructor({worldId,visualAlgorithm,animalVisualAlgorithm=1,lod='near',maxOrganisms=10000}={}){
  id(worldId);options({visualAlgorithm,animalVisualAlgorithm,lod});check(nat(maxOrganisms)&&maxOrganisms>=1&&maxOrganisms<=10000,'REPRESENTATION population budget');this.#world=worldId;this.#options={visualAlgorithm,lod,animalVisualAlgorithm};this.#limit=maxOrganisms;
 }
 get(id){return this.#records.get(id)??null;}
 visualCheckpoint(){return {version:1,worldId:this.#world,...this.#options};}
 reset(){this.#records.clear();this.#tick=null;}
 apply({view,delta}={}){
  check(view?.schema===1&&view.worldId===this.#world&&nat(view.tick)&&Array.isArray(view.organisms)&&view.organisms.length<=this.#limit,'REPRESENTATION view');
  check(delta?.schema===1&&delta.worldId===this.#world&&delta.tick===view.tick&&delta.fromTick===this.#tick&&(this.#tick===null||view.tick>=this.#tick),'REPRESENTATION delta revision');
  check(['created','updated','removed'].every(k=>Array.isArray(delta[k])&&delta[k].length<=this.#limit),'REPRESENTATION delta arrays');
  const nextRows=new Map(),created=[],updated=[],removed=[];
  for(const r of view.organisms){check(r&&typeof r.id==='string'&&!nextRows.has(r.id),'REPRESENTATION duplicate ID');nextRows.set(r.id,r);const old=this.#records.get(r.id);if(!old)created.push(r);else if(!eq(old.native,r))updated.push(r);else if(r.gestation?.active)pregnancy(r.gestation,view.tick);}
  for(const k of this.#records.keys())if(!nextRows.has(k))removed.push(k);
  check(eq(created,delta.created)&&eq(updated,delta.updated)&&eq(removed,delta.removed),'REPRESENTATION delta differs from view');
  const staged=new Map(),upsert=[];let geometryBuilds=0,reusedGeometry=0;
  for(const r of [...created,...updated]){const old=this.#records.get(r.id),value=project(this.#world,view.tick,r,this.#options,old);if(old&&old.geometry===value.geometry)reusedGeometry++;else geometryBuilds++;staged.set(r.id,value);upsert.push(value);}
  // All validation and geometry construction completed before publishing any change.
  this.#records=new Map([...nextRows.keys()].map(k=>[k,staged.get(k)??this.#records.get(k)]));
  const fromTick=this.#tick;this.#tick=view.tick;
  return {version:1,worldId:this.#world,fromTick,tick:view.tick,upsert,remove:removed,stats:{organisms:this.#records.size,geometryBuilds,reusedGeometry,unchanged:this.#records.size-upsert.length}};
 }
}
