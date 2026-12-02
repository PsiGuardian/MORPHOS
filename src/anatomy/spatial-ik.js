// Spatial two-bone IK for geometric poses only; no physical execution or contact claim.
import {add,sub,mul,dot,cross,norm,unit,point,matrix,transform,rigidInverse} from '../core/math.js';
import {requireThat as check,vec} from '../core/validation.js';
import {humanActionPose} from './kinesis.js';
const eps=1e-10,down=[0,-1,0];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const quatMul=([x,y,z,w],[a,b,c,d])=>[w*a+x*d+y*c-z*b,w*b-x*c+y*d+z*a,w*c+x*b-y*a+z*d,w*d-x*a-y*b-z*c];
const conjugate=q=>[-q[0],-q[1],-q[2],q[3]];
function aim(a,b){
 const c=clamp(dot(a,b),-1,1);
 if(c>1-eps)return [0,0,0,1];
 if(c<-1+eps){const axis=unit(cross(a,Math.abs(a[0])<.9?[1,0,0]:[0,1,0]));return [...axis,0];}
 return unit([...cross(a,b),1+c]);
}
export function solveTwoBoneSpatial({root,target,pole,lengths}={}){
 root=vec(root,3,-100,100,'IK root');target=vec(target,3,-100,100,'IK target');pole=vec(pole,3,-100,100,'IK pole');const [a,b]=vec(lengths,2,1e-6,100,'IK lengths');
 const d=sub(target,root),distance=norm(d),direction=distance>eps?mul(d,1/distance):down;
 const lo=Math.abs(a-b),hi=a+b,r=clamp(distance,lo,hi);
 const projected=sub(sub(pole,root),mul(direction,dot(sub(pole,root),direction)));
 const fallback=Math.abs(direction[0])<.9?[1,0,0]:[0,0,1],p=norm(projected)>eps?unit(projected):unit(sub(fallback,mul(direction,dot(fallback,direction))));
 const along=r>eps?(a*a-b*b+r*r)/(2*r):0,height=Math.sqrt(Math.max(0,a*a-along*along));
 const elbow=add(root,add(mul(direction,along),mul(p,height))),end=add(root,mul(direction,r));
 const first=aim(down,unit(sub(elbow,root))),second=aim(down,unit(sub(end,elbow)));
 return {version:1,root,elbow,end,requestedTarget:target,reachable:distance>=lo-eps&&distance<=hi+eps,residualM:norm(sub(end,target)),localRotations:[first,unit(quatMul(conjugate(first),second))],physicalEvaluation:'not-performed'};
}
// Targets and pole points in organism-local coordinates. Explicit wrist/ankle targets only.
export function humanSpatialPose(profile,{base={},limbs={}}={}){
 check(profile?.version===1&&limbs&&typeof limbs==='object'&&!Array.isArray(limbs),'KINESIS spatial input');
 const pose=humanActionPose(profile,base),joints=new Map(profile.joints.map(j=>[j.id,j])),rotations={},diagnostics={};
 const table={armL:['shoulderL','elbowL','handL'],armR:['shoulderR','elbowR','handR'],legL:['hipL','kneeL','ankleL'],legR:['hipR','kneeR','ankleR']};
 for(const [name,v] of Object.entries(limbs)){
  check(Object.hasOwn(table,name)&&v&&typeof v==='object','KINESIS spatial limb');
  const [a,b,c]=table[name].map(k=>joints.get(k));check(a&&b&&c&&a.parent==='body'&&b.parent===a.id&&c.parent===b.id,'KINESIS spatial rig');
  check([b,c].every(j=>j.position[0]===0&&j.position[2]===0&&j.position[1]<0),'KINESIS spatial rest axis');
  check(![a.id,b.id,c.id].some(k=>Object.hasOwn(base.jointLimits??{},k)),'KINESIS spatial limits require a future constrained solver');
  const root=add(a.position,pose.bodyOffsetM),s=solveTwoBoneSpatial({root,target:v.target,pole:v.pole,lengths:[-b.position[1],-c.position[1]]});
  rotations[a.id]=s.localRotations[0];rotations[b.id]=s.localRotations[1];rotations[c.id]=[0,0,0,1];
  diagnostics[name]={requestedTarget:s.requestedTarget,elbow:s.elbow,end:s.end,reachable:s.reachable,residualM:s.residualM};
 }
 return {...pose,version:3,jointRotationsXYZW:rotations,spatialTargets:diagnostics,physicalEvaluation:'not-performed'};
}
