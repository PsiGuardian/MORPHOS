// Read-only HYDROS MATERIALS v1 adapter; no registration or fabrication on the physical side.
import {jsonData,ref,id,integer,canonical,requireThat as check} from '../core/validation.js';
import {checkMaterial,visualMaterial} from './registry.js';
const key=r=>canonical(ref(r));
const linear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
const srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
export async function describeCompositeAppearance({physicalRef,visualRef,components},port,registry){
 jsonData({physicalRef,visualRef,components});ref(physicalRef);ref(visualRef);
 check(typeof port==='function','MORPHOS MATERIALS read port required');
 const call=async command=>{const request={id:'morphos:'+command,version:1,command,args:{ref:physicalRef}};const response=await port(request);jsonData(response);check(response.id===request.id&&response.version===1&&response.ok===true,'MORPHOS MATERIALS response');return response.value;};
 const d=await call('get'),e=await call('evaluate');
 check(d.kind==='composite'&&key({id:d.id,revision:d.revision})===key(physicalRef)&&e.kind==='composite'&&key(e.physicalRef)===key(physicalRef),'MORPHOS composite identity');
 check(Array.isArray(d.parts)&&d.parts.length>=2&&d.parts.length<=32&&new Set(d.parts.map(p=>key(p.ref))).size===d.parts.length&&d.parts.every(p=>Number.isSafeInteger(p.massPpm)&&p.massPpm>0)&&d.parts.reduce((n,p)=>n+p.massPpm,0)===1000000,'MORPHOS composition');
 check(Array.isArray(components)&&components.length===d.parts.length,'MORPHOS component coverage');
 const lookup=new Map(components.map(c=>[key(c.physicalRef),registry.get(c.visualRef)]));check(lookup.size===d.parts.length,'MORPHOS component duplicates');
 const records=d.parts.map(p=>{const r=lookup.get(key(p.ref));check(r&&r.physicalRef&&key(r.physicalRef)===key(p.ref),'MORPHOS component reference');return r;});
 const fractions=e.volumeFractions;
 if(fractions!==null)check(Array.isArray(fractions)&&fractions.length===records.length&&fractions.every(x=>Number.isFinite(x)&&x>=0&&x<=1)&&Math.abs(fractions.reduce((a,b)=>a+b,0)-1)<1e-8,'MORPHOS volume fractions');
 const known=records.every(r=>r.visual&&visualMaterial(r).warning===undefined);
 let visual;
 if(known&&fractions!==null){
  const vs=records.map(visualMaterial),weighted=f=>vs.reduce((s,v,i)=>s+fractions[i]*f(v),0);
  visual={baseColor:[0,1,2].map(j=>Math.min(1,Math.max(0,srgb(weighted(v=>linear(v.baseColor[j])))))),roughness:weighted(v=>v.roughness),metalness:weighted(v=>v.metalness),opacity:weighted(v=>v.opacity),structure:d.arrangement?.kind==='laminate'?{kind:'layered',direction:[0,1,2].map(i=>i===d.arrangement.axis?1:0)}:{kind:'unknown'},seed:0};
  // Unknown arrangement has no validated microstructure; uniform preview only.
  if(visual.structure.kind==='unknown')visual.structure={kind:'uniform'};
 }
 const material={schemaVersion:1,...visualRef,physicalRef:structuredClone(physicalRef),provenance:{kind:'visual-projection',source:'HYDROS MATERIALS v1 / ideal volume-weighted optical convention'},...(visual?{visual}:{})};
 checkMaterial(material);
 return {version:1,material,composition:structuredClone(d.parts),volumeFractions:structuredClone(fractions),appearance:visual?'estimated-visual':'unknown',inventoryCommitted:false,physicalEvaluation:'not-performed'};
}
