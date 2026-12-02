// ONTOGENESIS C01 geometry proposal only. No mass, placement or controller authority.
import {id,fields,jsonData,requireThat as req} from '../core/validation.js';
const check=(x,m)=>req(x,'ONTOGENESIS: '+m);
const positive=x=>Number.isFinite(x)&&x>0, nonnegative=x=>Number.isFinite(x)&&x>=0;
const copy=structuredClone;
export function proposeAnatomyAdmission({graph,actorId,primaryRegionId,segments,joints}={}){
 id(actorId);id(primaryRegionId);
 check(graph?.version===1&&Array.isArray(graph.regions)&&graph.regions.length<=256,'anatomical graph');
 check(Array.isArray(segments)&&segments.length>=1&&segments.length<=32&&Array.isArray(joints)&&joints.length<=32,'proposal budget');
 const refs=new Map();for(const r of graph.regions){id(r.id);id(r.attachment);check(!refs.has(r.id),'duplicate region');refs.set(r.id,r);}
 const byRegion=new Map(),used=new Set();
 const bodies=segments.map(s=>{
  fields(s,['regionId','attachmentId','stockId','solidVolumeM3','shapeKind'],['aspect','orientation','friction','restitution']);id(s.stockId);
  const r=refs.get(s.regionId);check(r&&r.attachment===s.attachmentId&&!byRegion.has(r.id)&&!used.has(s.stockId)&&positive(s.solidVolumeM3),'region/stock association');
  check(['box','sphere'].includes(s.shapeKind),'supported proposal primitive');
  let shape;
  if(s.shapeKind==='box'){
   const aspect=s.aspect??r.size;check(Array.isArray(aspect)&&aspect.length===3&&aspect.every(positive),'positive aspect required (planar reference needs explicit thickness ratio)');
   const unit=aspect.map(x=>x/Math.max(...aspect)),factor=Math.cbrt(s.solidVolumeM3/(unit[0]*unit[1]*unit[2]));
   const halfM=unit.map(x=>x*factor/2);check(halfM.every(positive),'shape arithmetic');shape={kind:'box',halfM};
  }else{check(s.aspect===undefined,'sphere aspect unsupported');const radiusM=Math.cbrt(s.solidVolumeM3*3/(4*Math.PI));check(positive(radiusM),'shape arithmetic');shape={kind:'sphere',radiusM};}
  const out={id:s.stockId,shape};
  if(s.orientation!==undefined){check(Array.isArray(s.orientation)&&s.orientation.length===4&&s.orientation.every(Number.isFinite)&&Math.abs(Math.hypot(...s.orientation)-1)<1e-7,'orientation WXYZ');out.orientation=copy(s.orientation);}
  for(const k of ['friction','restitution'])if(s[k]!==undefined){check(nonnegative(s[k])&&s[k]<=1,'surface parameter');out[k]=s[k];}
  byRegion.set(r.id,s.stockId);used.add(s.stockId);
  return {regionId:r.id,attachmentId:r.attachment,stockId:s.stockId,solidVolumeM3:s.solidVolumeM3,segment:out};
 });
 check(byRegion.has(primaryRegionId),'primary region absent');const jointIds=new Set(),pairs=new Set();
 const connections=joints.map(j=>{
  fields(j,['id','fromRegionId','toRegionId','maxGapM','maxForceN','maxTorqueNm']);id(j.id);
  const a=byRegion.get(j.fromRegionId),b=byRegion.get(j.toRegionId),key=JSON.stringify([a,b].sort());
  check(a&&b&&a!==b&&!jointIds.has(j.id)&&!pairs.has(key)&&positive(j.maxGapM)&&j.maxGapM>=1e-5&&j.maxGapM<=.05&&nonnegative(j.maxForceN)&&nonnegative(j.maxTorqueNm),'joint proposal');
  jointIds.add(j.id);pairs.add(key);
  return {id:j.id,a,b,kind:'ball',contactIndex:'centroid',maxGapM:j.maxGapM,maxForceN:j.maxForceN,maxTorqueNm:j.maxTorqueNm};
 });
 const primaryBodyId=byRegion.get(primaryRegionId),connected=new Set([primaryBodyId]);for(let i=0;i<bodies.length;i++)for(const j of connections){if(connected.has(j.a))connected.add(j.b);if(connected.has(j.b))connected.add(j.a);}
 check(connected.size===bodies.length,'disconnected proposal');
 const result={version:1,contract:'ONT-C01',status:'proposal-not-admitted',actorId,primaryBodyId,segments:bodies,joints:connections,controller:null,placementAuthority:'native-stock-position',massAuthority:'HYDROS',physicalEvaluation:'not-performed'};
 jsonData(result);return result;
}
