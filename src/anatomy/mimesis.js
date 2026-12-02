// MIMESIS C21: observation-derived hypotheses, never physical construction or actuation.
import {describeObservedComposition,compareObservedCompositions} from '../form/compositio.js';
import {compileShape} from '../geometry/compiler.js';
import {measureConvexCell,fragmentConvexCell,convexCellMesh,convexCellFromPart,remapConvexAttachments} from '../form/convex-cells.js';
import {projectPhysicalTransition} from '../projection/physical-observation.js';
import {composeGestureSequence,sampleGestureSequence,bindGestureTargets} from './gestus.js';
import {matrix,transform,point,norm,sub} from '../core/math.js';
import {id,ref,fields,number,canonical} from '../core/validation.js';
const check=(x,m)=>{if(!x)throw Error('MORPHOS MIMESIS: '+m);};
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b),order=(a,b)=>a<b?-1:a>b?1:0;
const close=(a,b)=>Math.abs(a-b)<=1e-8*Math.max(Math.abs(a),Math.abs(b),1e-12);
function describe(source){fields(source,['worldId','observation','rootRole','bindings']);return describeObservedComposition(source.worldId,source.observation,{rootRole:source.rootRole,bindings:source.bindings});}
export function reconstructObservedForm(source,{designId,materials,scale=1,cuts=[]},registry){
 const d=describe(source);id(designId);number(scale,1e-5,100,'scale');
 check(d.parts.length<=64&&Array.isArray(materials)&&materials.length===d.parts.length&&Array.isArray(cuts)&&cuts.length<=64,'reconstruction budget');
 const mapping=new Map(),planes=new Map();
 for(const m of materials){fields(m,['role','materialRef']);id(m.role);ref(m.materialRef);check(!mapping.has(m.role),'unique material mapping');registry.get(m.materialRef);mapping.set(m.role,m.materialRef);}
 for(const c of cuts){fields(c,['role','planes']);id(c.role);check(!planes.has(c.role)&&d.parts.some(p=>p.role===c.role)&&Array.isArray(c.planes)&&c.planes.length>=1&&c.planes.length<=16,'cut mapping');planes.set(c.role,cp(c.planes));}
 const components=[],materialSums=new Map();let totalCells=0;
 for(const [i,p] of d.parts.entries()){
  const materialRef=mapping.get(p.role);check(materialRef,'missing material mapping');
  const nodeId='component-'+i,t=transform(p.relativePositionM.map(x=>x*scale),p.orientationXYZW),m=matrix(t);
  const expectedM3=p.shape.volumeM3*scale**3;let primitive=null,cell=null;
  if(p.shape.kind==='convex'){
   cell={version:1,id:nodeId,materialRef:cp(materialRef),vertices:p.shape.verticesM.map(v=>point(m,v.map(x=>x*scale))),faces:cp(p.shape.triangles)};
   check(close(measureConvexCell(cell),expectedM3),'convex volume reconstruction');
  }else{
   const design={schemaVersion:1,designId,revision:1,status:'candidate',rootNodeId:nodeId,nodes:[{id:nodeId,kind:p.shape.kind,sizeM:p.shape.sizeM.map(x=>x*scale),materialRef:cp(materialRef),transform:t}],joints:[],sockets:[]};
   primitive=compileShape(design,registry).parts[0];check(close(primitive.volumeM3,expectedM3),'primitive volume reconstruction');
   if(planes.has(p.role))cell=convexCellFromPart(primitive);
  }
  const beforeM3=cell?measureConvexCell(cell):primitive.volumeM3;
  const cells=cell?(planes.has(p.role)?fragmentConvexCell(cell,planes.get(p.role)).cells:[cell]):[];
  totalCells+=cells.length;check(totalCells<=64,'total convex cell budget');
  const volumeM3=cells.length?cells.reduce((s,c)=>s+measureConvexCell(c),0):beforeM3;check(close(beforeM3,volumeM3),'partition volume residual');
  const attachments=d.joints.flatMap(j=>j.a===p.role?[{id:j.sourceId,positionM:point(m,j.anchorALocalM.map(x=>x*scale))}]:j.b===p.role?[{id:j.sourceId,positionM:point(m,j.anchorBLocalM.map(x=>x*scale))}]:[]);
  const remapped=cells.length?remapConvexAttachments(cells,attachments):attachments.map(a=>({...a,cellId:null,status:'primitive-unpartitioned'}));
  components.push({role:p.role,materialRef:cp(materialRef),representation:cells.length?'convex-cells':'primitive',primitive:cells.length?null:primitive,cells,meshes:cells.map(convexCellMesh),attachments:remapped,sourceScaledVolumeM3:expectedM3,representedVolumeM3:volumeM3,approximationResidualM3:volumeM3-expectedM3,volumeModel:cells.length?'polyhedral':'analytic-primitive'});
  const k=canonical(materialRef),sum=materialSums.get(k)??{materialRef:cp(materialRef),sumPartVolumeM3:0};sum.sumPartVolumeM3+=volumeM3;materialSums.set(k,sum);
 }
 return {version:1,contract:'MIM-C21-form',source:{worldId:d.worldId,physicalRevision:d.physicalRevision,rootRole:d.rootRole},designId,scale,components,connections:cp(d.joints.map(j=>({a:j.a,b:j.b,kind:j.kind,anchorALocalM:j.anchorALocalM.map(x=>x*scale),anchorBLocalM:j.anchorBLocalM.map(x=>x*scale)}))),links:cp(d.links),externalConstraints:d.externalConstraints,materialRequirements:[...materialSums.values()],occupiedVolumeM3:null,physicalMassKg:null,physicalAdmission:null,status:'geometric-hypothesis'};
}
export function verifyObservedForm(source,options,registry,record){
 const r=reconstructObservedForm(source,options,registry);check(eq(r,record),'form evidence mismatch');return r;
}
// Explicit correspondence only; no anatomical homology or automatic matching inferred.
export function compareImitationStructures(source,target,roleMapping){
 const a=describe(source),b=describe(target);
 check(Array.isArray(roleMapping)&&roleMapping.length>=1&&roleMapping.length<=64,'role mapping budget');
 const sourceRoles=new Set(),targetRoles=new Set(),map=new Map();
 for(const r of roleMapping){fields(r,['sourceRole','targetRole']);id(r.sourceRole);id(r.targetRole);check(a.parts.some(p=>p.role===r.sourceRole)&&b.parts.some(p=>p.role===r.targetRole)&&!sourceRoles.has(r.sourceRole)&&!targetRoles.has(r.targetRole),'one-to-one role correspondence');sourceRoles.add(r.sourceRole);targetRoles.add(r.targetRole);map.set(r.targetRole,r.sourceRole);}
 check(map.get(b.rootRole)===a.rootRole,'root correspondence');
 const filter=(d,roles,rename)=>({...d,rootRole:rename(d.rootRole),parts:d.parts.filter(p=>roles.has(p.role)).map(p=>({...p,role:rename(p.role)})),joints:d.joints.filter(j=>roles.has(j.a)&&roles.has(j.b)).map(j=>({...j,a:rename(j.a),b:rename(j.b)})),links:d.links.filter(j=>roles.has(j.a)&&roles.has(j.b)).map(j=>({...j,a:rename(j.a),b:rename(j.b)}))});
 return {version:1,contract:'MIM-C21-correspondence',roleMapping:cp(roleMapping),comparison:compareObservedCompositions(filter(a,sourceRoles,x=>x),filter(b,targetRoles,x=>map.get(x))),unmappedSource:a.parts.filter(p=>!sourceRoles.has(p.role)).map(p=>p.role),unmappedTarget:b.parts.filter(p=>!targetRoles.has(p.role)).map(p=>p.role),homology:null};
}
// Extract scalar joint trajectories from consecutive committed native advance receipts.
export function extractObservedGesture(source,transitions,channels){
 const a=describe(source);check(Array.isArray(transitions)&&transitions.length>=1&&transitions.length<=63&&Array.isArray(channels)&&channels.length>=1&&channels.length<=32,'gesture trace budget');
 const roles=new Set(),joints=new Set(),spec=channels.map(c=>{
  fields(c,['role','jointId']);id(c.role);id(c.jointId);const j=a.joints.find(j=>j.sourceId===c.jointId);
  check(j?.coordinate&&Number.isFinite(j.coordinate.value)&&!roles.has(c.role)&&!joints.has(c.jointId),'scalar source joint');roles.add(c.role);joints.add(c.jointId);
  return {...cp(c),a:j.a,b:j.b,kind:j.kind,unit:j.coordinate.unit,min:j.coordinate.min,max:j.coordinate.max,anchorALocalM:cp(j.anchorALocalM),anchorBLocalM:cp(j.anchorBLocalM)};
 });
 const frames=[];let previous=source.observation,start=previous.physicalTimeS;
 const sample=d=>{
  const targets=Object.fromEntries(spec.map(c=>{
   const j=d.joints.find(j=>j.sourceId===c.jointId);check(j?.coordinate&&j.a===c.a&&j.b===c.b&&j.kind===c.kind&&j.coordinate.unit===c.unit&&j.coordinate.min===c.min&&j.coordinate.max===c.max&&eq(j.anchorALocalM,c.anchorALocalM)&&eq(j.anchorBLocalM,c.anchorBLocalM),'joint continuity');
   const v=number(j.coordinate.value,c.min,c.max,'observed coordinate');if(c.unit==='rad'&&frames.length)check(Math.abs(v-frames.at(-1).targets[c.role])<=Math.PI,'angular sampling discontinuity');return [c.role,v];
  }));
  frames.push({timeS:previous.physicalTimeS-start,targets});
 };
 sample(a);const ids=new Set();
 for(const r of transitions){
  const t=projectPhysicalTransition(source.worldId,previous,r);
  check(t.status==='committed'&&t.receipt.kind==='advance'&&!ids.has(t.receipt.id)&&r.observation.physicalTimeS>previous.physicalTimeS,'consecutive timed advance');ids.add(t.receipt.id);
  previous=r.observation;sample(describe({...source,observation:previous}));
 }
 const sequence=composeGestureSequence(spec.map(c=>({role:c.role,unit:c.unit,min:c.min,max:c.max})),[{durationS:previous.physicalTimeS-start,frames}]);
 return {version:1,contract:'MIM-C21-observed-gesture',worldId:source.worldId,fromRevision:source.observation.revision,toRevision:previous.revision,channels:spec,sequence,transactionIds:[...ids],interpolationOnly:true,physicalReplay:null};
}
export function transposeObservedGesture(source,transitions,channels,target,roleMapping,jointMapping,{timeScale=1}={}){
 const evidence=extractObservedGesture(source,transitions,channels),d=describe(target),correspondence=compareImitationStructures(source,target,roleMapping);
 number(timeScale,.001,1000,'time scale');check(Array.isArray(jointMapping)&&jointMapping.length===channels.length,'joint correspondence');
 const roles=new Map(roleMapping.map(r=>[r.sourceRole,r.targetRole])),used=new Set(),mapped=new Set();
 const bindings=jointMapping.map(m=>{
  fields(m,['role','jointId','direction']);id(m.role);id(m.jointId);const s=evidence.channels.find(c=>c.role===m.role),t=d.joints.find(j=>j.sourceId===m.jointId);
  check(s&&t?.coordinate&&t.kind===s.kind&&t.coordinate.unit===s.unit&&Number.isFinite(t.coordinate.value)&&roles.has(s.a)&&roles.has(s.b)&&!used.has(m.jointId)&&!mapped.has(m.role)&&[1,-1].includes(m.direction),'joint mapping');
  check(t.a===roles.get(s.a)&&t.b===roles.get(s.b)||t.b===roles.get(s.a)&&t.a===roles.get(s.b),'joint endpoints correspondence');
  used.add(m.jointId);mapped.add(m.role);return {...cp(m),sourceMin:s.min,sourceMax:s.max,min:t.coordinate.min,max:t.coordinate.max,unit:s.unit,current:t.coordinate.value};
 });
 const sequence=composeGestureSequence(bindings.map(b=>({role:b.role,unit:b.unit,min:b.min,max:b.max})),[{durationS:evidence.sequence.durationS*timeScale,frames:evidence.sequence.frames.map(f=>({timeS:f.timeS*timeScale,targets:Object.fromEntries(bindings.map(b=>{
  let u=(f.targets[b.role]-b.sourceMin)/(b.sourceMax-b.sourceMin);if(b.direction===-1)u=1-u;return [b.role,Math.max(b.min,Math.min(b.max,b.min+u*(b.max-b.min)))];
 }))}))}]);
 const initial=sampleGestureSequence(sequence,0),targets=bindGestureTargets(sequence,0,d,bindings.map(b=>({role:b.role,jointId:b.jointId})));
 return {version:1,contract:'MIM-C21-transposition',source:{worldId:evidence.worldId,fromRevision:evidence.fromRevision,toRevision:evidence.toRevision,transactionIds:evidence.transactionIds},target:{worldId:d.worldId,expectedRevision:d.physicalRevision},correspondence,sequence,bindings:bindings.map(b=>({role:b.role,jointId:b.jointId,direction:b.direction,initialDifference:initial[b.role]-b.current})),initialTargets:targets,physicalExecution:null,status:'geometric-target-hypothesis'};
}
export function verifyGestureTransposition(source,transitions,channels,target,roleMapping,jointMapping,options,record){
 const r=transposeObservedGesture(source,transitions,channels,target,roleMapping,jointMapping,options);check(eq(r,record),'gesture evidence mismatch');return r;
}
