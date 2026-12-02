// TEXTURA visual envelope atlas, independent of the authoritative physiological partition.
import {anatomicalIdentityGraph} from './anatomia.js';
import {human3DInstances} from '../projection/imago3d.js';
import {tissueDescriptors} from './textura.js';
import {requireThat as check,fields,number,id} from '../core/validation.js';
import {norm} from '../core/math.js';
const supplemental=p=>{
 if(p.parent==='head')return 'head';
 if(p.id==='corpus-abdomen'||p.id==='physiognomia-gestation')return 'waist';
 if(/^corpus-chest[LR]$/.test(p.id))return 'torso';
 const digit=p.id.match(/^digit-([LR])-(thumb|index|middle|ring|little)-[012]$/);if(digit)return 'palm'+digit[1];
 return null;
};
function describe(part,instance){
 const m=instance.matrix,size=[0,1,2].map(i=>norm([m[i],m[4+i],m[8+i]]));
 const center=[m[3],m[7],m[11]],half=[0,1,2].map(i=>part.kind==='box'?(.5*(Math.abs(m[4*i])+Math.abs(m[4*i+1])+Math.abs(m[4*i+2]))):.5*norm(m.slice(i*4,i*4+3)));
 // A hair cap is bounded conservatively by the full ellipsoid.
 return {partId:part.id,attachment:part.parent,kind:part.kind,centerM:center,sizeM:size,matrix:[...m],bounds:{min:center.map((v,i)=>v-half[i]),max:center.map((v,i)=>v+half[i])},primitiveEnvelopeM3:part.kind==='box'?size.reduce((a,b)=>a*b,1):part.kind==='ellipsoid'?Math.PI/6*size.reduce((a,b)=>a*b,1):null};
}
export function anatomicalVisualAtlas(profile,pose){
 const graph=anatomicalIdentityGraph(profile,pose),coarse=tissueDescriptors(graph),frame=human3DInstances(profile,pose,{lod:'near'}),instances=new Map(frame.instances.map(x=>[x.partId,x])),regions=new Map(coarse.regions.map(r=>[r.id,{...r,basePrimitive:null,supplemental:[]}]));
 const unassigned=[];
 for(const p of profile.parts){const f=instances.get(p.id);check(f,'TEXTURA missing rendered primitive');const d=describe(p,f);
  if(regions.has(p.id)){regions.get(p.id).basePrimitive=d;continue;}
  const key=supplemental(p);if(key!==null&&regions.has(key))regions.get(key).supplemental.push(d);else unassigned.push(d);
 }
 for(const r of regions.values())check(r.basePrimitive,'TEXTURA missing base primitive');
 return {version:1,species:'human',regionIds:coarse.regionIds,regions:[...regions.values()],unassigned,coordinateFrame:'organism-local-posed',partition:'historical-physiological-regions-unchanged',unionVolumeM3:null,tissueMassKg:null,physicalEvaluation:'not-performed'};
}
// Nested geometric shells on one closed primitive. The host chooses their names and ratios.
// Ratios are normalized semiaxis scales, not measured skin/fat/muscle thickness.
export function visualEnvelopeLayers(primitive,layers){
 check(primitive&&['box','ellipsoid'].includes(primitive.kind)&&Array.isArray(primitive.matrix)&&primitive.matrix.length===16&&primitive.matrix.every(Number.isFinite)&&Array.isArray(layers)&&layers.length>=1&&layers.length<=8,'TEXTURA layer input');
 const base=primitive.primitiveEnvelopeM3;number(base,1e-18,1e9,'primitive volume');
 const seen=new Set();let outer=1;
 const result=layers.map(l=>{
  fields(l,['id','innerScale']);id(l.id);check(!seen.has(l.id),'TEXTURA duplicate layer');seen.add(l.id);
  const inner=number(l.innerScale,0,1,'inner scale');check(inner<outer,'TEXTURA layer order');
  const shell={id:l.id,outerScale:outer,innerScale:inner,geometricShellM3:base*(outer**3-inner**3),physicalVolumeM3:null};
  outer=inner;return shell;
 });
 return {version:1,partId:primitive.partId,matrix:[...primitive.matrix],kind:primitive.kind,layers:result,unallocatedCoreM3:base*outer**3,provenance:'caller-defined-geometric-shells-not-tissue-segmentation',physicalEvaluation:'not-performed'};
}
