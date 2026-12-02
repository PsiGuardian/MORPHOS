// ANGIOGENESIS C04: native-volume-backed conduit proposals, no admission or flow authority.
import {projectVascularia} from './vascularia.js';
import {projectPhysicalWorld} from '../projection/physical-observation.js';
import {id,fields} from '../core/validation.js';
const check=(x,m)=>{if(!x)throw Error('ANGIOGENESIS: '+m);};
const key=(...x)=>JSON.stringify(x);
const pos=x=>Number.isFinite(x)&&x>0;
const close=(a,b)=>Math.abs(a-b)<=1e-12+1e-8*Math.max(Math.abs(a),Math.abs(b));
export function proposeAngiogenesis(input){
 const v=projectVascularia(input),p=projectPhysicalWorld(input.worldId,input.observation);
 const actor=p.actors.find(x=>x.id===v.actorId),owned=new Set([actor.mechanicalBodyId,...actor.segmentBodyIds]);
 const regions=new Map(),children=new Map();
 check(input.graph.regions.length<=256,'region budget');
 for(const r of input.graph.regions){id(r.id);check(!regions.has(r.id),'duplicate region');regions.set(r.id,r);children.set(r.id,[]);}
 const top=[];for(const r of regions.values()){
  if(r.parent==null)top.push(r.id);else{check(regions.has(r.parent)&&r.parent!==r.id,'unknown parent');children.get(r.parent).push(r.id);}
 }
 const bound=new Map(v.roots.map(r=>[r.regionId,r])),seen=new Set(),active=new Set();
 function visit(regionId,depth){
  check(depth<=32&&!seen.has(regionId)&&!active.has(regionId),'cyclic or repeated hierarchy');
  active.add(regionId);const r=bound.get(regionId),nested=children.get(regionId).map(c=>visit(c,depth+1));
  active.delete(regionId);seen.add(regionId);
  const own=r?.volumeM3??null,complete=own!==null&&nested.every(c=>c.aggregateVolumeM3!==null);
  return {id:key(v.worldId,v.organismId,'region',regionId),regionId,ownCompartmentId:r?.id??null,ownVolumeM3:own,aggregateVolumeM3:complete?own+nested.reduce((n,c)=>n+c.aggregateVolumeM3,0):null,children:nested};
 }
 const hierarchy=top.map(r=>visit(r,0));check(seen.size===regions.size,'disconnected cycle');
 const used=new Set(v.roots.map(r=>r.slotId)),edgeUsed=new Set(),conduits=[];
 const requests=input.conduitBindings??[];check(Array.isArray(requests)&&requests.length<=64,'conduit budget');
 for(const b of requests){
  fields(b,['networkId','edgeId','slotId','lengthM']);id(b.slotId);
  const n=v.networks.find(x=>x.nativeNetworkId===b.networkId),e=n?.connections.find(x=>x.nativeEdgeId===b.edgeId);
  check(e&&!edgeUsed.has(e.id)&&!used.has(b.slotId)&&pos(b.lengthM),'edge, length or duplicated stock');
  const slot=p.slots.find(x=>x.native.id===b.slotId)?.native,body=p.bodies.find(x=>x.native.materialSlotId===b.slotId)?.native;
  check(slot&&body&&owned.has(body.id)&&slot.geometryModel==='reduced-column-volume'&&slot.porosity===0,'dedicated owned condensed stock');
  check(pos(slot.solidM3)&&pos(slot.liquidM3)&&close(slot.volumeM3,slot.solidM3+slot.liquidM3)&&slot.volumeM3<=slot.capacityM3+1e-12,'wall/lumen volumes');
  check(slot.materialStocks.every(s=>s.vapourG===0&&(!s.liquidG||(s.ref.id===n.constituent.id&&s.ref.revision===n.constituent.revision))),'native constituent');
  const innerRadiusM=Math.sqrt(slot.liquidM3/(Math.PI*b.lengthM)),outerRadiusM=Math.sqrt(slot.volumeM3/(Math.PI*b.lengthM));
  check(pos(innerRadiusM)&&pos(outerRadiusM)&&outerRadiusM>innerRadiusM&&close(Math.PI*b.lengthM*(outerRadiusM**2-innerRadiusM**2),slot.solidM3)&&close(Math.PI*b.lengthM*innerRadiusM**2,slot.liquidM3),'geometry arithmetic');
  used.add(b.slotId);edgeUsed.add(e.id);
  conduits.push({id:key(v.worldId,v.organismId,'conduit',b.networkId,b.edgeId),networkId:b.networkId,edgeId:b.edgeId,from:e.from,to:e.to,slotId:b.slotId,bodyId:body.id,wallVolumeM3:slot.solidM3,lumenVolumeM3:slot.liquidM3,geometry:{kind:'straight-hollow-cylinder',lengthM:b.lengthM,innerRadiusM,outerRadiusM},placement:null,status:'proposal-not-admitted'});
 }
 return {...v,contract:'ANG-C04',hierarchy,conduits,unfundedEdges:v.networks.flatMap(n=>n.connections.filter(e=>!edgeUsed.has(e.id)).map(e=>e.id)),status:'proposal-not-admitted'};
}
export function compareAngiogenesis(a,b){
 check(a?.contract==='ANG-C04'&&b?.contract==='ANG-C04'&&a.worldId===b.worldId&&a.organismId===b.organismId&&a.actorId===b.actorId&&b.physicalRevision>a.physicalRevision,'revision/scope');
 const old=new Map(a.conduits.map(c=>[c.id,c])),now=new Map(b.conduits.map(c=>[c.id,c]));
 const retained=[],added=[],removed=[];
 for(const c of b.conduits){const p=old.get(c.id);if(!p){added.push(c.id);continue;}
  check(p.slotId===c.slotId&&p.bodyId===c.bodyId&&p.from===c.from&&p.to===c.to,'explicit reconfiguration required');
  retained.push({id:c.id,wallDeltaM3:c.wallVolumeM3-p.wallVolumeM3,lumenDeltaM3:c.lumenVolumeM3-p.lumenVolumeM3,lengthDeltaM:c.geometry.lengthM-p.geometry.lengthM});
 }
 for(const c of a.conduits)if(!now.has(c.id))removed.push(c.id);
 return {version:1,fromRevision:a.physicalRevision,toRevision:b.physicalRevision,retained,added,removed,status:'geometric-difference-not-transfer-proof'};
}
