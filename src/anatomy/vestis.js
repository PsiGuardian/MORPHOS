// VESTIS V1: read-only projection of an acquisition returned by a trusted host port.
import {jsonData,id,requireThat as check} from '../core/validation.js';
import {compileShape} from '../geometry/compiler.js';
import {attachRigid} from './attachment.js';
import {mm,point,rigidInverse,identity,cross,sub,norm} from '../core/math.js';
export async function resolveWornEquipment({ownerId,itemId,bodySocket,objectSocket,bodyMatrix},authorityPort,registry){
 id(ownerId);id(itemId);id(bodySocket);id(objectSocket);
 check(typeof authorityPort==='function','VESTIS trusted authority port required');
 const r=await authorityPort({version:1,command:'observe-acquired',ownerId,itemId});
 if(r==null)return {version:1,status:'unavailable',parts:[]};
 jsonData(r);
 check(r.version===1&&r.ownerId===ownerId&&r.itemId===itemId,'VESTIS acquisition identity');
 if(r.status!=='acquired')return {version:1,status:'unavailable',parts:[]};
 check(r.design?.status==='confirmed'&&typeof r.authority==='string'&&r.authority.length>0,'VESTIS confirmed design required');
 const shape=compileShape(r.design,registry),m=attachRigid(shape,objectSocket,bodyMatrix);
 return {version:1,status:'projected',ownerId,itemId,bodySocket,authority:r.authority,parts:shape.parts.map(p=>{const matrix=mm(m,p.matrix),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(let i=0;i<p.positions.length;i+=3){const q=point(matrix,p.positions.slice(i,i+3));check(q.every(Number.isFinite),'VESTIS placed bounds');q.forEach((x,k)=>{min[k]=Math.min(min[k],x);max[k]=Math.max(max[k],x);});}return {...p,matrix,bounds:{min,max}};}),collisionEvaluation:'not-performed'};
}

// Explicit renderer-neutral skin binding, not a textile mechanics solver.
export async function resolveSkinnedEquipment({ownerId,itemId,bindPlacement,bindFrames,poseFrames,bindings},authorityPort,registry){
 id(ownerId);id(itemId);check(typeof authorityPort==='function','VESTIS trusted authority port required');
 const r=await authorityPort({version:1,command:'observe-acquired',ownerId,itemId});
 if(r==null)return {version:1,status:'unavailable',parts:[]};
 jsonData(r);check(r.version===1&&r.ownerId===ownerId&&r.itemId===itemId,'VESTIS acquisition identity');
 if(r.status!=='acquired')return {version:1,status:'unavailable',parts:[]};
 check(r.design?.status==='confirmed'&&typeof r.authority==='string'&&r.authority.length>0,'VESTIS confirmed design required');
 rigidInverse(bindPlacement);
 const shape=compileShape(r.design,registry);
 check(bindings&&typeof bindings==='object'&&Object.keys(bindings).length===shape.parts.length,'VESTIS binding coverage');
 const deltas=new Map();
 function delta(j){id(j);if(!deltas.has(j)){check(Object.hasOwn(bindFrames,j)&&Object.hasOwn(poseFrames,j),'VESTIS joint frame missing');rigidInverse(poseFrames[j]);deltas.set(j,mm(poseFrames[j],rigidInverse(bindFrames[j])));}return deltas.get(j);}
 const parts=shape.parts.map(part=>{
  check(Object.hasOwn(bindings,part.nodeId),'VESTIS binding missing');
  const b=bindings[part.nodeId];check(b&&['rigid','blend'].includes(b.kind),'VESTIS skin binding');
  const from=delta(b.fromJoint),to=b.kind==='blend'?delta(b.toJoint):from;
  if(b.kind==='blend')check([0,1,2].includes(b.axis)&&Number.isFinite(b.minM)&&Number.isFinite(b.maxM)&&b.maxM>b.minM,'VESTIS blend interval');
  const positions=[],normals=new Array(part.positions.length).fill(0),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<part.positions.length;i+=3){
   const local=point(part.matrix,part.positions.slice(i,i+3)),rest=point(bindPlacement,local),a=point(from,rest),z=point(to,rest);
   const w=b.kind==='blend'?Math.max(0,Math.min(1,(local[b.axis]-b.minM)/(b.maxM-b.minM))):0;
   const q=a.map((v,k)=>(1-w)*v+w*z[k]);check(q.every(x=>Number.isFinite(x)&&Math.abs(x)<=100),'VESTIS deformed bounds');
   q.forEach((v,k)=>{lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v);});positions.push(...q);
  }
  for(let i=0;i<part.indices.length;i+=3){
   const tri=part.indices.slice(i,i+3),[a,b,c]=tri.map(k=>positions.slice(3*k,3*k+3)),n=cross(sub(b,a),sub(c,a));check(norm(n)>1e-14,'VESTIS degenerate triangle');
   for(const k of tri)for(let j=0;j<3;j++)normals[3*k+j]+=n[j];
  }
  for(let i=0;i<normals.length;i+=3){const n=norm(normals.slice(i,i+3));check(n>1e-14,'VESTIS normal');for(let k=0;k<3;k++)normals[i+k]/=n;}
  return {...part,positions,normals,matrix:identity(),bounds:{min:lo,max:hi},analyticVolumeM3:null,volumeM3:null};
 });
 return {version:1,status:'projected',ownerId,itemId,authority:r.authority,parts,collisionEvaluation:'not-performed',physicalEvaluation:'not-performed'};
}
// Conservative broad-phase diagnostics, never penetration depth or physical contact.
export function equipmentOverlapCandidates(equipment,bodyBounds){
 check(Array.isArray(bodyBounds)&&bodyBounds.length<=256,'VESTIS body bounds');
 const valid=b=>b&&['min','max'].every(k=>Array.isArray(b[k])&&b[k].length===3&&b[k].every(Number.isFinite))&&b.min.every((v,k)=>v<=b.max[k]);
 check(bodyBounds.every(b=>valid(b.bounds))&&equipment?.parts?.every(p=>valid(p.bounds)),'VESTIS invalid bounds');
 const pairs=[];for(const a of equipment.parts)for(const b of bodyBounds)if(a.bounds.min.every((v,k)=>v<b.bounds.max[k]&&b.bounds.min[k]<a.bounds.max[k]))pairs.push({equipmentPart:a.nodeId,bodyPart:b.id});
 return {version:1,pairs,method:'AABB candidates only'};
}
