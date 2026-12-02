// CONVERGENCE v1: read-only observation composition. Tick association is supplied by the host.
import {id,canonical,requireThat as check,jsonData} from '../core/validation.js';
import {RepresentationPopulation} from './representation-v1.js';
import {projectPhysicalWorld,projectRegionalPhysiology} from './physical-observation.js';
import {projectRegionalDamage,tissueDescriptors} from '../anatomy/textura.js';
const nat=n=>Number.isSafeInteger(n)&&n>=0,copy=structuredClone;
function stamp(x,world,tick){check(x?.worldId===world&&x.tick===tick,'CONVERGENCE source world/tick mismatch');}
export function projectConvergenceFrame({view,physical=null,physiology=[]}={},options={}){
 const world=view?.worldId,tick=view?.tick;id(world);check(nat(tick)&&view.schema===1&&Array.isArray(view.organisms),'CONVERGENCE biological view');
 const population=new RepresentationPopulation({worldId:world,...options});const {upsert}=population.apply({view,delta:{schema:1,worldId:world,tick,fromTick:null,created:view.organisms,updated:[],removed:[]}});
 let environment=null;
 if(physical!==null){stamp(physical,world,tick);environment=projectPhysicalWorld(world,physical.observation);}
 check(Array.isArray(physiology)&&physiology.length<=upsert.length,'CONVERGENCE physiology coverage');
 const byId=new Map();
 for(const entry of physiology){
  stamp(entry,world,tick);const actor=population.get(entry.organismId);
  check(actor&&!byId.has(entry.organismId),'CONVERGENCE absent or duplicate organism');
  const g=actor.kind==='human'?actor.geometry?.anatomy:actor.geometry?.graph;
  check(g,'CONVERGENCE missing geometry');
  let regional=null,damage=null;
  if(entry.observation!=null){
   // Scope is a structured outer identity; the original observation uses short local region IDs.
   regional=projectRegionalPhysiology('regional',entry.observation,entry.transport??null);
   check(regional.species===g.species&&regional.regions.length===g.regions.length,'CONVERGENCE regional species/coverage');
   const native=new Map(regional.regions.map(r=>[r.id,r]));
   check(g.regions.every(r=>native.has(r.id)&&native.get(r.id).attachmentId===r.attachment),'CONVERGENCE region attachment mismatch');
   const edgeKey=(a,b)=>canonical([a,b].sort()),edges=new Set(g.edges.map(e=>edgeKey(e.from,e.to)));
   const seen=new Set();for(const e of regional.connections){const k=edgeKey(e.fromRegionId,e.toRegionId);check(edges.has(k)&&!seen.has(k),'CONVERGENCE regional topology mismatch');seen.add(k);}check(seen.size===edges.size,'CONVERGENCE regional topology coverage');
   regional={...regional,scope:entry.organismId,regions:regional.regions.map(r=>({...r,key:JSON.stringify([entry.organismId,r.id])}))};
  }else check(entry.transport==null,'CONVERGENCE transport without observation');
  if(entry.aetas!=null){const a=entry.aetas;jsonData(a);check(a.tick===tick&&a.organismKey===actor.kind+':'+actor.native.nativeId,'CONVERGENCE AETAS identity/tick');damage=projectRegionalDamage(g,a).damage;}
  const geometry=tissueDescriptors(g),native=new Map((regional?.regions??[]).map(r=>[r.id,r])),damages=new Map((damage??[]).map(r=>[r.id,r.damagePpm]));
  byId.set(entry.organismId,{regional,damage,regions:geometry.regions.map(r=>({id:r.id,attachment:r.attachment,geometry:r,native:native.get(r.id)??null,damagePpm:damages.get(r.id)??null})),geometryDeformation:null});
 }
 return {version:1,worldId:world,tick,clockAssociation:'host-stamped-observation-not-clock-equivalence',environment,environmentStatus:environment===null?'unavailable':'observed',organisms:upsert.map(a=>({id:a.id,representation:a,physiology:byId.get(a.id)??null})),coordinateFrames:{biological:'natura-world-when-present',physical:'hydros-world-meters',anatomy:'organism-local',crossFrameTransform:null},physicalEvaluation:'not-performed'};
}
