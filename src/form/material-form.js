// FORM II: bounded proposals, no assertion of physical feasibility or matter balance.
import {jsonData,fields,id,vec,number,requireThat as check,canonical} from '../core/validation.js';
import {compileShape,canonicalizeDesign} from '../geometry/compiler.js';
import {applyForm} from './operations.js';
export function proposeMaterialForm(design,operation,registry){
 jsonData(operation);
 if(!['deform','compress','extrude','surface'].includes(operation.kind))return applyForm(design,operation,registry);
 const before=compileShape(design,registry),d=JSON.parse(canonicalizeDesign(design));
 check(d.revision<Number.MAX_SAFE_INTEGER,'FORM II revision');
 id(operation.nodeId);const n=d.nodes.find(x=>x.id===operation.nodeId);
 check(n&&n.kind!=='group'&&!d.nodes.some(x=>x.parentId===n.id),'FORM II requires geometric leaf');
 check(!d.sockets.some(x=>x.nodeId===n.id),'FORM II explicit socket remapping required');
 if(operation.kind==='deform'||operation.kind==='compress'){
  fields(operation,['kind','nodeId','factors']);
  const f=vec(operation.factors,3,.1,10,'deformation factors');
  if(operation.kind==='compress')check(f.every(x=>x<=1),'Compression cannot expand an axis');
  n.transform.scale=n.transform.scale.map((x,i)=>x*f[i]);
 }else if(operation.kind==='extrude'){
  fields(operation,['kind','nodeId','thicknessM']);
  check(n.kind==='sheet','Extrusion requires sheet');
  n.thicknessM=number(operation.thicknessM,1e-5,100,'thickness');
 }else{
  fields(operation,['kind','nodeId','materialRef']);
  registry.get(operation.materialRef);n.materialRef=structuredClone(operation.materialRef);
 }
 d.revision++;d.status='candidate';
 const result=JSON.parse(canonicalizeDesign(d)),after=compileShape(result,registry);
 const sums=scene=>{const m=new Map();for(const p of scene.parts){const k=canonical(p.materialRef),r=m.get(k)??{materialRef:p.materialRef,knownPartVolumeM3:0,unknownParts:0};if(p.volumeM3===null)r.unknownParts++;else r.knownPartVolumeM3+=p.volumeM3;m.set(k,r);}return [...m].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([,v])=>v);};
 return {schemaVersion:2,design:result,operation:structuredClone(operation),beforeHash:before.shapeHash,afterHash:after.shapeHash,physicalEvaluation:'not-performed',balance:{kind:'geometric-part-sums',before:sums(before),after:sums(after),physicalMassKg:null,occupiedM3:null}};
}
