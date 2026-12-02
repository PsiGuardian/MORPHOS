// IMAGO 3D: shared unit meshes, per-part affine instances, no sprites or renderer dependencies.
import {matrix,transform,mm,rigidInverse,identity} from '../core/math.js';
import {primitive} from '../geometry/primitives.js';
const meshes=new Map();
const lods={near:[16,12],mid:[12,8],far:[8,6]};
function unitRound(kind,lod){
 const [segments,rings]=lods[lod],cap=kind==='hair-cap',positions=[],normals=[],indices=[];
 const vertex=(x,y,z)=>{const i=positions.length/3;positions.push(x*.5,y*.5,z*.5);normals.push(x,y,z);return i;};
 const top=vertex(0,1,0),rows=[];
 for(let j=1;j<=(cap?rings:rings-1);j++){
  const phi=(cap?Math.PI/2:Math.PI)*j/rings,row=[];
  for(let k=0;k<segments;k++){const a=2*Math.PI*k/segments;row.push(vertex(Math.sin(phi)*Math.cos(a),Math.cos(phi),Math.sin(phi)*Math.sin(a)));}
  rows.push(row);
 }
 for(let k=0;k<segments;k++){const n=(k+1)%segments;indices.push(top,rows[0][n],rows[0][k]);}
 for(let j=1;j<rows.length;j++)for(let k=0;k<segments;k++){const n=(k+1)%segments,a=rows[j-1],b=rows[j];indices.push(a[k],a[n],b[k],a[n],b[n],b[k]);}
 if(!cap){const bottom=vertex(0,-1,0),a=rows.at(-1);for(let k=0;k<segments;k++)indices.push(a[k],a[(k+1)%segments],bottom);}
 return {positions,normals,indices};
}
export function humanUnitMesh(kind,lod='near'){
 if(!['box','ellipsoid','hair-cap'].includes(kind)||!Object.hasOwn(lods,lod))throw Error('IMAGO3D mesh key');
 const key=kind+':'+lod;
 if(!meshes.has(key)){const m=kind==='box'?primitive({kind:'box',sizeM:[1,1,1]}):unitRound(kind,lod);meshes.set(key,Object.freeze({key,positions:Object.freeze(m.positions),normals:Object.freeze(m.normals),indices:Object.freeze(m.indices)}));}
 return meshes.get(key);
}
const rot=(x,z)=>{const a=x/2,b=z/2;return [Math.sin(a)*Math.cos(b),-Math.sin(a)*Math.sin(b),Math.cos(a)*Math.sin(b),Math.cos(a)*Math.cos(b)];};
export function human3DInstances(profile,pose,{lod='near',world=identity(),includeJointFrames=false}={}){
 if(profile?.version!==1||!Object.hasOwn(lods,lod)||!Array.isArray(profile.joints)||!Array.isArray(profile.parts)||profile.joints.length>64||profile.parts.length>256)throw Error('IMAGO3D profile');
 rigidInverse(world);
 const joints=new Map(profile.joints.map(j=>[j.id,j])),matrices=new Map(),active=new Set();
 if(joints.size!==profile.joints.length)throw Error('IMAGO3D duplicate joint');
 const root=mm(world,matrix(transform(pose?.bodyOffsetM??[0,0,0])));
 const resolve=id=>{
  if(matrices.has(id))return matrices.get(id);
  const j=joints.get(id);if(!j||active.has(id))throw Error('IMAGO3D invalid joint hierarchy');
  active.add(id);
  const x=id==='head'?(pose?.headPitch??0):(pose?.angles?.[id]??0),z=id.startsWith('shoulder')?(pose?.shoulderSpread?.[id.at(-1)]??0):0;
  if(!Number.isFinite(x)||!Number.isFinite(z))throw Error('IMAGO3D invalid pose');
  const m=mm(j.parent===null?root:resolve(j.parent),matrix(transform(j.position,pose?.jointRotationsXYZW?.[id]??rot(x,z))));
  active.delete(id);matrices.set(id,m);return m;
 };
 const ids=new Set(),instances=[];
 for(const p of profile.parts){if(ids.has(p.id))throw Error('IMAGO3D duplicate part');ids.add(p.id);if(lod==='far'&&p.detail)continue;const mesh=humanUnitMesh(p.kind,lod);instances.push({partId:p.id,meshKey:mesh.key,color:p.color,matrix:mm(resolve(p.parent),matrix(transform(p.position,[0,0,0,1],p.size)))});}
 const sockets=Object.fromEntries((profile.sockets??[]).map(s=>[s.id,mm(resolve(s.joint),matrix(transform(s.position)))]));
 return {version:1,lod,instances,sockets,...(includeJointFrames?{jointFrames:Object.fromEntries(profile.joints.map(j=>[j.id,resolve(j.id)]))}:{}),physicalEvaluation:'not-performed'};
}
export function diffHuman3DInstances(previous,next){
 const a=new Map(previous.instances.map(p=>[p.partId,p])),b=new Map(next.instances.map(p=>[p.partId,p]));
 const upsert=next.instances.filter(p=>{const q=a.get(p.partId);return !q||q.meshKey!==p.meshKey||q.color!==p.color||p.matrix.some((v,i)=>v!==q.matrix[i]);});
 return {version:1,upsert,remove:previous.instances.filter(p=>!b.has(p.partId)).map(p=>p.partId)};
}
