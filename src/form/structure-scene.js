// STRUCTURA v1: renderer-neutral committed scene, no independent physical state.
import {projectPhysicalWorld,projectPhysicalTransition} from '../projection/physical-observation.js';
import {canonical,requireThat as check} from '../core/validation.js';
const copy=structuredClone,eq=(a,b)=>canonical(a)===canonical(b),finite=x=>typeof x==='number'&&Number.isFinite(x);
const key=(scope,kind,id)=>JSON.stringify([scope,kind,id]);
function freeze(v){if(v&&typeof v==='object'&&!Object.isFrozen(v)){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;}
function fromProjection(p){
 const scope=p.scope,bodySlots=new Set(p.bodies.map(b=>b.native.materialSlotId).filter(x=>x!==null));
 const bodies=p.bodies.map(b=>({key:key(scope,'body',b.native.id),kind:'solid',nativeId:b.native.id,geometry:b.geometry,materialStocks:b.native.materialStocks,materialSlotId:b.native.materialSlotId,geometryAuthority:'HYDROS',fixed:b.native.fixed,massKg:b.native.massKg,velocityMps:b.native.velocityMps??null}));
 const slots=p.slots.map(({native:s})=>{
  check(['bed','vessel','bulk','gas'].includes(s.kind)&&finite(s.areaM2)&&s.areaM2>0&&finite(s.volumeM3)&&s.volumeM3>=0&&finite(s.heightM)&&s.heightM>=0&&finite(s.capacityM3)&&s.capacityM3>=0&&Math.abs(s.heightM*s.areaM2-s.volumeM3)<=1e-9*Math.max(1,s.volumeM3),'STRUCTURA reduced column');
  const bound=bodySlots.has(s.id),gas=s.geometryModel==='gas-volume-not-modeled';check(gas===(s.kind==='gas'),'STRUCTURA slot model');
  return {key:key(scope,'slot',s.id),kind:'material-slot',nativeId:s.id,slotKind:s.kind,materialStocks:s.materialStocks,native:s,representation:bound?'body-stock-metadata':gas?'gas-stock-only':'column-height-indicator',column:gas||bound?null:{baseM:s.positionM,topM:[s.positionM[0],s.positionM[1]+s.heightM,s.positionM[2]],areaM2:s.areaM2,volumeM3:s.volumeM3,heightM:s.heightM,model:'reduced-column-not-footprint'},terrainMesh:null,vesselMesh:null};
 });
 const links=p.links.map(({native:l})=>({key:key(scope,'link',l.id),kind:'axial-link',nativeId:l.id,bodyKeys:[key(scope,'body',l.a),key(scope,'body',l.b)],status:l.broken?'broken':'active',segmentM:l.broken?null:[l.anchorAWorldM,l.anchorBWorldM],native:l,surfaceAnchor:null,mechanicalRigidity:null}));
 const components=p.assemblies.map(a=>({key:key(scope,'component',a.bodyIds.slice().sort()),kind:'connected-component',bodyKeys:a.bodyIds.map(i=>key(scope,'body',i)),linkKeys:a.linkIds.map(i=>key(scope,'link',i)),rigidAssembly:false,architectureType:null,mechanicalStability:null}));
 return {version:1,scope,observationSchemaVersion:p.observationSchemaVersion??1,revision:p.revision,...(p.observationSchemaVersion>=3?{grips:p.grips,joints:p.joints,actors:p.actors}:{}),physicalTimeS:p.physicalTimeS,coordinateFrame:'hydros-world-meters',bodies,slots,links,components,contacts:p.contacts,balances:p.balances,unavailable:p.unavailable,terrainMesh:null,architectureCatalog:null,collapseEvent:null};
}
export function projectStructureScene(scope,observation){return freeze(fromProjection(projectPhysicalWorld(scope,observation)));}
function diff(a,b){const x=new Map(a.map(r=>[r.key,r])),y=new Map(b.map(r=>[r.key,r]));return {upsert:b.filter(r=>!x.has(r.key)||!eq(x.get(r.key),r)),remove:a.filter(r=>!y.has(r.key)).map(r=>r.key)};}
function grams(s){return new Map((s?.materialStocks??[]).map(r=>[canonical(r.ref),r]));}
function stockChanges(changes){return changes.map(c=>{
 const a=grams(c.before),b=grams(c.after),refs=[...new Set([...a.keys(),...b.keys()])].sort(),differenceG=refs.map(k=>({ref:JSON.parse(k),...Object.fromEntries(['solidG','liquidG','vapourG'].map(p=>[p,(b.get(k)?.[p]??0)-(a.get(k)?.[p]??0)]))})).filter(r=>r.solidG||r.liquidG||r.vapourG);
 return {slotId:c.id,before:c.before,after:c.after,differenceG,heightChangeM:c.before&&c.after&&c.before.geometryModel==='reduced-column-volume'&&c.after.geometryModel==='reduced-column-volume'?c.after.heightM-c.before.heightM:null,volumeChangeM3:c.before&&c.after&&c.before.geometryModel==='reduced-column-volume'&&c.after.geometryModel==='reduced-column-volume'?c.after.volumeM3-c.before.volumeM3:null};
 });}
export function projectStructureTransition(scope,previous,result){
 const old=projectStructureScene(scope,previous),transition=projectPhysicalTransition(scope,previous,result),frame=freeze(fromProjection(transition.projection)),changes=Object.fromEntries(['bodies','slots','links','components',...(frame.observationSchemaVersion>=3?['grips']:[]),...(frame.observationSchemaVersion===5?['joints']:[])].map(k=>[k,diff(old[k],frame[k])]));
 const d=transition.delta,r=transition.receipt;
 const broken=d===null?[]:d.links.filter(c=>c.before?.broken===false&&c.after?.broken===true).map(c=>({linkId:c.id,bodyIds:[c.after.a,c.after.b],cause:r.kind==='detach'?'explicit-detachment':r.kind==='advance'?'native-advance-link-break':'unknown',nativeReceiptId:r.id??null}));
 return freeze({version:1,scope,status:transition.status,fromRevision:old.revision,toRevision:frame.revision,receipt:r,frame,changes,materialChanges:d===null?[]:stockChanges(d.slots),linkBreaks:broken,contacts:frame.contacts,collapseEvent:null});
}
// Receives only a packet already committed by COUPLING. Failed projection preserves the last scene.
export class StructureScene{
 #scope;#observation;#frame;
 constructor(scope,observation){this.#scope=scope;this.reset(observation);}
 reset(observation){const o=copy(observation),f=projectStructureScene(this.#scope,o);this.#observation=o;this.#frame=f;return f;}
 snapshot(){return this.#frame;}
 acceptCommitted(packet){
  check(packet&&['committed','retry'].includes(packet.status),'STRUCTURA committed packet');
  const observation=copy(packet.observation),result={observation,receipt:copy(packet.receipt),delta:copy(packet.delta),retry:packet.status==='retry',observationStatus:packet.status==='retry'?'retry-no-new-delta':'committed'};
  const next=projectStructureTransition(this.#scope,this.#observation,result);this.#observation=observation;this.#frame=next.frame;return next;
 }
}
