// HC-01: compare native anatomy with a same-revision PHYSICAL OBSERVATION v5.
// Renderer-neutral projection; raw mechanical anatomy is not a physiological graph.
import {projectPhysicalWorld} from './physical-observation.js';
import {id,jsonData,canonical,requireThat as requireValue} from '../core/validation.js';
const check=(x,m)=>requireValue(x,'HC-01: '+m);
const eq=(a,b)=>canonical(a)===canonical(b),copy=structuredClone;
const ids=x=>{check(Array.isArray(x)&&x.length<=512&&new Set(x).size===x.length,'identity coverage');x.forEach(id);return new Set(x);};
const sameSet=(a,b)=>a.size===b.size&&[...a].every(x=>b.has(x));
export function projectMechanicalAnatomy({worldId,physicalRevision,observation,anatomy,representation=null,bindings=[]}={}){
 check(observation?.schemaVersion===5&&observation.revision===physicalRevision,'physical revision');
 check(anatomy?.version===1&&Array.isArray(anatomy.bodies)&&Array.isArray(anatomy.joints),'native anatomy version');id(anatomy.actorId);
 const p=projectPhysicalWorld(worldId,observation),actor=p.actors.find(a=>a.id===anatomy.actorId);
 const bodyIds=ids(anatomy.bodyIds),jointIds=ids(anatomy.jointIds);
 check(actor&&actor.mechanicalBodyId===anatomy.primaryBodyId&&sameSet(bodyIds,ids([actor.mechanicalBodyId,...actor.segmentBodyIds])),'native actor scope');
 const bmap=new Map(p.bodies.map(b=>[b.native.id,b])),jmap=new Map(p.joints.map(j=>[j.native.id,j]));
 check(sameSet(bodyIds,ids(anatomy.bodies.map(b=>b.id)))&&sameSet(jointIds,ids(anatomy.joints.map(j=>j.id))),'descriptor coverage');
 const touching=p.joints.filter(j=>bodyIds.has(j.native.a)||bodyIds.has(j.native.b));
 check(touching.every(j=>bodyIds.has(j.native.a)&&bodyIds.has(j.native.b)&&j.native.ownerBody===anatomy.primaryBodyId)&&sameSet(jointIds,ids(touching.map(j=>j.native.id))),'joint scope');
 const bodies=anatomy.bodies.map(b=>{jsonData(b);const x=bmap.get(b.id);check(x&&eq(b.shape,x.native.shape)&&eq(b.positionM,x.native.positionM)&&eq(b.orientation,x.native.orientationWXYZ)&&b.massKg===x.native.massKg,'body observation mismatch');return {id:b.id,geometry:copy(x.geometry),massKg:b.massKg,native:copy(b)};});
 const joints=anatomy.joints.map(j=>{jsonData(j);const x=jmap.get(j.id);check(x&&['a','b','ownerBody','kind','anchorALocalM','anchorBLocalM'].every(k=>eq(j[k],x.native[k])),'joint observation mismatch');return {id:j.id,observation:copy(x),native:copy(j)};});
 const actuator=anatomy.actuator??null;if(actuator!==null){jsonData(actuator);check(actuator.body===anatomy.primaryBodyId,'actuator owner');}
 check(Array.isArray(bindings)&&bindings.length<=bodyIds.size,'binding budget');
 let regions=null,organismId=null;
 if(representation!==null){
  check(representation.worldId===worldId&&['human','animal'].includes(representation.kind),'representation scope');organismId=representation.id;
  const graph=representation.kind==='human'?representation.geometry?.anatomy:representation.geometry?.graph;
  check(Array.isArray(graph?.regions),'anatomical reference unavailable');
  const regionIds=new Set(),mapped=new Set();
  for(const b of bindings){const r=graph.regions.find(x=>x.id===b.regionId);check(r&&r.attachment===b.attachmentId&&bodyIds.has(b.bodyId)&&!regionIds.has(b.regionId)&&!mapped.has(b.bodyId),'explicit region binding');regionIds.add(b.regionId);mapped.add(b.bodyId);}
  regions=graph.regions.map(r=>({regionId:r.id,attachmentId:r.attachment,bodyId:bindings.find(x=>x.regionId===r.id)?.bodyId??null}));
 }else check(bindings.length===0,'bindings require representation');
 return {version:1,worldId,physicalRevision,actorId:anatomy.actorId,organismId,primaryBodyId:anatomy.primaryBodyId,bodies,joints,actuator:copy(actuator),actuatorWitness:'native-HC-01-not-independently-observed',regions,coordinateFrame:'hydros-world-metres',renderRigTransform:null,locomotionAuthority:'unchanged',associationAuthority:representation?'explicit-host-association':'unbound'};
}
