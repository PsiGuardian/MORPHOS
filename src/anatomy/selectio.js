// SELECTIO C14: context-stratified experimental evidence, no selection authority.
import {trialMorphologyRecipe} from './morphogenesis-search.js';
import {compareMorphologyFunction} from './adaptatio.js';
import {canonical,id,fields} from '../core/validation.js';
const check=(x,m)=>{if(!x)throw Error('MORPHOS SELECTIO: '+m);};
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b);
const order=(a,b)=>a<b?-1:a>b?1:0;
const metrics=Object.freeze({forwardDisplacementM:'m',displacementM:'m',workSpentUJ:'microjoule',worldWorkSpentUJ:'microjoule',peakJointGapM:'m',brokenLinkDelta:'count',damageDelta:'damage-point',peakEnergyDeficitUJ:'microjoule',peakLiquidDeficitG:'g',unmetVitalDeltaUJ:'microjoule'});
function objectives(rows){
 check(Array.isArray(rows)&&rows.length>=1&&rows.length<=10,'objective budget');
 const seen=new Set();
 return rows.map(r=>{
  fields(r,['metric','direction']);
  check(Object.hasOwn(metrics,r.metric)&&!seen.has(r.metric)&&['min','max'].includes(r.direction),'objective declaration');
  seen.add(r.metric);return {...r,unit:metrics[r.metric]};
 });
}
// Exact componentwise dominance, no tolerance-induced cycles and no imputation of missing values.
export function paretoMorphologies(rows,declared){
 const axes=objectives(declared);
 check(Array.isArray(rows)&&rows.length>=1&&rows.length<=17,'comparison budget');
 const ids=new Set();
 for(const r of rows){
  fields(r,['id','differences']);id(r.id);check(!ids.has(r.id),'duplicate candidate');ids.add(r.id);
  for(const a of axes)check(Object.hasOwn(r.differences,a.metric)&&(r.differences[a.metric]===null||Number.isFinite(r.differences[a.metric])),'metric witness');
 }
 const eligible=rows.filter(r=>axes.every(a=>r.differences[a.metric]!==null));
 const excluded=rows.filter(r=>!eligible.includes(r)).map(r=>({id:r.id,missing:axes.filter(a=>r.differences[a.metric]===null).map(a=>a.metric)}));
 const dominates=(a,b)=>axes.every(x=>x.direction==='max'?a.differences[x.metric]>=b.differences[x.metric]:a.differences[x.metric]<=b.differences[x.metric])&&axes.some(x=>x.direction==='max'?a.differences[x.metric]>b.differences[x.metric]:a.differences[x.metric]<b.differences[x.metric]);
 const relations=eligible.map(r=>({id:r.id,dominatedBy:eligible.filter(a=>a!==r&&dominates(a,r)).map(a=>a.id).sort(order)}));
 return {objectives:axes,front:relations.filter(r=>!r.dominatedBy.length).map(r=>r.id).sort(order),relations,excluded,selection:null};
}
function validateSuite(environments,recipes){
 check(Array.isArray(environments)&&environments.length>=1&&environments.length<=4&&Array.isArray(recipes)&&recipes.length>=1&&recipes.length<=4,'suite budget');
 const ids=new Set();let trials=0,steps=0;
 for(const e of environments){
  fields(e,['id','input','baseline','roleBindings','tasks']);id(e.id);check(!ids.has(e.id),'duplicate environment');ids.add(e.id);
  check(Array.isArray(e.tasks)&&e.tasks.length>=1&&e.tasks.length<=4,'task budget');
  const tasks=new Set();
  for(const t of e.tasks){fields(t,['id','protocol','objectives']);id(t.id);check(!tasks.has(t.id),'duplicate task');tasks.add(t.id);objectives(t.objectives);
   check(Number.isSafeInteger(t.protocol?.steps)&&t.protocol.steps>=1&&t.protocol.steps<=32,'step budget');
   trials+=recipes.length;steps+=2*recipes.length*t.protocol.steps;
  }
 }
 check(trials<=16&&steps<=1024,'suite work budget');
 const seen=new Set();
 for(const r of recipes){fields(r,['id','recipe']);id(r.id);check(r.id!=='baseline'&&!seen.has(r.id),'recipe identity');seen.add(r.id);}
 return {trials,steps};
}
export function evaluateMorphologyContexts(provider,environments,recipes){
 const budget=validateSuite(environments,recipes),contexts=[];
 for(let ei=0;ei<environments.length;ei++){
  const e=environments[ei],evaluated=recipes.map((r,ri)=>({id:r.id,evidence:trialMorphologyRecipe(provider,e.input,e.baseline,r.recipe,e.roleBindings,'sel-'+ei+'-'+ri)}));
  for(const t of e.tasks){
   const trials=evaluated.map(r=>({id:r.id,evidence:cp(r.evidence),comparison:compareMorphologyFunction(provider,e.input,e.baseline,r.evidence,t.protocol)}));
   const control=trials[0].comparison.reference;
   check(trials.every(r=>eq(r.comparison.reference,control)),'common control mismatch');
   const zero=Object.fromEntries(Object.keys(metrics).map(k=>[k,control.metrics[k]===null?null:0]));
   const pareto=paretoMorphologies([{id:'baseline',differences:zero},...trials.map(r=>({id:r.id,differences:r.comparison.differences}))],t.objectives);
   contexts.push({environmentId:e.id,taskId:t.id,worldId:e.input.worldId,organismId:e.input.organismId,actorId:e.input.actorId,baselineRevision:e.input.expectedRevision,gravityMps2:cp(e.input.observation.gravityMps2),protocol:cp(t.protocol),trials,pareto});
  }
 }
 return {version:1,contract:'SEL-C14-suite',budget,recipes:cp(recipes),contexts,selection:null,status:'isolated-context-evidence-not-admitted'};
}
export function verifyMorphologyContexts(provider,environments,recipes,record){
 const rebuilt=evaluateMorphologyContexts(provider,environments,recipes);check(eq(rebuilt,record),'suite evidence mismatch');return rebuilt;
}
export function exportContextEvidence(provider,environments,recipes,record){
 const r=verifyMorphologyContexts(provider,environments,recipes,record);
 return {version:1,contract:'SEL-C14-context-evidence',contexts:r.contexts.map(c=>({environmentId:c.environmentId,taskId:c.taskId,worldId:c.worldId,organismId:c.organismId,actorId:c.actorId,baselineRevision:c.baselineRevision,gravityMps2:c.gravityMps2,protocol:c.protocol,objectives:c.pareto.objectives,front:c.pareto.front,excluded:c.pareto.excluded,reference:c.trials[0].comparison.reference.metrics,candidates:c.trials.map(t=>({id:t.id,metrics:t.comparison.trial.metrics,differences:t.comparison.differences}))})),provenance:'isolated-native-context-comparisons',personalEvidence:false,selection:null};
}
