// NATURA visual algorithm 2. Source GLB, biological identity and physiological graph remain authoritative in their respective domains.
import {ANIMAL_ANATOMY} from './animal-anatomy-data.js';
import {animalAssetProjection} from './natura.js';
import {animalNodeRotations} from './animal-poses.js';
import {id,number,vec,requireThat as check} from '../core/validation.js';
const speciesOK=s=>Object.hasOwn(ANIMAL_ANATOMY,s);
const clamp=x=>Math.max(0,Math.min(1,x));
function variation(species,agentId){
 let h=2166136261;for(const c of 'natura:2:'+species+':'+agentId)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;
 const next=()=>{h=(h+0x6d2b79f5)>>>0;let x=Math.imul(h^h>>>15,1|h);x^=x+Math.imul(x^x>>>7,61|x);return ((x^x>>>14)>>>0)/4294967296;};
 return {breadth: .97+.06*next(),depth:.985+.03*next(),shade:.96+.04*next()};
}
export function animalMorphologyProjection(input){
 const {species,agentId,growth=null,sex=null,gestationProgress=null,pose={}}=input;
 check(speciesOK(species)&&[null,'female','male'].includes(sex),'NATURA morphology input');
 if(gestationProgress!==null){number(gestationProgress,0,1,'NATURA gestation');check(gestationProgress===0||sex==='female','NATURA gestation sex');}
 const legacy=animalAssetProjection({species,agentId,growth,pose}),body=ANIMAL_ANATOMY[species].regions[0],v=variation(species,agentId);
 const mammal=species==='mammoth'||species==='wolf',p=gestationProgress===null?null:gestationProgress*gestationProgress*(3-2*gestationProgress);
 // Small artistic envelopes, not calibrated pregnancy volumes or physical tissue.
 const belly=mammal&&p!==null?p*(species==='mammoth'?.08:.12):null;
 const visual={version:2,body:{anchor:'body',centerM:[...body.center],sizeM:[...body.size],breadthScale:v.breadth,depthScale:v.depth,ventralExpansionFraction:belly,method:'body-mesh-local-envelope'},surface:{mode:mammal?'source-material-neutral-darkening':'preserve-source-materials',linearRGBMultiplier:mammal?[v.shade,v.shade,v.shade]:[1,1,1],textures:'preserve',furGeometry:'preserve-source'},gestation:{progress:gestationProgress,model:mammal?(p===null?'unknown':'stylized-mammal-envelope'):'metadata-only'},provenance:'procedural-visual-not-hereditary',physicalVolumeM3:null};
 return {...legacy,visualAlgorithm:2,visual,geometrySource:'historical-glb-with-optional-visual-deformation'};
}
// Input and output in original, unscaled GLB body-node coordinates.
// Only body-owned mesh vertices should be mapped; never transform child joint nodes.
export function deformAnimalBodyPoint(projection,position){
 check(projection?.visualAlgorithm===2&&projection.visual?.body?.anchor==='body','NATURA morphology v2');
 const p=vec(position,3,-100,100,'NATURA body vertex'),b=projection.visual.body,[x,y,z]=p.map((v,i)=>(v-b.centerM[i])/Math.max(b.sizeM[i]/2,1e-8));
 const ventral=clamp(-y),longitudinal=Math.max(0,1-z*z),lateral=Math.max(0,1-x*x);
 const belly=b.ventralExpansionFraction??0;
 return [b.centerM[0]+(p[0]-b.centerM[0])*b.breadthScale,p[1]-b.sizeM[1]*belly*ventral*longitudinal*lateral,b.centerM[2]+(p[2]-b.centerM[2])*b.depthScale];
}
// Pure explicit pose preview. Native intentions remain metadata and never select the pose.
export function animalArticulationPreview({species,agentId,pose={}}){
 check(speciesOK(species)&&Number.isSafeInteger(agentId)&&agentId>=0,'NATURA articulation identity');
 return {version:1,species,agentId,localEulerXYZ:animalNodeRotations({...pose,id:agentId,species}),status:'visual-reference-not-execution',physicalEvaluation:'not-performed'};
}
// Fixed roster, packed 3-axis rotations. No model loads or native tick advance.
export function createAnimalPoseBatch(entries){
 check(Array.isArray(entries)&&entries.length<=10000,'NATURA batch budget');
 const seen=new Set(),roster=[];let count=0;
 for(const e of entries){id(e.id);check(!seen.has(e.id)&&speciesOK(e.species)&&Number.isSafeInteger(e.agentId)&&e.agentId>=0,'NATURA batch identity');seen.add(e.id);
  const nodes=Object.freeze(Object.keys(animalNodeRotations({species:e.species,id:e.agentId}))),offset=count;count+=3*nodes.length;roster.push(Object.freeze({id:e.id,species:e.species,agentId:e.agentId,nodes,offset}));}
 const descriptors=Object.freeze(roster),buffers=[new Float64Array(count),new Float64Array(count)];let active=0,sequence=0;
 return Object.freeze({version:1,descriptors,bufferBytes:2*count*8,write(samples){
  check(Array.isArray(samples)&&samples.length===roster.length,'NATURA sample coverage');const next=1-active,buffer=buffers[next];
  for(let i=0;i<roster.length;i++){const d=roster[i],s=samples[i];check(s?.id===d.id&&s.pose&&typeof s.pose==='object','NATURA sample identity');const angles=animalNodeRotations({...s.pose,id:d.agentId,species:d.species});let k=d.offset;for(const n of d.nodes){const q=angles[n];check(q.every(Number.isFinite),'NATURA pose finite');buffer.set(q,k);k+=3;}}
  active=next;return {version:1,sequence:++sequence,descriptors,buffer,ownership:'borrowed-double-buffer',physicalEvaluation:'not-performed'};
 }});
}
