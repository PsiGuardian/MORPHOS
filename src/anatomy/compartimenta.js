// COMPARTIMENTA C01: read-only geometry proposals, never physical admission.
import {projectPhysicalWorld} from '../projection/physical-observation.js';
import {id,requireThat as req} from '../core/validation.js';
const check=(x,m)=>req(x,'COMPARTIMENTA: '+m);
const finite=x=>Number.isFinite(x)&&x>=0;
const close=(a,b)=>Math.abs(a-b)<=1e-12+1e-8*Math.max(Math.abs(a),Math.abs(b));
export function proposeCompartments({worldId,observation,graph,bindings,expectedRevision}={}){
 id(worldId);
 check(observation?.schemaVersion===5&&observation.revision===expectedRevision,'native revision');
 const p=projectPhysicalWorld(worldId,observation);
 check(graph?.version===1&&Array.isArray(graph.regions)&&Array.isArray(bindings)&&bindings.length<=256,'anatomical input');
 const regions=new Map();for(const r of graph.regions){id(r.id);id(r.attachment);check(!regions.has(r.id),'duplicate region');regions.set(r.id,r);}
 const used=new Set(),mapped=new Set(),compartments=[];
 for(const b of bindings){
  const r=regions.get(b.regionId),s=p.slots.find(x=>x.native.id===b.slotId)?.native;
  check(r&&r.attachment===b.attachmentId&&s&&!used.has(s.id)&&!mapped.has(r.id),'unique region/stock binding');
  used.add(s.id);mapped.add(r.id);
  const base={id:r.id,attachmentId:r.attachment,slotId:s.id,bodyId:p.bodies.find(x=>x.native.materialSlotId===s.id)?.native.id??null,materialStocks:structuredClone(s.materialStocks)};
  if(s.geometryModel==='gas-volume-not-modeled'){compartments.push({...base,status:'volume-unavailable',gasVolumeM3:null,geometry:null});continue;}
  check(s.geometryModel==='reduced-column-volume'&&[s.solidM3,s.liquidM3,s.volumeM3,s.capacityM3,s.porosity].every(finite)&&s.porosity<1&&s.volumeM3<=s.capacityM3+1e-12,'native volume');
  const matrix=s.solidM3/(1-s.porosity),pore=matrix-s.solidM3,empty=Math.max(0,pore-s.liquidM3);
  check(close(s.volumeM3,s.solidM3+s.liquidM3+empty),'volume partition');
  const aspect=b.aspect;check(Array.isArray(aspect)&&aspect.length===3&&aspect.every(x=>Number.isFinite(x)&&x>0),'explicit 3D aspect');
  const unit=aspect.map(x=>x/Math.max(...aspect)),scale=Math.cbrt(s.volumeM3/(unit[0]*unit[1]*unit[2])),sizeM=unit.map(x=>x*scale);
  check(sizeM.every(finite)&&close(sizeM.reduce((a,x)=>a*x,1),s.volumeM3),'geometry volume');
  compartments.push({...base,status:'proposal-not-admitted',solidM3:s.solidM3,liquidM3:s.liquidM3,unfilledPoreM3:empty,gasVolumeM3:null,occupiedBulkM3:s.volumeM3,capacityM3:s.capacityM3,geometry:s.volumeM3===0?null:{kind:'box-envelope',sizeM},placement:null});
 }
 return {version:1,contract:'CMP-C01',worldId,physicalRevision:expectedRevision,compartments,unboundRegions:[...regions.keys()].filter(x=>!mapped.has(x)),physicalAuthority:'HYDROS',geometryAuthority:'proposal-only',physicalEvaluation:'not-performed'};
}
