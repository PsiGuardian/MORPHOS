// ANATOMIA · local channels on two homologous rigid skeletons.
// Pure representation: no renderer, physics, asset identity or clock.
import {add,sub,norm,mul,cross,quaternion} from '../core/math.js';
import {requireThat as check,fields,id,vec,number} from '../core/validation.js';
const I=[0,0,0,1];
const inverse=([x,y,z,w])=>[-x,-y,-z,w];
const product=([x,y,z,w],[a,b,c,d])=>[
 w*a+x*d+y*c-z*b,w*b-x*c+y*d+z*a,w*c+x*b-y*a+z*d,w*d-x*a-y*b-z*c
];
const normalize=q=>{
 const a=vec(q,4,-1.001,1.001,'rig rotation'),n=norm(a);
 check(Math.abs(n-1)<=1e-4,'rig rotation not near unit');
 return quaternion(mul(a,1/n));
};
const rotate=(q,v)=>{const u=q.slice(0,3),t=mul(cross(u,v),2);return add(v,add(mul(t,q[3]),cross(u,t)));};
function rig(joints){
 check(Array.isArray(joints)&&joints.length>0&&joints.length<=256,'rig joint budget');
 const map=new Map();
 for(const j of joints){
  fields(j,['id','parentId','position','rotation','scale']);
  id(j.id);check(!map.has(j.id),'duplicate rig joint');
  if(j.parentId!==null)id(j.parentId);
  const position=vec(j.position,3,-100,100,'joint position'),rotation=normalize(j.rotation),scale=vec(j.scale,3,.9999,1.0001,'near-unit joint scale');
  map.set(j.id,{parentId:j.parentId,position,rotation,scale});
 }
 check([...map.values()].filter(j=>j.parentId===null).length===1,'rig must have one root');
 const active=new Set(),world=new Map();
 function visit(key){
  if(world.has(key))return world.get(key);
  check(map.has(key)&&!active.has(key),'missing parent or rig cycle');
  active.add(key);const j=map.get(key),q=j.parentId===null?j.rotation:normalize(product(visit(j.parentId),j.rotation));
  active.delete(key);world.set(key,q);return q;
 }
 for(const key of map.keys())visit(key);
 return {map,world};
}
function trackData(values,stride){
 check((Array.isArray(values)||ArrayBuffer.isView(values)&&!(values instanceof DataView))&&values.length>0&&values.length%stride===0&&values.length<=400000,'rig track budget');
 return values;
}
// Both rigs must describe the same joint IDs, hierarchy and external frame.
// Non-uniform scale, missing joints, animated scale and undeclared animated
// translations are deliberately refused rather than silently distorted.
export function prepareRigidRigRetarget(source,target,{translationJoints=[],positionToleranceM=1e-5,scaleTolerance=1e-5}={}){
 number(positionToleranceM,0,.001,'position tolerance');number(scaleTolerance,0,.001,'scale tolerance');
 const s=rig(source),t=rig(target);check(s.map.size===t.map.size,'rig sizes differ');
 for(const [key,j] of s.map)check(t.map.has(key)&&t.map.get(key).parentId===j.parentId,'rig topology differs: '+key);
 check(Array.isArray(translationJoints)&&translationJoints.length<=s.map.size,'translation joints');
 const movable=new Set(translationJoints);check(movable.size===translationJoints.length&&[...movable].every(k=>s.map.has(k)),'invalid translation joint');
 // Ai = inverse(source bind world rotation) * target bind world rotation.
 const alignment=new Map();
 for(const key of s.map.keys())alignment.set(key,normalize(product(inverse(s.world.get(key)),t.world.get(key))));
 function mapTrack(key,property,values){
  const a=s.map.get(key),b=t.map.get(key);check(a&&b,'unknown rig joint');
  const parent=a.parentId===null?I:alignment.get(a.parentId),parentInverse=inverse(parent);
  if(property==='quaternion'){
   trackData(values,4);const out=new Float64Array(values.length);
   for(let i=0;i<values.length;i+=4){
    const q=normalize(Array.from(values.slice(i,i+4)));
    // Qt = inv(Aparent) * Qs * Ai. Constant frame changes commute with slerp.
    out.set(normalize(product(product(parentInverse,q),alignment.get(key))),i);
   }
   return {constant:false,values:out};
  }
  check(property==='position'||property==='scale','unsupported rig property');trackData(values,3);
  const moving=property==='position'&&movable.has(key),restA=a[property],restB=b[property];
  const out=new Float64Array(moving?values.length:3);
  for(let i=0;i<values.length;i+=3){
   const value=vec(Array.from(values.slice(i,i+3)),3,-100,100,'rig channel'),delta=sub(value,restA);
   if(moving)out.set(add(restB,rotate(parentInverse,delta)),i);
   else check(norm(delta)<=(property==='scale'?scaleTolerance:positionToleranceM),'unsupported animated '+property+': '+key);
  }
  if(!moving)out.set(restB);
  return {constant:!moving,values:out};
 }
 return Object.freeze({version:1,jointCount:s.map.size,mapTrack});
}
