// MORPHOGENESIS v1: renderer-neutral humanoid primitives and sagittal IK.
// Inspired by ARKHE 0.0.2 makeAgent. No simulation, DOM or Three.js dependency.
export const MORPHOGENESIS_VERSION=1;
export const HUMAN_WALK_CYCLE_M=.96;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const palette={skin:0xb77e58,hair:0x523222,cloth:0x806344,elder:0xa39b8d};
export function humanMorphology({sex='unknown',stage='adult',breadth=1}={}){
 if(!['male','female','unknown'].includes(sex)||!['juvenile','adult','elder'].includes(stage)||!Number.isFinite(breadth)||breadth<.9||breadth>1.1)throw Error('Invalid humanoid morphology');
 const juvenile=stage==='juvenile',w=(sex==='female'?.91:1)*breadth,hip=.72,upper=.36,lower=.36,ankle=.07;
 const joints=[{id:'body',parent:null,position:[0,0,0]}],parts=[];
 const joint=(id,parent,position)=>joints.push({id,parent,position});
 const part=(id,parent,kind,position,size,color,detail=false)=>parts.push({id,parent,kind,position,size,color,detail});
 const ell=(id,parent,p,s,c,d)=>part(id,parent,'ellipsoid',p,s,c,d);
 const box=(id,parent,p,s,c,d)=>part(id,parent,'box',p,s,c,d);
 const {skin,cloth}=palette,hair=stage==='elder'?palette.elder:palette.hair;
 ell('torso','body',[0,1.10,0],[.58*w,.64,.36],sex==='female'||juvenile?cloth:skin);
 ell('neck','body',[0,1.40,0],[.18,.18,.18],skin);
 joint('head','body',[0,1.55,0]);
 ell('head','head',[0,0,0],[juvenile?.40:.36,.39,.35],skin);
 part('hair','head','hair-cap',[0,.004,-.003],[juvenile?.416:.376,.410,.368],hair);
 // Forward is +Z, same convention as the game camera.
 for(const sign of [-1,1])ell('eye'+sign,'head',[sign*.069,.04,.157],[.034,.027,.018],0x35271f,true);
 ell('nose','head',[0,0,.174],[.045,.065,.060],skin,true);
 box('waist','body',[0,.80,0],[.46*w,.24,.34],cloth);
 for(const [side,s] of [['L',-1],['R',1]]){
  const shoulder='shoulder'+side,elbow='elbow'+side,hand='hand'+side,h='hip'+side,k='knee'+side,f='ankle'+side;
  joint(shoulder,'body',[s*.30*w,1.31,0]);joint(elbow,shoulder,[0,-.26,0]);joint(hand,elbow,[0,-.25,0]);
  ell('upper-arm'+side,shoulder,[0,-.13,0],[.17,.30,.17],skin);ell('forearm'+side,elbow,[0,-.125,0],[.15,.28,.15],skin);ell('palm'+side,hand,[0,-.035,.015],[.12,.13,.10],skin);
  joint(h,'body',[s*.125*w,hip,0]);joint(k,h,[0,-upper,0]);joint(f,k,[0,-lower,0]);
  // Covered thigh uses cloth as its only surface: no hidden skin mesh to intersect it.
  ell('short-leg'+side,h,[0,-upper/2,0],[.23*w,upper+.055,.25],cloth);
  ell('shin'+side,k,[0,-lower/2,0],[.16,lower+.025,.17],skin);
  ell('foot'+side,f,[0,-.025,.055],[.17,.09,.26],skin);
 }
 return {version:1,sex,stage,breadth,joints,parts,leg:{hip,upper,lower,ankle},sockets:[{id:'gripR',joint:'handR',position:[0,-.065,.07]},{id:'eyes',joint:'head',position:[0,.04,.17]}],eyeHeightM:1.59};
}
export function kinesisFacing(episode){return episode?.kind==='reverse'?Math.PI:0;}
export function humanoidPose(profile,{distance=0,scale=1,moving=false,action='idle',held=false,episode=null,phase=0}={}){
 if(profile?.version!==1||!Number.isFinite(distance)||distance<0||!Number.isFinite(scale)||scale<=0)throw Error('Invalid humanoid pose');
 const {hip,upper,lower,ankle}=profile.leg,cycle=(((episode?.kind==='reverse'?-1:1)*distance/(scale*HUMAN_WALK_CYCLE_M))%1+1)%1,angles={},feet={};
 for(const [side,offset] of [['L',0],['R',.5]]){
  const p=(cycle+offset)%1,stance=p<.5;let z=0,lift=0;
  if(moving){if(stance)z=.24-.96*p;else{const u=(p-.5)*2;z=-.24+.48*(u*u*(3-2*u));lift=.10*Math.sin(Math.PI*u);}}
  const down=hip-ankle-lift,r=Math.hypot(down,z);
  const bend=Math.acos(clamp((r*r-upper*upper-lower*lower)/(2*upper*lower),-1,1));
  const thigh=-Math.atan2(z,down)-Math.atan2(lower*Math.sin(bend),upper+lower*Math.cos(bend));
  angles['hip'+side]=thigh;angles['knee'+side]=bend;angles['ankle'+side]=-thigh-bend;
  angles['shoulder'+side]=moving?.42*Math.cos(2*Math.PI*p):0;angles['elbow'+side]=-.10;
  feet[side]={z,y:ankle+lift,stance:!moving||stance};
 }
 if(!moving&&['forage','watch','talk'].includes(action)){angles.shoulderR=-.55;angles.elbowR=-.60;if(action==='talk')angles.shoulderL=-.35;}
 if(!moving&&action==='drink'){angles.shoulderR=-.92;angles.elbowR=-1.60;}if(!moving&&action==='eat'){angles.shoulderR=-.68;angles.elbowR=-1.42;}
 const shoulderSpread={L:0,R:0};let headPitch=0;
 if(!Number.isFinite(phase))throw Error('Invalid pose phase');
 if(!moving&&episode){const a=Math.max(0,Math.min(1,episode.strength)),w=Math.sin(phase*2*Math.PI),v=Math.cos(phase*2*Math.PI);
  if(episode.kind==='chicken'){angles.shoulderL=angles.shoulderR=.20*a;angles.elbowL=angles.elbowR=-1.25*a;shoulderSpread.L=-(.22+.12*w)*a;shoulderSpread.R=-shoulderSpread.L;headPitch=.23*v*a;}
  if(episode.kind==='mammoth'){angles.shoulderR=-1.05*a;angles.elbowR=(-.75+.18*w)*a;angles.shoulderL=.18*a;headPitch=.18*v*a;}
  if(episode.kind==='dance'){angles.shoulderL=(-.6+.45*w)*a;angles.shoulderR=(-.6-.45*w)*a;angles.elbowL=(-.75+.25*v)*a;angles.elbowR=(-.75-.25*v)*a;shoulderSpread.L=-.28*a;shoulderSpread.R=.28*a;headPitch=.10*w*a;}
 }
 if(held){angles.shoulderR=-.30;angles.elbowR=-.65;shoulderSpread.R=0;}
 return {angles,feet,cycle,shoulderSpread,headPitch};
}
