// MANUS v1: optional visual hand articulation, no biological or physical authority.
import {requireThat as check,fields,number} from '../core/validation.js';
import {unit} from '../core/math.js';
const fingers=['thumb','index','middle','ring','little'];
const axis=(a,i)=>[0,1,2].map(k=>k===i?Math.sin(a/2):0).concat(Math.cos(a/2));
const mulQ=([x,y,z,w],[a,b,c,d])=>[w*a+x*d+y*c-z*b,w*b-x*c+y*d+z*a,w*c+x*b-y*a+z*d,w*d-x*a-y*b-z*c];
export function articulateHumanHands(profile){
 check(profile?.version===1&&profile.identity?.version===2&&!profile.handRig,'MANUS identity profile required');
 const p=structuredClone(profile),s=p.identity.geometryScale;number(s,.01,10,'MANUS scale');
 for(const [side,sign] of [['L',-1],['R',1]]){
  const palm=p.parts.find(x=>x.id==='palm'+side);check(palm&&p.joints.some(j=>j.id==='hand'+side),'MANUS palm');
  for(const [i,name] of fingers.entries()){
   const thumb=i===0,length=(thumb?.060:[.076,.084,.078,.061][i-1])*s,ratios=thumb?[.40,.33,.27]:[.45,.32,.23],width=(thumb?.023:.018)*s;
   const prefix='digit-'+side+'-'+name;
   for(let k=0;k<3;k++){
    const id=prefix+'-'+k,l=length*ratios[k];
    const position=k===0?[sign*(thumb?-.052:(i-2.5)*.026)*s,(thumb?-.045:-.090)*s,(thumb?.025:.015)*s]:[0,-length*ratios[k-1],0];
    p.joints.push({id,parent:k===0?'hand'+side:prefix+'-'+(k-1),position});
    p.parts.push({id,parent:id,kind:'ellipsoid',position:[0,-l/2,0],size:[width*(1-.12*k),l*1.12,width*(1-.10*k)],color:palm.color,detail:true});
   }
   p.sockets.push({id:'tip-'+side+'-'+name,joint:prefix+'-2',position:[0,-length*ratios[2],0]});
  }
 }
 p.handRig={version:1,geometry:'procedural-visual',digitsPerHand:5,segmentsPerDigit:3};return p;
}
// Flexion and spread are explicit visual control parameters, not measured joint limits.
export function humanFingerPose(profile,pose,controls={}){
 check(profile?.handRig?.version===1&&pose&&typeof pose==='object','MANUS rig/pose');
 fields(controls,[],['L','R']);const q={...pose.jointRotationsXYZW};
 for(const [side,sign] of [['L',-1],['R',1]]){
  const hand=controls[side]??{};fields(hand,[],fingers);
  for(const name of fingers){
   const f=hand[name]??{};fields(f,[],['flexion','spread','opposition']);
   const flex=f.flexion??[0,0,0];check(Array.isArray(flex)&&flex.length===3,'MANUS flexion');
   flex.forEach(v=>number(v,0,Math.PI*.75,'MANUS flexion'));
   const spread=number(f.spread??0,-.35,.35,'MANUS spread'),opp=number(f.opposition??0,0,1,'MANUS opposition');
   check(name==='thumb'||opp===0,'MANUS opposition only for thumb');
   for(let k=0;k<3;k++){
    let rotation=axis(-flex[k],0);
    if(k===0){rotation=mulQ(axis(sign*(name==='thumb'?.65+spread:spread),2),rotation);if(name==='thumb')rotation=mulQ(axis(sign*opp*.9,1),rotation);}
    q['digit-'+side+'-'+name+'-'+k]=unit(rotation);
   }
  }
 }
 return {...pose,jointRotationsXYZW:q,handPose:{version:1,status:'visual-reference-not-execution'},physicalEvaluation:'not-performed'};
}
