// CONVERGENCE v1: read-only observation composition. Tick association is supplied by the host.
import {id,canonical,requireThat as check,jsonData} from '../core/validation.js';
import {RepresentationPopulation} from './representation-v1.js';
import {projectPhysicalWorld,projectRegionalPhysiology} from './physical-observation.js';
import {projectRegionalDamage,tissueDescriptors} from '../anatomy/textura.js';
const nat=n=>Number.isSafeInteger(n)&&n>=0,copy=structuredClone;
function stamp(x,world,tick){check(x?.worldId===world&&x.tick===tick,'CONVERGENCE source world/tick mismatch');}

// Explicit host associations; never infer identity from a body name, location or action.
function mechanicalBindings(frame,bindings){
 check(Array.isArray(bindings)&&bindings.length<=frame.organisms.length,'CONVERGENCE mechanics binding budget');
 const p=frame.environment;check(p&&p.observationSchemaVersion>=3,'CONVERGENCE mechanics observation unavailable');
 const organisms=new Map(frame.organisms.map(r=>[r.id,r])),actors=new Map(p.actors.map(r=>[r.id,r])),bodies=new Map(p.bodies.map(r=>[r.native.id,r])),seenOrganisms=new Set(),seenActors=new Set(),seenBodies=new Set();
 const result=[];
 for(const b of bindings){
  stamp(b,frame.worldId,frame.tick);check(b.physicalRevision===p.revision,'CONVERGENCE mechanics revision mismatch');
  const o=organisms.get(b.organismId),a=actors.get(b.actorId);check(o&&a&&!seenOrganisms.has(b.organismId)&&!seenActors.has(b.actorId),'CONVERGENCE mechanics identity');seenOrganisms.add(b.organismId);seenActors.add(b.actorId);
  const g=o.representation.kind==='human'?o.representation.geometry?.anatomy:o.representation.geometry?.graph;
  check(g&&Array.isArray(b.regions)&&b.regions.length<=g.regions.length,'CONVERGENCE mechanics region coverage');
  const allowed=new Set([a.mechanicalBodyId,...(a.segmentBodyIds??[])].filter(x=>x!==null)),regions=new Map(g.regions.map(r=>[r.id,r])),byBody=new Map(),seenRegions=new Set();
  for(const r of b.regions){const region=regions.get(r.regionId),body=bodies.get(r.bodyId);
   check(region&&region.attachment===r.attachmentId&&body&&allowed.has(r.bodyId)&&!seenRegions.has(r.regionId)&&!seenBodies.has(r.bodyId),'CONVERGENCE mechanics region binding');
   seenRegions.add(r.regionId);seenBodies.add(r.bodyId);byBody.set(r.bodyId,r.regionId);
  }
  const grips=p.grips.filter(g=>a.activeGripIds.includes(g.native.id)).map(g=>({gripId:g.native.id,groupId:g.groupId,manipulatorBodyId:g.native.a,manipulatorRegionId:byBody.get(g.native.a)??null,targetBodyId:g.native.b,anchorSegmentM:copy(g.segmentM),physicalAuthority:'HYDROS',carriedBodyId:null}));
  const targets=new Map();for(const grip of grips){const list=targets.get(grip.targetBodyId)??[];list.push(grip);targets.set(grip.targetBodyId,list);}
  result.push({organismId:b.organismId,actorId:b.actorId,physicalRevision:p.revision,regions:g.regions.map(r=>{const k=b.regions.find(x=>x.regionId===r.id);return {id:r.id,attachmentId:r.attachment,bodyId:k?.bodyId??null,physicalGeometry:k?copy(bodies.get(k.bodyId).geometry):null};}),grips,targets:[...targets].map(([bodyId,gs])=>({bodyId,gripIds:gs.map(g=>g.gripId),manipulatorBodyIds:[...new Set(gs.map(g=>g.manipulatorBodyId))].sort(),manipulatorRegionIds:[...new Set(gs.map(g=>g.manipulatorRegionId).filter(x=>x!==null))].sort(),carriedBodyId:null})),joints:p.joints===null?null:p.joints.filter(j=>allowed.has(j.native.a)&&allowed.has(j.native.b)).map(j=>({jointId:j.native.id,regionIds:[byBody.get(j.native.a)??null,byBody.get(j.native.b)??null],coordinate:copy(j.coordinate),axisWorld:copy(j.axisWorld),pointM:copy(j.pointM),anatomicalMotion:null})),bindingAuthority:'explicit-host-association-not-native-anatomical-proof',renderRigTransform:null});
 }
 return result;
}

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
 const frame={version:1,worldId:world,tick,clockAssociation:'host-stamped-observation-not-clock-equivalence',environment,environmentStatus:environment===null?'unavailable':'observed',organisms:upsert.map(a=>({id:a.id,representation:a,physiology:byId.get(a.id)??null})),coordinateFrames:{biological:'natura-world-when-present',physical:'hydros-world-meters',anatomy:'organism-local',crossFrameTransform:null},physicalEvaluation:'not-performed'};
 if(options.mechanicsBindings!==undefined)frame.mechanics=mechanicalBindings(frame,options.mechanicsBindings);
 return frame;
}
