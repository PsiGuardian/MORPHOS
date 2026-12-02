// COMPOSITIO C20-G: continuous scalar joint targets in explicit roles, no gesture catalogue.
import {id,fields,number,integer,canonical} from '../core/validation.js';
import {solveTwoBoneSpatial} from './spatial-ik.js';
const cp=structuredClone,check=(x,m)=>{if(!x)throw Error('MORPHOS GESTUS: '+m);},eq=(a,b)=>canonical(a)===canonical(b);
const order=(a,b)=>a<b?-1:a>b?1:0;
function schema(channels){
 check(Array.isArray(channels)&&channels.length>=1&&channels.length<=32,'channel budget');
 const seen=new Set();for(const c of channels){fields(c,['role','unit','min','max']);id(c.role);check(!seen.has(c.role)&&['rad','m'].includes(c.unit),'unique scalar role');seen.add(c.role);number(c.min,-100,100,'minimum');number(c.max,-100,100,'maximum');check(c.min<c.max,'channel limits');}
 return [...cp(channels)].sort((a,b)=>order(a.role,b.role));
}
function values(v,channels){
 check(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===channels.length,'complete targets');
 for(const c of channels){check(Object.hasOwn(v,c.role),'missing target');number(v[c.role],c.min,c.max,'target coordinate');}return cp(v);
}
export function composeGestureSequence(channels,clips){
 const c=schema(channels);check(Array.isArray(clips)&&clips.length>=1&&clips.length<=32,'clip budget');
 const frames=[];let offset=0;
 for(const clip of clips){
  fields(clip,['durationS','frames']);number(clip.durationS,.001,3600,'duration');
  check(Array.isArray(clip.frames)&&clip.frames.length>=2&&clip.frames.length<=64,'keyframe budget');
  let last=-1;
  for(const [i,f] of clip.frames.entries()){
   fields(f,['timeS','targets']);number(f.timeS,0,clip.durationS,'keyframe time');check(f.timeS>last&&(i!==0||f.timeS===0)&&(i!==clip.frames.length-1||f.timeS===clip.durationS),'strict keyframe endpoints');
   last=f.timeS;const targets=values(f.targets,c);
   if(i===0&&frames.length){check(eq(frames.at(-1).targets,targets),'discontinuous gesture seam');continue;}
   frames.push({timeS:offset+f.timeS,targets});
  }
  offset+=clip.durationS;check(Number.isFinite(offset)&&offset<=3600&&frames.length<=64,'sequence budget');
 }
 return {version:1,contract:'C20-gesture',channels:c,durationS:offset,frames,interpolation:'linear-scalar',physicalEvaluation:'not-performed'};
}
export function sampleGestureSequence(sequence,timeS){
 check(sequence?.version===1&&sequence.contract==='C20-gesture','sequence contract');
 const c=schema(sequence.channels);number(timeS,0,sequence.durationS,'sample time');
 // Validate supplied serialized sequence as a single clip before evaluating it.
 const rebuilt=composeGestureSequence(c,[{durationS:sequence.durationS,frames:sequence.frames}]);check(eq(rebuilt,sequence),'sequence normalization');
 const i=sequence.frames.findIndex(f=>f.timeS>=timeS);check(i>=0,'sample coverage');const b=sequence.frames[i];if(i===0||b.timeS===timeS)return cp(b.targets);
 const a=sequence.frames[i-1],u=(timeS-a.timeS)/(b.timeS-a.timeS);
 return Object.fromEntries(c.map(k=>[k.role,a.targets[k.role]+u*(b.targets[k.role]-a.targets[k.role])]));
}
export function bindGestureTargets(sequence,timeS,descriptor,mapping){
 const targets=sampleGestureSequence(sequence,timeS);
 check(descriptor?.contract==='C20-observed-composition'&&Array.isArray(mapping)&&mapping.length===sequence.channels.length,'binding scope');
 const used=new Set(),roles=new Set();
 const bindings=mapping.map(m=>{
  fields(m,['role','jointId']);id(m.role);id(m.jointId);const c=sequence.channels.find(c=>c.role===m.role),j=descriptor.joints.find(j=>j.sourceId===m.jointId);
  check(c&&j?.coordinate&&Number.isFinite(j.coordinate.value)&&!used.has(m.jointId)&&!roles.has(m.role)&&c.unit===j.coordinate.unit&&c.min>=j.coordinate.min&&c.max<=j.coordinate.max,'native joint limits/units');used.add(m.jointId);roles.add(m.role);
  return {role:m.role,jointId:m.jointId,unit:c.unit,target:targets[m.role]};
 });
 return {version:1,contract:'C20-gesture-targets',worldId:descriptor.worldId,expectedRevision:descriptor.physicalRevision,timeS,bindings,status:'geometric-targets-not-commands'};
}
// Reuse the generic spatial solver without humanoid or action-name presets.
export function composeSpatialGesture(samples){
 check(Array.isArray(samples)&&samples.length>=1&&samples.length<=64,'spatial sample budget');let prior=-1;
 return {version:1,contract:'C20-spatial-targets',samples:samples.map(s=>{fields(s,['timeS','root','target','pole','lengths']);number(s.timeS,0,3600,'time');check(s.timeS>prior,'ordered samples');prior=s.timeS;const {timeS,...pose}=s;return {timeS,solution:solveTwoBoneSpatial(pose)};}),physicalEvaluation:'not-performed'};
}
