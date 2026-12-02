import {humanIdentityProfile} from './identitas.js';

// Physiological observation, separate from permanent identity.
export function projectPhysiognomia(input,state={}){
 if(!state||typeof state!=="object"||Array.isArray(state)||state.version!==1)throw Error("PHYSIOGNOMIA version");
 const p=humanIdentityProfile(input);
 const copy=structuredClone(p);
 const progress=state.gestationProgress??null;
 if(progress!==null&&(!Number.isFinite(progress)||progress<0||progress>1||p.identity.native.sex!=="female"||!["adult","elder"].includes(p.identity.native.stage)))throw Error("PHYSIOGNOMIA gestation");
 const native={};
 for(const k of ["health","satiety","hydration","energy","rest"]){
  const v=state[k]??null;
  if(v!==null&&(!Number.isFinite(v)||v<0||v>100))throw Error("PHYSIOGNOMIA "+k);
  native[k]=v;
 }
 const source=state.aetas??null;
 let damage=null;
 if(source!==null){
  const ids=["torso","neck","head","waist","upper-armL","forearmL","palmL","short-legL","shinL","footL","upper-armR","forearmR","palmR","short-legR","shinR","footR"];
  if(source.version!==1||source.organismKey!==`human:${input.agentId}`||!Number.isSafeInteger(source.tick)||source.tick<0||!Array.isArray(source.regionIds)||!Array.isArray(source.damagePpm)||source.regionIds.length!==ids.length||source.damagePpm.length!==ids.length||!ids.every((id,i)=>source.regionIds[i]===id&&Number.isSafeInteger(source.damagePpm[i])&&source.damagePpm[i]>=0&&source.damagePpm[i]<=1000000))throw Error("PHYSIOGNOMIA AETAS identity/region");
  damage=ids.map((id,i)=>({id,damagePpm:source.damagePpm[i]}));
 }
 if(progress!==null&&progress>0){
  const torso=copy.parts.find(x=>x.id==="torso"),waist=copy.parts.find(x=>x.id==="waist");
  const s=copy.identity.geometryScale,q=progress*progress*(3-2*progress);
  copy.parts.push({id:"physiognomia-gestation",parent:"body",kind:"ellipsoid",position:[0,(torso.position[1]+waist.position[1])/2,.10*s+.08*s*q],size:[waist.size[0]*(.8+.30*q),.28*s+.13*s*q,.16*s+.26*s*q],color:torso.color,detail:false});
 }
 // Damage is a regional observation overlay, not an invented wound geometry.
 copy.physiognomia={version:1,gestationProgress:progress,native,damage,damageTick:source?.tick??null,provenance:"read-only-native-projection"};
 return copy;
}
