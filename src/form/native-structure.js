// Native HYDROS TRANSFORMATION v1 read-only live item projection.
import {jsonData,id,integer,ref,canonical,requireThat as check} from '../core/validation.js';
import {transform} from '../core/math.js';
import {compileShape} from '../geometry/compiler.js';
const key=r=>canonical(ref(r));
export async function projectNativeStructure({itemId,ownerId,materials},port,registry){
 jsonData({itemId,ownerId,materials});id(itemId);id(ownerId);
 check(typeof port==='function','STRUCTURA native read port required');
 const request={id:'morphos:structure',version:1,command:'get',args:{itemId}};
 const r=await port(request);jsonData(r);
 check(r.id===request.id&&r.version===1&&typeof r.ok==='boolean','STRUCTURA response');
 if(!r.ok)return {version:1,status:'unavailable',reason:String(r.error??'read refused'),parts:[],construction:null};
 const item=r.value;
 check(item?.id===itemId&&item.owner===ownerId,'STRUCTURA live identity');
 return projectItem(item,materials,registry,'live-item-projection');
}
function projectItem(item,materials,registry,status){
 const itemId=id(item?.id),ownerId=id(item?.owner);
 check(['piece','assembly'].includes(item.kind)&&Array.isArray(item.parts)&&item.parts.length>=1&&item.parts.length<=64&&(item.kind==='piece'?item.parts.length===1:item.parts.length>=2),'STRUCTURA live identity');
 check(Array.isArray(materials)&&materials.length<=512,'STRUCTURA material mappings');
 const mapping=new Map(materials.map(m=>[key(m.physicalRef),registry.get(m.visualRef)]));check(mapping.size===materials.length,'STRUCTURA ambiguous material mapping');
 const parts=item.parts.map((p,i)=>{
  ref(p.ref);integer(p.massG,1,1e12,'native mass');check(typeof p.waste==='boolean','STRUCTURA waste');
  const native={partIndex:i,physicalRef:structuredClone(p.ref),massG:p.massG,waste:p.waste,shape:structuredClone(p.shape)};
  if(p.shape===null)return {...native,geometry:null,placement:null,reason:'bulk has no native geometry'};
  check(p.shape.kind==='cuboid'&&Array.isArray(p.shape.sizeMm)&&p.shape.sizeMm.length===3&&p.shape.sizeMm.every(x=>Number.isSafeInteger(x)&&x>=1&&x<=100000),'STRUCTURA native shape');
  const m=mapping.get(key(p.ref));if(!m)return {...native,geometry:null,placement:null,reason:'missing visual mapping'};
  check(m.physicalRef&&key(m.physicalRef)===key(p.ref),'STRUCTURA physical mapping mismatch');
  const design={schemaVersion:1,designId:itemId,revision:1,status:'confirmed',rootNodeId:'part',nodes:[{id:'part',kind:'box',sizeM:p.shape.sizeMm.map(x=>x/1000),materialRef:{id:m.id,revision:m.revision},transform:transform()}],joints:[],sockets:[]};
  return {...native,geometry:compileShape(design,registry),placement:null};
 });
 return {version:1,status,itemId,ownerId,kind:item.kind,parts,construction:null,mechanicalStability:null,provenance:status==='live-item-projection'?'HYDROS TRANSFORMATION v1 live get':'HYDROS TRANSFORMATION v1 committed receipt',note:'Native dimensions only; no spatial placement or bonding inferred'};
}

// Historical projection, never a proof of current possession or a command to mutate inventory.
export async function projectNativeTransformationReceipt({operationId,materials},port,registry){
 jsonData({operationId,materials});id(operationId);check(typeof port==='function','FORM native receipt port');
 const request={id:'morphos:receipt',version:1,command:'receipt',args:{operationId}},response=await port(request);jsonData(response);
 check(response.id===request.id&&response.version===1&&typeof response.ok==='boolean','FORM native receipt response');
 if(!response.ok||response.value===null)return {version:1,status:'unavailable',operationId,before:null,after:null,reason:response.ok?'no committed receipt':String(response.error??'read refused')};
 const r=response.value;
 check(r?.operationId===operationId&&r.status==='committed'&&['transfer','split','cut','assemble','disassemble'].includes(r.kind),'FORM committed receipt identity');
 id(r.actor);integer(r.sequence,1,Number.MAX_SAFE_INTEGER,'receipt sequence');integer(r.energyCostUJ,0,Number.MAX_SAFE_INTEGER,'receipt work budget');
 function side(items,source){
  check(Array.isArray(items)&&items.length>=1&&items.length<=64,'FORM receipt item budget');
  const seen=new Set(),mass=new Map(),projected=items.map(item=>{
   check(!seen.has(item.id),'FORM duplicate receipt item');seen.add(item.id);
   if(source||r.kind!=='transfer')check(item.owner===r.actor,'FORM receipt owner');
   const p=projectItem(item,materials,registry,'historical-item-projection');
   for(const v of p.parts){const k=key(v.physicalRef);mass.set(k,(mass.get(k)??0n)+BigInt(v.massG));}
   return p;
  });
  return {projected,totals:[...mass].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>({physicalRef:JSON.parse(k),massG:v.toString()}))};
 }
 const before=side(r.inputs,true),after=side(r.outputs,false);
 check(canonical(before.totals)===canonical(after.totals),'FORM native receipt mass witness');
 return {version:1,status:'historical-committed-projection',operationId,sequence:r.sequence,kind:r.kind,actor:r.actor,energyCostUJ:r.energyCostUJ,physicalModel:r.physicalModel,before:before.projected,after:after.projected,materialMassG:before.totals,livePossession:null,worldPlacement:null,physicalEvaluation:'native-receipt-only'};
}
