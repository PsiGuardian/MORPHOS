// KINESIS v2 candidate: sagittal geometric targets, not physical contact validation.
import {humanoidPose,HUMAN_WALK_CYCLE_M} from './morphogenesis.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
export function humanActionPose(profile,{action='idle',phase=0,distance=0,handTargets={},jointLimits={}}={}){
 if(profile?.version!==1||!finite(phase,0,1)||!finite(distance,0,1e9)||!['idle','walk','run','crouch','kneel','sit','grasp','carry','dig','assemble','tool','demonstrate'].includes(action))throw Error('KINESIS input');
 const s=profile.identity?.geometryScale??1;
 if(!finite(s,.01,10))throw Error('KINESIS scale');
 const moving=action==='walk'||action==='run';
 // Legacy pose initializes head/arm states. New foot targets are calculated in profile units.
 const out=humanoidPose(profile,{distance:distance/s,moving:false,phase});
 const {hip,upper,lower,ankle}=profile.leg;
 if(![hip,upper,lower,ankle].every(v=>finite(v,1e-6,100)))throw Error('KINESIS leg');
 const stride=(action==='run'?1.25:1)*HUMAN_WALK_CYCLE_M*s;
 const cycle=(distance/stride)%1;out.cycle=cycle;
 const drop=({crouch:.22,kneel:.36,sit:.30}[action]??0)*s;
 out.bodyOffsetM=[0,-drop,0];out.targets={hands:{},feet:{}};out.limitClamps=[];
 for(const [side,off] of [['L',0],['R',.5]]){
  const q=(cycle+off)%1,stance=q<.5;
  let z=0,lift=0;
  if(moving){z=stride*.25*(stance?1-4*q:-Math.cos(Math.PI*(q-.5)*2));lift=stance?0:(action==='run'?.17:.10)*s*Math.sin(Math.PI*(q-.5)*2);}
  if(action==='sit')z=.27*s;
  if(action==='kneel'&&side==='L')z=-.18*s;
  const down=hip-drop-ankle-lift,r=Math.hypot(down,z);
  const bend=Math.acos(clamp((r*r-upper*upper-lower*lower)/(2*upper*lower),-1,1));
  const thigh=-Math.atan2(z,down)-Math.atan2(lower*Math.sin(bend),upper+lower*Math.cos(bend));
  Object.assign(out.angles,{['hip'+side]:thigh,['knee'+side]:bend,['ankle'+side]:-thigh-bend});
  out.feet[side]={z,y:ankle+lift,stance:!moving||stance};
  out.targets.feet[side]={zM:z,yM:ankle+lift,reachable:r<=upper+lower&&r>=Math.abs(upper-lower)};
  if(moving)out.angles['shoulder'+side]=.42*Math.cos(2*Math.PI*q);
  const preset={grasp:[-.65,-.8],carry:[-.45,-1.15],dig:[-.8+.35*Math.sin(phase*2*Math.PI),-.8],assemble:[-.55,-1.1],tool:[-.9+.4*Math.sin(phase*2*Math.PI),-.9],demonstrate:[-.65,-.5]}[action];
  if(preset&&(side==='R'||['carry','dig','assemble'].includes(action))){out.angles['shoulder'+side]=preset[0];out.angles['elbow'+side]=preset[1];}
  if(Object.hasOwn(handTargets,side)){
   const t=handTargets[side],a=profile.joints.find(j=>j.id==='elbow'+side),b=profile.joints.find(j=>j.id==='hand'+side);
   if(!t||!finite(t.downM,-100,100)||!finite(t.forwardM,-100,100)||!a||!b)throw Error('KINESIS hand target');
   const l1=Math.hypot(...a.position),l2=Math.hypot(...b.position),r=Math.hypot(t.downM,t.forwardM);
   const elbow=-Math.acos(clamp((r*r-l1*l1-l2*l2)/(2*l1*l2),-1,1));
   out.angles['shoulder'+side]=-Math.atan2(t.forwardM,t.downM)-Math.atan2(l2*Math.sin(elbow),l1+l2*Math.cos(elbow));
   out.angles['elbow'+side]=elbow;
   out.targets.hands[side]={...t,reachable:r<=l1+l2&&r>=Math.abs(l1-l2)};
  }
 }
 for(const [id,b] of Object.entries(jointLimits)){
  if(!Object.hasOwn(out.angles,id)||!Array.isArray(b)||b.length!==2||!finite(b[0],-Math.PI,Math.PI)||!finite(b[1],-Math.PI,Math.PI)||b[0]>b[1])throw Error('KINESIS joint limit');
  const v=out.angles[id];out.angles[id]=clamp(v,...b);if(v!==out.angles[id])out.limitClamps.push(id);
 }
 return {...out,version:2,action,physicalEvaluation:'not-performed'};
}
