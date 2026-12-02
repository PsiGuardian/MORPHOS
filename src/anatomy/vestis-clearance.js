// Visual clearance against explicitly selected body ellipsoids/boxes. No physical contact solver.
import {point,identity,cross,sub,norm} from '../core/math.js';
const check=(x,m)=>{if(!x)throw Error('VESTIS clearance: '+m);};
function collider(instance,clearance){
 const m=instance.matrix;
 check(Array.isArray(m)&&m.length===16&&m.every(Number.isFinite),'body matrix');
 const center=[m[3],m[7],m[11]],axes=[0,1,2].map(i=>[m[i],m[4+i],m[8+i]]);
 const lengths=axes.map(a=>norm(a));check(lengths.every(x=>x>1e-8),'degenerate body');
 const unit=axes.map((a,i)=>a.map(v=>v/lengths[i])),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
 check(Math.abs(dot(unit[0],unit[1]))+Math.abs(dot(unit[0],unit[2]))+Math.abs(dot(unit[1],unit[2]))<1e-7,'sheared body');
 const radii=lengths.map(x=>x/2+clearance),box=instance.meshKey.startsWith('box:');
 const local=p=>unit.map(a=>dot(a,sub(p,center)));
 const inside=q=>box?q.every((x,i)=>Math.abs(x)<radii[i]-1e-9):q.reduce((s,x,i)=>s+(x/radii[i])**2,0)<1-1e-9;
 const push=p=>{
  const q=local(p);if(!inside(q))return null;
  let r;
  if(box){const k=radii.map((x,i)=>x-Math.abs(q[i])).reduce((best,x,i,a)=>x<a[best]?i:best,0);r=[...q];r[k]=(q[k]<0?-1:1)*radii[k];}
  else{const n=Math.sqrt(q.reduce((s,x,i)=>s+(x/radii[i])**2,0));r=n>1e-12?q.map(x=>x/n):[radii[0],0,0];}
  return center.map((v,k)=>v+unit.reduce((s,a,i)=>s+a[k]*r[i],0));
 };
 return {push,inside:p=>inside(local(p))};
}
export function clearEquipmentVertices(equipment,bodyFrame,{bodyPartIds,clearanceM=.005,iterations=6,maxDisplacementM=.08}={}){
 check(equipment?.status==='projected'&&Array.isArray(equipment.parts),'projected acquisition required');
 check(Array.isArray(bodyPartIds)&&bodyPartIds.length>0&&bodyPartIds.length<=64&&new Set(bodyPartIds).size===bodyPartIds.length,'explicit collider selection');
 check(Number.isFinite(clearanceM)&&clearanceM>=0&&clearanceM<=.05&&Number.isSafeInteger(iterations)&&iterations>=1&&iterations<=16&&Number.isFinite(maxDisplacementM)&&maxDisplacementM>=0&&maxDisplacementM<=.5,'limits');
 const c=bodyPartIds.map(id=>{const p=bodyFrame.instances.find(x=>x.partId===id);check(p&&/^(ellipsoid|box):/.test(p.meshKey),'unknown body primitive');return collider(p,clearanceM);});
 let corrected=0,unresolved=0,maxMove=0;
 const parts=equipment.parts.map(part=>{
  check(Array.isArray(part.positions)&&part.positions.length%3===0&&Array.isArray(part.indices)&&part.indices.length%3===0,'mesh');
  const positions=[],normals=new Array(part.positions.length).fill(0),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<part.positions.length;i+=3){
   const start=point(part.matrix,part.positions.slice(i,i+3));let p=start;
   for(let j=0;j<iterations;j++){let moved=false;for(const x of c){const q=x.push(p);if(q&&norm(sub(q,start))<=maxDisplacementM){p=q;moved=true;}}if(!moved)break;}
   const d=norm(sub(p,start));if(d>1e-10)corrected++;maxMove=Math.max(maxMove,d);if(c.some(x=>x.inside(p)))unresolved++;
   p.forEach((v,k)=>{lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v);});positions.push(...p);
  }
  for(let i=0;i<part.indices.length;i+=3){const ids=part.indices.slice(i,i+3);check(ids.every(k=>Number.isSafeInteger(k)&&k>=0&&3*k<positions.length),'index');const [a,b,z]=ids.map(k=>positions.slice(k*3,k*3+3)),n=cross(sub(b,a),sub(z,a));for(const k of ids)for(let j=0;j<3;j++)normals[k*3+j]+=n[j];}
  let degenerateNormals=0;for(let i=0;i<normals.length;i+=3){const n=norm(normals.slice(i,i+3));if(n<=1e-14){degenerateNormals++;normals[i+1]=1;}else for(let k=0;k<3;k++)normals[i+k]/=n;}
  return {...part,positions,normals,matrix:identity(),bounds:{min:lo,max:hi},volumeM3:null,analyticVolumeM3:null,degenerateNormals};
 });
 return {...equipment,parts,clearance:{version:1,correctedVertices:corrected,unresolvedVertices:unresolved,maxDisplacementM:maxMove,method:'bounded vertex projection, not triangle clearance'},collisionEvaluation:'not-certified',physicalEvaluation:'not-performed'};
}
