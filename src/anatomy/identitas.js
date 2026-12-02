import {humanMorphology} from './morphogenesis.js';

// IDENTITAS V2 candidate; V1 rig layout retained for pose compatibility.
function createIdentityProfile(input,baseFactory){
 const fail=()=>{throw Error('IDENTITAS invalid input');};
 if(!input||!Number.isSafeInteger(input.agentId)||input.agentId<0)fail();
 const sex=input.sex??'unknown',stage=input.stage??'unknown',growth=input.growth??null;
 if(!['male','female','unknown'].includes(sex)||!['juvenile','adult','elder','unknown'].includes(stage)||(growth!==null&&(!Number.isFinite(growth)||growth<.38||growth>1)))fail();
 // Fixed visual algorithm; not a genetic or biological trait generator.
 let seed=2166136261;for(const c of `identitas:1:${input.agentId}`)seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const vary=(a,b)=>a+(b-a)*rand();
 const visual={breadth:vary(.94,1.06),height:vary(.95,1.05),faceWidth:vary(.91,1.09),faceDepth:vary(.92,1.08),nose:vary(.85,1.15),hairStyle:Math.floor(rand()*3),hairLength:vary(.85,1.15),facialHair:rand()<.48};
 const p=baseFactory({sex:'unknown',stage:stage==='unknown'?'adult':stage,breadth:1});
 const child=stage==='juvenile',adult=stage==='adult'||stage==='elder';
 const overall=(growth??(child?.65:1))*visual.height;
 const shoulder=(adult?(sex==='male'?1.12:sex==='female'?.91:1):.94)*visual.breadth;
 const pelvis=(adult?(sex==='female'?1.12:sex==='male'?.94:1):.95)*visual.breadth;
 const skin=p.parts.find(x=>x.id==='head').color, hair=p.parts.find(x=>x.id==='hair').color;
 const scale=(v,x=1,y=1,z=1)=>[v[0]*x*overall,v[1]*y*overall,v[2]*z*overall];
 p.joints=p.joints.map(j=>({...j,position:scale(j.position,j.id.startsWith('shoulder')?shoulder:j.id.startsWith('hip')?pelvis:1)}));
 p.parts=p.parts.map(part=>{
  let x=1,y=1,z=1,kind=part.kind,color=part.color;
  if(part.id==='torso'){x=shoulder;z=visual.breadth;color=skin;}
  if(part.id==='waist'){x=pelvis;kind='ellipsoid';color=skin;}
  if(part.id.startsWith('short-leg')){x=pelvis;color=skin;}
  if(/^(upper-arm|forearm|shin)/.test(part.id))x=visual.breadth;
  if(part.parent==='head'){x=visual.faceWidth*(child?1.08:1);y=child?1.08:1;z=visual.faceDepth*(child?1.08:1);}
  const size=scale(part.size,x,y,z);
  if(part.id==='nose')size[2]*=visual.nose;
  if(part.id==='hair')size[1]*=visual.hairLength;
  return {...part,kind,color,position:scale(part.position,part.parent==='head'?x:1,part.parent==='head'?y:1,part.parent==='head'?z:1),size};
 });
 const headScale=visual.faceWidth*(child?1.08:1);
 const extra=(id,position,size,color)=>({id,parent:'head',kind:'ellipsoid',position:scale(position,headScale,child?1.08:1,visual.faceDepth),size:scale(size,headScale,1,visual.faceDepth),color,detail:true});
 if(visual.hairStyle===1)p.parts.push(extra('identitas-hair-back',[0,-.10,-.13],[.28,.34*visual.hairLength,.16],hair));
 if(visual.hairStyle===2)p.parts.push(extra('identitas-hair-top',[0,.18,-.045],[.20,.16,.22],hair));
 if(adult&&sex==='male'&&visual.facialHair)p.parts.push(extra('identitas-beard',[0,-.13,.14],[.19,.12,.08],hair));
 p.sockets=p.sockets.map(s=>({...s,position:scale(s.position,s.joint==='head'?headScale:1,s.joint==='head'&&child?1.08:1,s.joint==='head'?visual.faceDepth:1)}));
 p.leg=Object.fromEntries(Object.entries(p.leg).map(([k,v])=>[k,v*overall]));
 p.eyeHeightM=p.eyeHeightM*overall;
 return {...p,sex,stage,identity:{version:2,visualAlgorithm:1,agentId:input.agentId,native:{sex,stage,growth},visual,geometryScale:overall,provenance:'procedural-visual-not-hereditary'},equipment:[]};
}

export function humanIdentityProfile(input){return createIdentityProfile(input,humanMorphology);}
