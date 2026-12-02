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

function faciesCorpus(profile){
 const p=profile, {agentId,visual,native,geometryScale:s}=p.identity;
 let seed=2166136261; for(const c of `facies:1:${agentId}`)seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;
 const range=(a,b)=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return a+(b-a)*seed/4294967296;};
 const detail={jaw:range(.84,1.15),chin:range(.85,1.15),cheeks:range(.88,1.12),eyeSpacing:range(.9,1.1),brow:range(.85,1.15),mouth:range(.85,1.15),ear:range(.85,1.15),limbBreadth:range(.89,1.11),trunkDepth:range(.9,1.1),hairVolume:range(.9,1.1)};
 const byId=new Map(p.parts.map(q=>[q.id,q]));
 const head=byId.get('head'), skin=head.color,hair=byId.get('hair').color;
 const [w,h,d]=head.size;
 const adult=native.stage==='adult'||native.stage==='elder';
 const add=(id,parent,position,size,color,detail=true)=>p.parts.push({id,parent,kind:'ellipsoid',position,size,color,detail});
 // Facial features expressed relative to the actual cranial envelope.
 for(const side of [-1,1]){
  const eye=byId.get('eye'+side);eye.position[0]=side*w*.19*detail.eyeSpacing;
  const x=eye.position[0],y=eye.position[1];eye.position[2]=d*.5*Math.sqrt(Math.max(0,1-(2*x/w)**2-(2*y/h)**2));
  add('facies-brow'+side,'head',[x,h*.19,d*.43],[w*.20*detail.brow,h*.038,d*.055],hair);
  add('facies-cheek'+side,'head',[side*w*.26,-h*.10,d*.35],[w*.25*detail.cheeks,h*.22,d*.20],skin);
  add('facies-ear'+side,'head',[side*w*.49,-h*.02,-d*.025],[w*.15*detail.ear,h*.25*detail.ear,d*.20],skin);
 }
 add('facies-jaw','head',[0,-h*.28,d*.12],[w*.72*detail.jaw,h*.39,d*.69],skin);
 add('facies-chin','head',[0,-h*.43,d*.20],[w*.34*detail.chin,h*.17,d*.32],skin);
 add('facies-mouth','head',[0,-h*.25,d*.47],[w*.31*detail.mouth,h*.045,d*.04],0x754a39);
 const cap=byId.get('hair');cap.size[0]*=detail.hairVolume;cap.size[2]*=detail.hairVolume;
 if(visual.hairStyle===1)for(const side of [-1,1])add('facies-lock'+side,'head',[side*w*.44,-h*.15,-d*.13],[w*.19,h*.53*visual.hairLength,d*.37],hair);
 if(visual.hairStyle===2)for(const side of [-1,1])add('facies-crown'+side,'head',[side*w*.20,h*.39,-d*.13],[w*.32,h*.27,d*.46],hair);
 const torso=byId.get('torso');torso.size[2]*=detail.trunkDepth;
 const waist=byId.get('waist');waist.size[2]*=detail.trunkDepth;
 for(const part of p.parts)if(/^(upper-arm|forearm|shin|short-leg)/.test(part.id)){part.size[0]*=detail.limbBreadth;part.size[2]*=detail.limbBreadth;}
 // Add a continuous abdominal transition, not an item of equipment.
 add('corpus-abdomen','body',[0,(torso.position[1]+waist.position[1])*.5,0],[Math.min(torso.size[0],waist.size[0])*.96,.30*s,Math.min(torso.size[2],waist.size[2])*.98],skin,false);
 // Adult chest contour convention; no sex inference from geometry.
 if(adult&&native.sex==='female')for(const side of [-1,1])add('corpus-chest'+side,'body',[side*torso.size[0]*.19,torso.position[1]+torso.size[1]*.10,torso.size[2]*.39],[torso.size[0]*.35,torso.size[1]*.29,torso.size[2]*.37],skin,false);
 p.identity.visualAlgorithm=2;p.identity.visual={...visual,...detail};
 // Eye socket follows the actual eye centres.
 const eyes=p.sockets.find(q=>q.id==='eyes');if(eyes){const e=byId.get('eye1');eyes.position=[0,e.position[1],e.position[2]];p.eyeHeightM=p.joints.find(q=>q.id==='head').position[1]+e.position[1];}
 return p;
}

// Algorithm 1 is retained for existing saved visual identities.
export function humanIdentityProfile(input){
 const algorithm=input?.visualAlgorithm??1;
 if(algorithm!==1&&algorithm!==2)throw Error('IDENTITAS unsupported visual algorithm');
 const profile=createIdentityProfile(input,humanMorphology);
 return algorithm===2?faciesCorpus(profile):profile;
}

