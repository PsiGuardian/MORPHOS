// INTERIORA C02: geometric partition only; no native transport or deformation.
import {proposeCompartments} from './compartimenta.js';
const check=(x,m)=>{if(!x)throw Error('INTERIORA: '+m);};
const near=(a,b)=>Math.abs(a-b)<=1e-12+1e-8*Math.max(Math.abs(a),Math.abs(b));
const key=(world,region,phase)=>JSON.stringify([world,region,phase]);
const phases=['solid','liquid','unfilled-pore'];
export function proposeInteriora(input){
 const p=proposeCompartments(input);
 const roots=p.compartments.map(c=>{
  const rootId=key(p.worldId,c.id,'root'),base={id:rootId,regionId:c.id,attachmentId:c.attachmentId,slotId:c.slotId,bodyId:c.bodyId,materialStocks:structuredClone(c.materialStocks)};
  if(c.status==='volume-unavailable')return {...base,status:c.status,geometry:null,children:[],interfaces:[]};
  const volumes=[c.solidM3,c.liquidM3,c.unfilledPoreM3];
  if(c.geometry===null)return {...base,status:c.status,geometry:null,children:phases.map((phase,i)=>({id:key(p.worldId,c.id,phase),parentId:rootId,phase,volumeM3:volumes[i],geometry:null})),interfaces:[]};
  const size=c.geometry.sizeM,axis=size.indexOf(Math.max(...size)),area=size.filter((_,i)=>i!==axis).reduce((a,b)=>a*b,1);
  check(area>0&&Number.isFinite(area),'cross section');
  let offset=0;
  const children=phases.map((phase,i)=>{
   const volume=volumes[i],length=volume/area,start=offset;offset+=length;
   const minM=[0,0,0],maxM=[...size];minM[axis]=start;maxM[axis]=offset;
   check(Number.isFinite(offset)&&offset<=size[axis]+1e-12+size[axis]*1e-8,'containment');
   return {id:key(p.worldId,c.id,phase),parentId:rootId,phase,volumeM3:volume,geometry:volume===0?null:{kind:'box',minM,maxM}};
  });
  check(near(offset,size[axis]),'partition coverage');
  const positive=children.filter(x=>x.geometry),interfaces=[];
  for(let i=1;i<positive.length;i++){
   const a=positive[i-1],b=positive[i];check(near(a.geometry.maxM[axis],b.geometry.minM[axis]),'adjacency');
   interfaces.push({id:JSON.stringify([a.id,b.id]),from:a.id,to:b.id,axis,areaM2:area,status:'geometric-contact-only',nativeTransferId:null,flowM3ps:null,pressurePa:null});
  }
  return {...base,status:c.status,geometry:{kind:'box',minM:[0,0,0],maxM:[...size]},volumeM3:c.occupiedBulkM3,children,interfaces,frame:'proposal-local-metres'};
 });
 return {version:1,contract:'INT-C02',worldId:p.worldId,physicalRevision:p.physicalRevision,roots,unboundRegions:p.unboundRegions,physicalAuthority:'HYDROS',status:'proposal-not-admitted'};
}
export function compareInteriora(previous,next){
 check(previous?.contract==='INT-C02'&&next?.contract==='INT-C02'&&previous.worldId===next.worldId&&next.physicalRevision>previous.physicalRevision,'revision continuity');
 const old=new Map(previous.roots.map(r=>[r.id,r])),fresh=new Map(next.roots.map(r=>[r.id,r]));
 const retained=[],added=[],removed=[];
 for(const r of next.roots){
  const before=old.get(r.id);if(!before){added.push(r.id);continue;}
  check(before.slotId===r.slotId&&before.attachmentId===r.attachmentId&&before.bodyId===r.bodyId,'explicit binding migration required');
  retained.push({id:r.id,beforeM3:before.volumeM3??null,afterM3:r.volumeM3??null,deltaM3:before.volumeM3!==undefined&&r.volumeM3!==undefined?r.volumeM3-before.volumeM3:null});
 }
 for(const r of previous.roots)if(!fresh.has(r.id))removed.push(r.id);
 return {version:1,worldId:next.worldId,fromRevision:previous.physicalRevision,toRevision:next.physicalRevision,retained,added,removed,status:'observed-difference-not-transfer-proof'};
}
