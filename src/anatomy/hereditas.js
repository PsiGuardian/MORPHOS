// HEREDITAS C15 — symbolic heritage, not genetic inheritance or biological consent.
import {exportMorphologyRecipe,trialMorphologyRecipe} from './morphogenesis-search.js';
import {compareMorphologyFunction} from './adaptatio.js';
import {canonical,id,fields} from '../core/validation.js';
const check=(x,m)=>{if(!x)throw Error('MORPHOS HEREDITAS: '+m);};
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b),order=(a,b)=>a<b?-1:a>b?1:0;
const status='hypothesis-requires-local-evaluation';
export function normalizeMorphologicalRecipe(recipe){
 fields(recipe,['version','contract','initialRoles','operations','status']);
 check(recipe.version===1&&recipe.contract==='MPG-C12-recipe'&&recipe.status===status&&Array.isArray(recipe.initialRoles)&&recipe.initialRoles.length>=1&&recipe.initialRoles.length<=128&&Array.isArray(recipe.operations)&&recipe.operations.length>=1&&recipe.operations.length<=3,'recipe bounds');
 const roles=new Map(),initialRoles=[],used=new Set(),sources=new Set(),seams=new Map(),seenSeams=new Set(),operations=[];
 for(const r of recipe.initialRoles) {fields(r,['role','sourceRegionId']);id(r.role);id(r.sourceRegionId);check(!used.has(r.role)&&!sources.has(r.sourceRegionId),'duplicate initial role');used.add(r.role);sources.add(r.sourceRegionId);}
 for(const r of [...recipe.initialRoles].sort((a,b)=>order(a.sourceRegionId,b.sourceRegionId))){const role='r'+initialRoles.length;roles.set(r.role,role);initialRoles.push({role,sourceRegionId:r.sourceRegionId});}
 for(const op of recipe.operations){
  check(op&&roles.has(op.body),'active body role');
  if(op.kind==='split'){
   fields(op,['kind','body','child','seam','axis']);id(op.child);id(op.seam);
   check(!used.has(op.child)&&!seenSeams.has(op.seam)&&[0,1,2].includes(op.axis),'fresh split roles');
   const child='n'+operations.length,seam='s'+operations.length;
   operations.push({kind:'split',body:roles.get(op.body),child,seam,axis:op.axis});
   roles.set(op.child,child);used.add(op.child);seenSeams.add(op.seam);seams.set(op.seam,{body:op.body,child:op.child,seam});
  }else{
   fields(op,['kind','body','child','seam']);const s=seams.get(op.seam);
   check(op.kind==='merge'&&s&&s.body===op.body&&s.child===op.child&&roles.has(op.child)&&![...seams.values()].some(t=>t!==s&&(t.body===op.child||t.child===op.child)),'registered leaf fusion');
   operations.push({kind:'merge',body:roles.get(op.body),child:roles.get(op.child),seam:s.seam});
   roles.delete(op.child);seams.delete(op.seam);
  }
 }
 return {version:1,contract:'MPG-C12-recipe',initialRoles,operations,status};
}
// Compose entire dependency-closed programs, not arbitrary cuts through a split/merge dependency.
export function recombineMorphologicalRecipes(first,second){
 const a=normalizeMorphologicalRecipe(first),b=normalizeMorphologicalRecipe(second);
 check(eq(a.initialRoles,b.initialRoles)&&a.operations.length+b.operations.length<=3,'compatible role schema and composition budget');
 const original=new Set(b.initialRoles.map(r=>r.role)),rename=x=>original.has(x)?x:'b-'+x;
 const tail=b.operations.map(op=>({...op,body:rename(op.body),child:rename(op.child),seam:'b-'+op.seam}));
 return normalizeMorphologicalRecipe({...a,operations:[...a.operations,...tail]});
}
// Symbolic mutation only; native trial is required for every resulting hypothesis.
export function mutateMorphologicalRecipe(recipe,mutation){
 const r=normalizeMorphologicalRecipe(recipe),ops=r.operations;
 check(mutation&&typeof mutation.kind==='string','mutation kind');
 if(mutation.kind==='axis'){
  fields(mutation,['kind','index','axis']);
  const i=mutation.index;check(Number.isSafeInteger(i)&&i>=0&&i<ops.length&&ops[i].kind==='split'&&[0,1,2].includes(mutation.axis)&&ops[i].axis!==mutation.axis,'axis mutation');
  ops[i].axis=mutation.axis;
 }else if(mutation.kind==='append-split'){
  fields(mutation,['kind','body','axis']);id(mutation.body);
  check(ops.length<3&&[0,1,2].includes(mutation.axis),'append budget');
  ops.push({kind:'split',body:mutation.body,child:'new-'+ops.length,seam:'seam-'+ops.length,axis:mutation.axis});
 }else if(mutation.kind==='truncate'){
  fields(mutation,['kind']);check(ops.length>1,'nonempty recipe');ops.pop();
 }else throw Error('MORPHOS HEREDITAS: unsupported mutation');
 return normalizeMorphologicalRecipe(r);
}
export function initialMorphologicalHeritage(worldId){
 id(worldId);return {version:1,contract:'HER-C15',worldId,sequence:0,variants:[],origins:[],trials:[],eventIds:[]};
}
function assertHead(s){
 check(s?.version===1&&s.contract==='HER-C15'&&Number.isSafeInteger(s.sequence)&&s.sequence>=0&&s.sequence<256&&Array.isArray(s.eventIds)&&s.eventIds.length===s.sequence&&new Set(s.eventIds).size===s.sequence&&Array.isArray(s.variants)&&Array.isArray(s.origins)&&Array.isArray(s.trials),'registry head');
 id(s.worldId);
}
function variant(s,id){const r=s.variants.find(v=>v.id===id);check(r,'unknown variant');return r;}
function register(s,recipe,parents,origin){
 const normalized=normalizeMorphologicalRecipe(recipe),existing=s.variants.find(v=>eq(v.recipe,normalized));
 if(existing)return existing;
 const v={id:'variant-'+(s.variants.length+1),recipe:normalized,parents:[...parents],createdSequence:s.sequence+1,depth:parents.length?1+Math.max(...parents.map(p=>variant(s,p).depth)):0,origin};
 s.variants.push(v);return v;
}
function context(s,e){check(e.input?.worldId===s.worldId,'world scope');id(e.input.organismId);id(e.input.actorId);}
export function advanceMorphologicalHeritage(provider,head,event){
 assertHead(head);id(event?.id);check(!head.eventIds.includes(event.id),'duplicate event');
 const s=cp(head);let record;
 if(event.kind==='discovery'){
  fields(event,['id','kind','input','baseline','evidence']);context(s,event);
  const recipe=exportMorphologyRecipe(provider,event.input,event.baseline,event.evidence),v=register(s,recipe,[],'native-discovery');
  record={eventId:event.id,variantId:v.id,kind:event.kind,organismId:event.input.organismId,actorId:event.input.actorId,baselineRevision:event.input.expectedRevision,evidence:cp(event.evidence)};
  s.origins.push(record);
 }else if(event.kind==='recombine'){
  fields(event,['id','kind','parents']);check(Array.isArray(event.parents)&&event.parents.length===2&&new Set(event.parents).size===2,'two distinct parent variants');
  const [a,b]=event.parents.map(p=>variant(s,p)),recipe=recombineMorphologicalRecipes(a.recipe,b.recipe);
  const v=register(s,recipe,event.parents,'symbolic-recombination');
  s.origins.push({eventId:event.id,variantId:v.id,kind:event.kind,parents:cp(event.parents),status:'not-yet-native-qualified'});
  }else if(event.kind==='mutate'){
  fields(event,['id','kind','parent','mutation']);const parent=variant(s,event.parent);
  const recipe=mutateMorphologicalRecipe(parent.recipe,event.mutation);
  const v=register(s,recipe,[parent.id],'symbolic-mutation');
  s.origins.push({eventId:event.id,variantId:v.id,kind:event.kind,parents:[parent.id],mutation:cp(event.mutation),status:'not-yet-native-qualified'});
 }else if(event.kind==='local-trial'){
  fields(event,['id','kind','variantId','input','baseline','roleBindings','protocol','namespace'],['sourceTrialId']);context(s,event);
  const v=variant(s,event.variantId);
  let predecessor=null;
  if(event.sourceTrialId!==undefined){predecessor=s.trials.find(t=>t.eventId===event.sourceTrialId);check(predecessor&&predecessor.variantId===v.id&&predecessor.organismId!==event.input.organismId,'distinct source trial');}
  const evidence=trialMorphologyRecipe(provider,event.input,event.baseline,v.recipe,event.roleBindings,event.namespace);
  const comparison=compareMorphologyFunction(provider,event.input,event.baseline,evidence,event.protocol);
  s.trials.push({eventId:event.id,variantId:v.id,organismId:event.input.organismId,actorId:event.input.actorId,baselineRevision:event.input.expectedRevision,sourceTrialId:predecessor?.eventId??null,evidence,comparison,biologicalRelationship:null,personalEvidence:false});
 }else throw Error('MORPHOS HEREDITAS: unsupported event');
 s.eventIds.push(event.id);s.sequence++;
 return s;
}
export function replayMorphologicalHeritage(provider,worldId,events){
 check(Array.isArray(events)&&events.length<=256,'history budget');
 let s=initialMorphologicalHeritage(worldId);for(const e of events)s=advanceMorphologicalHeritage(provider,s,e);return s;
}
export function restoreMorphologicalHeritage(provider,checkpoint,worldId,events){
 const rebuilt=replayMorphologicalHeritage(provider,worldId,events);check(eq(rebuilt,checkpoint),'historical checkpoint mismatch');return rebuilt;
}
// Only a payload for a future authorized ZETA/COUPLING encounter. No consent or birth inferred.
export function proposeMorphologicalTransmission(provider,worldId,events,sourceTrialId,recipientOrganismId){
 const s=replayMorphologicalHeritage(provider,worldId,events);id(recipientOrganismId);
 const t=s.trials.find(r=>r.eventId===sourceTrialId);check(t&&t.organismId!==recipientOrganismId,'distinct recipient');
 const v=variant(s,t.variantId);
 return {version:1,contract:'HER-C15-transmission-proposal',worldId,sourceOrganismId:t.organismId,recipientOrganismId,variantId:v.id,sourceTrialId,recipe:cp(v.recipe),sourceDifferences:cp(t.comparison.differences),status:'requires-native-encounter-and-independent-consent',recipientEvidence:null,biologicalRelationship:null,physicalAdmission:null};
}
