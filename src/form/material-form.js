// FORM II: bounded proposals, no assertion of physical feasibility or matter balance.
import {jsonData,fields,id,vec,number,requireThat as check,canonical,LIMITS} from '../core/validation.js';
import {compileShape,canonicalizeDesign} from '../geometry/compiler.js';
import {transform} from '../core/math.js';
import {applyForm} from './operations.js';
export function proposeMaterialForm(design,operation,registry){
 jsonData(operation);
 if(!['deform','compress','extrude','surface','fragment','cover'].includes(operation.kind))return applyForm(design,operation,registry);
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
 }else if(operation.kind==='fragment'||operation.kind==='cover'){
  check(n.kind==='box','FORM II fragment/cover requires box');
  const g={id:n.id,kind:'group',transform:n.transform,...(n.parentId===undefined?{}:{parentId:n.parentId}),...(n.materialRef?{materialRef:n.materialRef}:{})};
  const parts=[];
  const child=(suffix,sizeM,position,materialRef)=>{const k=n.id+':'+suffix;id(k);check(!d.nodes.some(x=>x.id===k)&&!parts.some(x=>x.id===k),'FORM II generated ID collision');parts.push({id:k,parentId:n.id,kind:'box',sizeM,transform:transform(position),...(materialRef?{materialRef:structuredClone(materialRef)}:{})});};
  if(operation.kind==='fragment'){
   fields(operation,['kind','nodeId','counts']);
   const counts=vec(operation.counts,3,1,4,'fragment counts');check(counts.every(Number.isSafeInteger)&&counts.reduce((a,b)=>a*b,1)>1,'FORM II fragment count');
   const size=n.sizeM.map((v,i)=>v/counts[i]);
   for(let x=0;x<counts[0];x++)for(let y=0;y<counts[1];y++)for(let z=0;z<counts[2];z++)child('fragment-'+x+'-'+y+'-'+z,[...size],[x,y,z].map((v,i)=>-n.sizeM[i]/2+(v+.5)*size[i]),n.materialRef);
  }else{
   fields(operation,['kind','nodeId','faces','thicknessM','materialRef']);
   const t=number(operation.thicknessM,1e-5,100,'cover thickness'),faces=operation.faces;
   check(Array.isArray(faces)&&faces.length>0&&faces.length<=6&&new Set(faces).size===faces.length&&faces.every(x=>['x-','x+','y-','y+','z-','z+'].includes(x)),'FORM II faces');
   registry.get(operation.materialRef);
   child('core',[...n.sizeM],[0,0,0],n.materialRef);
   // Ordered axes: earlier coverings extend later face dimensions to fill edges without overlapping volumes.
   for(let a=0;a<3;a++)for(const sign of [-1,1]){
    const f='xyz'[a]+(sign<0?'-':'+');if(!faces.includes(f))continue;
    const size=[...n.sizeM],pos=[0,0,0];size[a]=t;pos[a]=sign*(n.sizeM[a]/2+t/2);
    for(let b=0;b<a;b++){const minus=faces.includes('xyz'[b]+'-')?t:0,plus=faces.includes('xyz'[b]+'+')?t:0;size[b]+=minus+plus;pos[b]=(plus-minus)/2;}
    child('cover-'+ 'xyz'[a]+'-'+(sign<0?'negative':'positive'),size,pos,operation.materialRef);
   }
  }
  check(d.nodes.length+parts.length<=LIMITS.nodes,'FORM II node budget');
  d.nodes=d.nodes.flatMap(x=>x.id===n.id?[g,...parts]:[x]);
 }else{
  fields(operation,['kind','nodeId','materialRef']);
  registry.get(operation.materialRef);n.materialRef=structuredClone(operation.materialRef);
 }
 d.revision++;d.status='candidate';
 const result=JSON.parse(canonicalizeDesign(d)),after=compileShape(result,registry);
 const sums=scene=>{const m=new Map();for(const p of scene.parts){const k=canonical(p.materialRef),r=m.get(k)??{materialRef:p.materialRef,knownPartVolumeM3:0,unknownParts:0};if(p.volumeM3===null)r.unknownParts++;else r.knownPartVolumeM3+=p.volumeM3;m.set(k,r);}return [...m].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([,v])=>v);};
 return {schemaVersion:2,design:result,operation:structuredClone(operation),beforeHash:before.shapeHash,afterHash:after.shapeHash,physicalEvaluation:'not-performed',balance:{kind:'geometric-part-sums',before:sums(before),after:sums(after),physicalMassKg:null,occupiedM3:null}};
}

export function runMaterialForm(design,operations,registry){
 jsonData(operations);check(Array.isArray(operations)&&operations.length>0&&operations.length<=16,'FORM II operation budget');
 const initial=JSON.parse(canonicalizeDesign(design));let current=initial;const steps=[];
 for(const op of operations){const {design:next,...r}=proposeMaterialForm(current,op,registry);steps.push(r);current=next;}
 const journal={schemaVersion:2,initial,design:current,steps,physicalEvaluation:'not-performed'};jsonData(journal);return journal;
}
export function replayMaterialForm(journal,registry){jsonData(journal);check(journal?.schemaVersion===2&&Array.isArray(journal.steps),'FORM II journal version');const replay=runMaterialForm(journal.initial,journal.steps.map(s=>s.operation),registry);check(canonical(replay)===canonical(journal),'FORM II replay mismatch');return replay;}
