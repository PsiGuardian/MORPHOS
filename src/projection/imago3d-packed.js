// IMAGO3D packed CPU projection. Static topology and primitive transforms compiled once.
import {matrix,transform,rigidInverse} from '../core/math.js';
import {requireThat as check,vec,number} from '../core/validation.js';
import {humanUnitMesh} from './imago3d.js';
const LODS=['near','mid','far'],I=Object.freeze([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
const freeze=a=>Object.freeze(a);
function mulAffine(out,k,a,i,b,j){
 for(let r=0;r<3;r++){const x=a[i+r*4],y=a[i+r*4+1],z=a[i+r*4+2],t=a[i+r*4+3],p=k+r*4;
  out[p]=x*b[j]+y*b[j+4]+z*b[j+8];out[p+1]=x*b[j+1]+y*b[j+5]+z*b[j+9];out[p+2]=x*b[j+2]+y*b[j+6]+z*b[j+10];out[p+3]=x*b[j+3]+y*b[j+7]+z*b[j+11]+t;
 }
 out[k+12]=out[k+13]=out[k+14]=0;out[k+15]=1;
}
function localRotation(out,p,x,y,z,w,position){
 const n=Math.hypot(x,y,z,w);check(Number.isFinite(n)&&Math.abs(n-1)<=1e-8,'IMAGO3D packed quaternion');x/=n;y/=n;z/=n;w/=n;
 out[p]=1-2*(y*y+z*z);out[p+1]=2*(x*y-z*w);out[p+2]=2*(x*z+y*w);out[p+3]=position[0];
 out[p+4]=2*(x*y+z*w);out[p+5]=1-2*(x*x+z*z);out[p+6]=2*(y*z-x*w);out[p+7]=position[1];
 out[p+8]=2*(x*z-y*w);out[p+9]=2*(y*z+x*w);out[p+10]=1-2*(x*x+y*y);out[p+11]=position[2];
 out[p+12]=out[p+13]=out[p+14]=0;out[p+15]=1;
}
export function compileHuman3D(profile){
 check(profile?.version===1&&Array.isArray(profile.joints)&&profile.joints.length>0&&profile.joints.length<=64&&Array.isArray(profile.parts)&&profile.parts.length<=256,'IMAGO3D packed profile');
 const byId=new Map(),ordered=[],active=new Set(),indices=new Map();
 for(const j of profile.joints){check(typeof j.id==='string'&&!byId.has(j.id),'IMAGO3D packed joint ID');byId.set(j.id,j);}
 function visit(id){if(indices.has(id))return indices.get(id);const j=byId.get(id);check(j&&!active.has(id),'IMAGO3D packed hierarchy');active.add(id);const parent=j.parent===null?-1:visit(j.parent),k=ordered.length;
  ordered.push({id,parent,position:freeze([...vec(j.position,3,-100,100,'joint position')]),head:id==='head',side:id.startsWith('shoulder')?id.at(-1):null});indices.set(id,k);active.delete(id);return k;
 }
 for(const j of profile.joints)visit(j.id);
 const seen=new Set(),parts=profile.parts.map((p,i)=>{check(typeof p.id==='string'&&!seen.has(p.id)&&indices.has(p.parent),'IMAGO3D packed part');seen.add(p.id);return {id:p.id,joint:indices.get(p.parent),kind:p.kind,color:p.color,detail:!!p.detail,nearIndex:i,local:matrix(transform(p.position,[0,0,0,1],p.size))};});
 const socketIds=new Set(),sockets=(profile.sockets??[]).map(s=>{check(typeof s.id==='string'&&!socketIds.has(s.id)&&indices.has(s.joint),'IMAGO3D packed socket');socketIds.add(s.id);return {id:s.id,joint:indices.get(s.joint),local:matrix(transform(s.position))};});check(sockets.length<=256,'IMAGO3D packed socket budget');
 const plans=new Map(LODS.map(lod=>{const ps=parts.filter(p=>lod!=='far'||!p.detail),layout=freeze({version:1,lod,instances:freeze(ps.map((p,i)=>freeze({partId:p.id,meshKey:humanUnitMesh(p.kind,lod).key,color:p.color,matrixIndex:i,nearIndex:p.nearIndex}))),sockets:freeze(sockets.map((p,i)=>freeze({id:p.id,matrixIndex:ps.length+i}))),matrixCount:ps.length+sockets.length});return [lod,{ps,layout}];}));
 const scratch=new Float64Array(16*ordered.length),local=new Float64Array(16),root=new Float64Array(16);
 function write(pose,{lod='near',world=I,buffer,offset=0}={}){
  const plan=plans.get(lod);check(plan,'IMAGO3D packed LOD');check(buffer instanceof Float64Array&&Number.isSafeInteger(offset)&&offset>=0&&offset+16*plan.layout.matrixCount<=buffer.length,'IMAGO3D packed output buffer');
  if(world!==I)rigidInverse(world);const off=pose?.bodyOffsetM??[0,0,0];vec(off,3,-100,100,'body offset');
  for(let i=0;i<16;i++)root[i]=world[i];
  for(let r=0;r<3;r++){const p=r*4;root[p+3]=world[p]*off[0]+world[p+1]*off[1]+world[p+2]*off[2]+world[p+3];}
  for(let k=0;k<ordered.length;k++){const j=ordered[k],x=j.head?(pose?.headPitch??0):(pose?.angles?.[j.id]??0),z=j.side===null?0:(pose?.shoulderSpread?.[j.side]??0);check(Number.isFinite(x)&&Number.isFinite(z),'IMAGO3D packed pose');
   const q=pose?.jointRotationsXYZW?.[j.id];if(q!==undefined){vec(q,4,-1,1,'joint quaternion');localRotation(local,0,q[0],q[1],q[2],q[3],j.position);}
   else{const a=x*.5,b=z*.5,sa=Math.sin(a),ca=Math.cos(a),sb=Math.sin(b),cb=Math.cos(b);localRotation(local,0,sa*cb,-sa*sb,ca*sb,ca*cb,j.position);}
   mulAffine(scratch,k*16,j.parent<0?root:scratch,j.parent<0?0:j.parent*16,local,0);
  }
  let k=offset;for(const p of plan.ps){mulAffine(buffer,k,scratch,p.joint*16,p.local,0);k+=16;}for(const p of sockets){mulAffine(buffer,k,scratch,p.joint*16,p.local,0);k+=16;}return plan.layout;
 }
 return freeze({version:1,layout(lod='near'){check(plans.has(lod),'IMAGO3D packed LOD');return plans.get(lod).layout;},write,physicalEvaluation:'not-performed'});
}
// Fixed roster, reusable double buffer. The returned array is borrowed until two subsequent successful writes.
// A caller must copy it if retained. No mutable profile or native state is kept.
export function createHuman3DBatch(entries){
 check(Array.isArray(entries)&&entries.length<=10000,'IMAGO3D packed population');const seen=new Set(),compiled=new WeakMap();let count=0;
 const roster=entries.map(e=>{check(Number.isSafeInteger(e?.agentId)&&e.agentId>=0&&!seen.has(e.agentId)&&e.profile&&e.profile.identity?.agentId===e.agentId,'IMAGO3D packed identity');seen.add(e.agentId);let rig=compiled.get(e.profile);if(!rig){rig=compileHuman3D(e.profile);compiled.set(e.profile,rig);}const layout=rig.layout(e.lod??'far'),offset=count*16;count+=layout.matrixCount;return {rig,descriptor:freeze({agentId:e.agentId,offset,layout})};});
 check(count<=1000000,'IMAGO3D packed matrix budget');const descriptors=freeze(roster.map(r=>r.descriptor)),buffers=[new Float64Array(count*16),new Float64Array(count*16)];let published=0,sequence=0;
 return freeze({version:1,descriptors,matrixCount:count,bufferBytes:2*count*16*8,write(samples){check(Array.isArray(samples)&&samples.length===roster.length,'IMAGO3D packed sample coverage');const next=1-published,buffer=buffers[next];for(let i=0;i<roster.length;i++){const {rig,descriptor:d}=roster[i],s=samples[i];check(s?.agentId===d.agentId&&s.pose&&typeof s.pose==='object','IMAGO3D packed sample identity');rig.write(s.pose,{lod:d.layout.lod,world:s.world??I,buffer,offset:d.offset});}published=next;sequence++;return {version:1,sequence,descriptors,buffer,ownership:'borrowed-double-buffer',physicalEvaluation:'not-performed'};}});
}
// LOD policy is purely graphical. All levels retain 3D meshes.
export function selectHumanLOD(distanceM,previous,{nearM=15,farM=45,hysteresisM=2}={}){
 number(distanceM,0,1e9,'LOD distance');number(nearM,.01,1e9,'LOD near');number(farM,nearM,1e9,'LOD far');number(hysteresisM,0,nearM,'LOD hysteresis');check(farM-nearM>2*hysteresisM&&LODS.includes(previous),'LOD thresholds');
 if(previous==='near')return distanceM>farM+hysteresisM?'far':distanceM>nearM+hysteresisM?'mid':'near';
 if(previous==='far')return distanceM<nearM-hysteresisM?'near':distanceM<farM-hysteresisM?'mid':'far';
 return distanceM<nearM-hysteresisM?'near':distanceM>farM+hysteresisM?'far':'mid';
}
// Shared near-layout matrices; renderer chooses alpha blending or screen-door dithering.
export function humanLODTransition(rig,from,to,fraction){
 check(LODS.includes(from)&&LODS.includes(to),'LOD transition');number(fraction,0,1,'LOD fraction');
 const levels=from===to||fraction===0?[[from,1]]:fraction===1?[[to,1]]:[[from,1-fraction],[to,fraction]];
 return {version:1,matrixLayout:'near',layers:levels.map(([lod,weight])=>({lod,weight,instances:rig.layout(lod).instances.map(p=>({partId:p.partId,meshKey:p.meshKey,color:p.color,matrixIndex:p.nearIndex}))})),physicalEvaluation:'not-performed'};
}
