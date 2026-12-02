import {validateAnatomicalGraph} from './graph-validation.js';

// Geometric descriptors; no mass, repair or energy authority.
export function tissueDescriptors(graph){
 const g=validateAnatomicalGraph(graph);
 return {version:1,species:g.species,regionIds:g.regions.map(r=>r.id),regions:g.regions.map(r=>({id:r.id,attachment:r.attachment,parent:r.parent,centerM:[...r.position],extentM:[...r.size],envelopeBoxM3:r.size.reduce((a,b)=>a*b,1),relativeWeight:r.weight})),provenance:"geometric-envelope-not-tissue-mass"};
}

export function projectRegionalDamage(graph,state){
 const t=tissueDescriptors(graph);
 if(state==null)return {...t,damage:null};
 if(state.version!==1||!Array.isArray(state.regionIds)||!Array.isArray(state.damagePpm)||state.regionIds.length!==t.regionIds.length||state.damagePpm.length!==t.regionIds.length||!t.regionIds.every((id,i)=>state.regionIds[i]===id&&Number.isSafeInteger(state.damagePpm[i])&&state.damagePpm[i]>=0&&state.damagePpm[i]<=1000000))throw Error("TEXTURA damage contract");
 return {...t,damage:t.regionIds.map((id,i)=>({id,damagePpm:state.damagePpm[i]}))};
}
