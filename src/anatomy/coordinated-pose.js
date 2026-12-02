// Explicit bimanual reference and shortest-arc interpolation for one unchanged rig.
import {requireThat as check,number,vec,canonical} from '../core/validation.js';
import {unit,dot,point,rigidInverse,norm,sub,quaternion} from '../core/math.js';
import {humanSpatialPose} from './spatial-ik.js';
const legacy=(pose,id)=>{const a=(id==='head'?(pose.headPitch??0):(pose.angles?.[id]??0))/2,b=(id.startsWith('shoulder')?(pose.shoulderSpread?.[id.at(-1)]??0):0)/2;return [Math.sin(a)*Math.cos(b),-Math.sin(a)*Math.sin(b),Math.cos(a)*Math.sin(b),Math.cos(a)*Math.cos(b)];};
export function humanBimanualPose(profile,{referenceFrame,targets,poles,base={}}={}){
 rigidInverse(referenceFrame);check(targets&&poles,'KINESIS bimanual targets');
 const left=point(referenceFrame,vec(targets.L,3,-100,100,'left wrist')),right=point(referenceFrame,vec(targets.R,3,-100,100,'right wrist'));
 const pose=humanSpatialPose(profile,{base,limbs:{armL:{target:left,pole:poles.L},armR:{target:right,pole:poles.R}}});
 const a=pose.spatialTargets.armL,b=pose.spatialTargets.armR;
 return {...pose,bimanual:{version:1,status:'visual-reference-not-execution',bothReachable:a.reachable&&b.reachable,requestedSeparationM:norm(sub(left,right)),resolvedSeparationM:norm(sub(a.end,b.end)),residualM:Math.max(a.residualM,b.residualM),acquiredObject:null}};
}
export function slerpJointRotation(a,b,t){
 a=quaternion(a);b=quaternion(b);number(t,0,1,'pose interpolation');
 let c=dot(a,b);if(c<0){b=b.map(x=>-x);c=-c;}
 c=Math.min(1,c);if(c>0.9995)return unit(a.map((x,i)=>x+t*(b[i]-x)));
 const theta=Math.acos(c),s=Math.sin(theta);
 return unit(a.map((x,i)=>(Math.sin((1-t)*theta)*x+Math.sin(t*theta)*b[i])/s));
}
export function interpolateHumanPose(profile,from,to,t){
 number(t,0,1,'pose interpolation');check(profile?.version===1&&Array.isArray(profile.joints)&&from&&to,'KINESIS interpolation');
 const ids=new Set(profile.joints.map(j=>j.id));check(ids.size===profile.joints.length,'KINESIS duplicate joints');
 for(const p of [from,to])check(Object.keys(p.jointRotationsXYZW??{}).every(k=>ids.has(k)),'KINESIS pose rig mismatch');
 const a=vec(from.bodyOffsetM??[0,0,0],3,-100,100,'body offset'),b=vec(to.bodyOffsetM??[0,0,0],3,-100,100,'body offset');
 const jointRotationsXYZW=Object.fromEntries(profile.joints.map(j=>[j.id,slerpJointRotation(from.jointRotationsXYZW?.[j.id]??legacy(from,j.id),to.jointRotationsXYZW?.[j.id]??legacy(to,j.id),t)]));
 // No carry-over of reachability, contacts, action execution, or other endpoint diagnostics.
 return {version:4,action:'interpolated-visual',angles:{},shoulderSpread:{L:0,R:0},headPitch:0,bodyOffsetM:a.map((x,i)=>x+(b[i]-x)*t),jointRotationsXYZW,interpolation:{version:1,fraction:t,status:'visual-reference-not-execution'},physicalEvaluation:'not-performed'};
}
