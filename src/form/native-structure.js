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
 check(item.id===itemId&&item.owner===ownerId&&['piece','assembly'].includes(item.kind)&&Array.isArray(item.parts)&&item.parts.length>=1&&item.parts.length<=64&&(item.kind==='piece'?item.parts.length===1:item.parts.length>=2),'STRUCTURA live identity');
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
 return {version:1,status:'live-item-projection',itemId,ownerId,kind:item.kind,parts,construction:null,mechanicalStability:null,provenance:'HYDROS TRANSFORMATION v1 live get',note:'Native dimensions only; no spatial placement or bonding inferred'};
}
