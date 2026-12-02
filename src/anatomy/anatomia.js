import {validateAnatomicalGraph} from './graph-validation.js';
// ANATOMIA v1: anatomical attachments, independent of renderer and transport.
import {humanMorphology,humanoidPose} from './morphogenesis.js';
import {animalPose} from './animal-poses.js';
import {ANIMAL_ANATOMY} from './animal-anatomy-data.js';
const add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,s)=>a.map(v=>v*s);
// Euler XYZ, as in the native procedural rig (Rz applied first).
function rotate(p,[x=0,y=0,z=0]){let [a,b,c]=p;[a,b]=[a*Math.cos(z)-b*Math.sin(z),a*Math.sin(z)+b*Math.cos(z)];[a,c]=[a*Math.cos(y)+c*Math.sin(y),-a*Math.sin(y)+c*Math.cos(y)];[b,c]=[b*Math.cos(x)-c*Math.sin(x),b*Math.sin(x)+c*Math.cos(x)];return [a,b,c];}
const humanParts=['torso','neck','head','waist','upper-armL','forearmL','palmL','short-legL','shinL','footL','upper-armR','forearmR','palmR','short-legR','shinR','footR'];
const parentParts={torso:null,neck:'torso',head:'neck',waist:'torso'};
for(const side of ['L','R'])Object.assign(parentParts,{['upper-arm'+side]:'torso',['forearm'+side]:'upper-arm'+side,['palm'+side]:'forearm'+side,['short-leg'+side]:'waist',['shin'+side]:'short-leg'+side,['foot'+side]:'shin'+side});
// Fixed identity/weights across growth and poses. Geometry is derived on every sample.
const humanWeights=[22,3,12,9,5,4,2,7,5,4,5,4,2,7,5,4];
const animalWeights={mammoth:[40,13,7,8,8,8,8,8],wolf:[40,15,9,9,9,9,9],bird:[50,20,15,15],fish:[65,20,15]};
function humanRegions(o){const profile=o.profile??humanMorphology(o.appearance),pose=o.resolvedPose??humanoidPose(profile,o.pose),joints=new Map(profile.joints.map(j=>[j.id,j]));
 const angles=id=>[id==='head'?pose.headPitch:pose.angles[id]??0,0,id.startsWith('shoulder')?pose.shoulderSpread[id.at(-1)]:0];
 const place=(id,p)=>{const j=joints.get(id),v=add(rotate(p,angles(id)),j.position);return j.parent?place(j.parent,v):v;};
 return humanParts.map((id,i)=>{const p=profile.parts.find(x=>x.id===id);return {id,parent:parentParts[id],attachment:p.parent,position:add(place(p.parent,p.position),pose.bodyOffsetM??[0,0,0]),size:[...p.size],weight:humanWeights[i]};});}
function animalRegions(species,o){const data=ANIMAL_ANATOMY[species],pose=animalPose({species,id:0,...o.pose}),map=new Map(data.regions.map(r=>[r.id,r]));
 const angles=id=>id.startsWith('leg')?[pose.legs[Number(id.at(-1))],0,0]:id.startsWith('wing')?[0,0,pose.wing*(id==='wing0'?-1:1)]:id==='head'&&(species==='wolf'||species==='mammoth')?[pose.head,0,0]:id==='trunk'?[pose.trunk,0,0]:id==='tail'?(species==='fish'?[0,pose.tailY,0]:[0,0,pose.tailZ]):[0,0,0];
 const place=(id,p)=>{const r=map.get(id),v=add(rotate(p,angles(id)),r.origin);return r.parent?place(r.parent,v):v;};
 return data.regions.map((r,i)=>({id:r.id,parent:r.parent,attachment:r.id,position:place(r.id,r.center),size:r.size,weight:animalWeights[species][i]}));}
export function anatomicalCirculation(species,o={}){const scale=o.scale??1;if(!Number.isFinite(scale)||scale<=0||scale>10)throw Error('ANATOMIA scale');if(species!=='human'&&!Object.hasOwn(ANIMAL_ANATOMY,species))throw Error('ANATOMIA species');
 const raw=species==='human'?humanRegions(o):animalRegions(species,o),regions=raw.map(r=>({...r,position:mul(r.position,scale),size:mul(r.size,scale)}));const byId=new Map(regions.map(r=>[r.id,r]));
 const edges=regions.filter(r=>r.parent).map(r=>{const p=byId.get(r.parent);return {from:p.id,to:r.id,length:Math.max(.001,Math.hypot(...r.position.map((v,i)=>v-p.position[i]))),radius:Math.max(.001,Math.min(...r.size.filter(x=>x>1e-6))*.18)};});
 return {version:1,anatomia:1,species,source:regions[0].id,regions,edges};}
// Coarse views are exact sums of the fine state, never an independent inventory.
export function aggregateAnatomicalStocks(graph,stocks,groups){if(stocks.length!==graph.regions.length||stocks.some(n=>!Number.isSafeInteger(n)||n<0)||!Number.isSafeInteger(stocks.reduce((a,b)=>a+b,0)))throw Error('ANATOMIA stocks');const ids=Object.values(groups).flat();if(ids.length!==stocks.length||new Set(ids).size!==ids.length||ids.some(id=>!graph.regions.some(r=>r.id===id)))throw Error('ANATOMIA partition');return Object.fromEntries(Object.entries(groups).map(([k,rs])=>[k,rs.reduce((n,id)=>n+stocks[graph.regions.findIndex(r=>r.id===id)],0)]));}

// Explicit opt-in; identity geometry has already been scaled by growth.
export function anatomicalIdentityGraph(profile, resolvedPose){
 if(profile?.identity?.version!==2||profile.version!==1)throw Error('ANATOMIA identity profile');
 const g=anatomicalCirculation('human',{profile,resolvedPose});
 return validateAnatomicalGraph(g);
}
