// DIVERGENTIA C16: symbolic distance and context-specific native comparisons.
import {normalizeMorphologicalRecipe,mutateMorphologicalRecipe,replayMorphologicalHeritage} from './hereditas.js';
import {evaluateMorphologyContexts} from './selectio.js';
import {canonical,id,fields} from '../core/validation.js';
const check=(x,m)=>{if(!x)throw Error('MORPHOS DIVERGENTIA: '+m);};
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b),order=(a,b)=>a<b?-1:a>b?1:0;
const normalized=r=>normalizeMorphologicalRecipe(r);
const bound=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
// Levenshtein on canonical operation tokens; null for incompatible initial role schemas.
export function morphologicalRecipeDistance(a,b){
 a=normalized(a);b=normalized(b);
 if(!eq(a.initialRoles,b.initialRoles))return null;
 const x=a.operations.map(canonical),y=b.operations.map(canonical);
 let row=Array.from({length:y.length+1},(_,i)=>i);
 for(let i=1;i<=x.length;i++){const next=[i];for(let j=1;j<=y.length;j++)next.push(Math.min(row[j]+1,next[j-1]+1,row[j-1]+(x[i-1]===y[j-1]?0:1)));row=next;}
 return row[y.length];
}
export function enumerateMorphologicalMutations(recipe,{limit=32}={}){
 check(bound(limit,1,64),'mutation budget');const r=normalized(recipe),proposals=[],seen=new Set([canonical(r)]);
 const tryOne=mutation=>{
  if(proposals.length>=limit)return;
  // Generated mutations are structurally valid by construction.
  const next=mutateMorphologicalRecipe(r,mutation),k=canonical(next);
  if(!seen.has(k)){seen.add(k);proposals.push({mutation,recipe:next,distance:morphologicalRecipeDistance(r,next),status:'hypothesis-not-admitted'});}
 };
 for(let i=0;i<r.operations.length;i++)if(r.operations[i].kind==='split')for(const axis of [0,1,2])if(axis!==r.operations[i].axis)tryOne({kind:'axis',index:i,axis});
 if(r.operations.length>1)tryOne({kind:'truncate'});
 if(r.operations.length<3){
  const active=new Set(r.initialRoles.map(x=>x.role));
  for(const op of r.operations)if(op.kind==='split')active.add(op.child);else active.delete(op.child);
  for(const body of [...active].sort(order))for(const axis of [0,1,2])tryOne({kind:'append-split',body,axis});
 }
 return proposals;
}
// Threshold connected components (single linkage); may chain. No species or biological boundary inferred.
export function classifyMorphologicalLineages(variants,{threshold=1}={}){
 check(Array.isArray(variants)&&variants.length<=256&&bound(threshold,0,3),'classification budget');
 const rows=variants.map(v=>{id(v.id);return {id:v.id,recipe:normalized(v.recipe)};}).sort((a,b)=>order(a.id,b.id));
 check(new Set(rows.map(r=>r.id)).size===rows.length,'duplicate variant');
 const distances=[],adj=rows.map(()=>[]);
 for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
  const d=morphologicalRecipeDistance(rows[i].recipe,rows[j].recipe);
  distances.push({a:rows[i].id,b:rows[j].id,distance:d});
  if(d!==null&&d<=threshold){adj[i].push(j);adj[j].push(i);}
 }
 const visited=new Set(),groups=[];
 for(let i=0;i<rows.length;i++)if(!visited.has(i)){
  const q=[i],members=[];visited.add(i);
  while(q.length){const j=q.shift();members.push(rows[j].id);for(const k of adj[j])if(!visited.has(k)){visited.add(k);q.push(k);}}
  groups.push({members:members.sort(order)});
 }
 return {version:1,contract:'DIV-C16-classification',threshold,distanceModel:'canonical-operation-edit-distance',linkage:'connected-components',groups,distances,species:null};
}
export function evaluateLineageDivergence(provider,worldId,events,{variantIds,environments,threshold=1}){
 const registry=replayMorphologicalHeritage(provider,worldId,events);
 check(Array.isArray(variantIds)&&variantIds.length>=1&&variantIds.length<=4&&new Set(variantIds).size===variantIds.length,'trial variants');
 check(Array.isArray(environments)&&environments.every(e=>e.input?.worldId===worldId),'world scope');
 const recipes=variantIds.map(id=>{const v=registry.variants.find(x=>x.id===id);check(v,'unknown variant');return {id,recipe:v.recipe};});
 const classification=classifyMorphologicalLineages(registry.variants,{threshold});
 const suite=evaluateMorphologyContexts(provider,environments,recipes);
 // Keep context and task strata separate; never infer population frequencies from trial counts.
 const contrasts=suite.contexts.map(c=>({environmentId:c.environmentId,taskId:c.taskId,organismId:c.organismId,objectives:c.pareto.objectives,front:c.pareto.front,pairs:c.trials.flatMap((a,i)=>c.trials.slice(i+1).map(b=>({
  a:a.id,b:b.id,differences:Object.fromEntries(c.pareto.objectives.map(o=>{const x=a.comparison.trial.metrics[o.metric],y=b.comparison.trial.metrics[o.metric];return [o.metric,x===null||y===null?null:x-y];}))
 })))}));
 return {version:1,contract:'DIV-C16',worldId,registry,classification,suite,contrasts,biologicalLineages:null,populationFrequencies:null,selection:null,status:'isolated-lineage-comparison'};
}
export function restoreLineageDivergence(provider,worldId,events,options,checkpoint){
 const rebuilt=evaluateLineageDivergence(provider,worldId,events,options);check(eq(rebuilt,checkpoint),'historical checkpoint mismatch');return rebuilt;
}
