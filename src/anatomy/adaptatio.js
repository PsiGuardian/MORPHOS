// ADAPTATIO C13: matched native functional trials, not a selection or live admission policy.
import {exploreMorphologies,verifyMorphologyCandidate,trialMorphologyRecipe} from './morphogenesis-search.js';
import {proposeMetamorphosis} from './metamorphosis.js';
import {projectPhysicalTransition} from '../projection/physical-observation.js';
import {projectHomeostasis} from './homeostasis.js';
import {canonical,id,fields} from '../core/validation.js';
const check=(x,m)=>{if(!x)throw Error('MORPHOS ADAPTATIO: '+m);};
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const bounded=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const int=(x,a,b)=>Number.isSafeInteger(x)&&bounded(x,a,b);
const vec=x=>Array.isArray(x)&&x.length===3&&x.every(Number.isFinite);
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const norm=x=>Math.hypot(...x);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const own=(o,a)=>o.actors.find(x=>x.id===a);
function ports(provider){const p=provider?.cinematicaPhysicalWorldPort,o=provider?.physicalObservationPortV5;check(p?.version===5&&o?.version===5,'native ports');return {p,o};}
function isolated(provider,input,baseline,evidence=null){
 const {p,o}=ports(provider);let state=p.restore(cp(baseline)),current=cp(input);
 check(eq(p.checkpoint(state),baseline)&&eq(o.world(state,{includeContacts:false}),input.observation),'baseline witness');
 if(evidence!==null){
  verifyMorphologyCandidate(provider,input,baseline,evidence);
  for(const command of evidence.commands){
   const proposal=proposeMetamorphosis(current,command),r=o.stepWorld(state,cp(command),{includeContacts:false});
   check(!r.retry&&r.observationStatus==='committed','candidate transition');
   state=r.state;current={...current,...proposal.nextScope,observation:r.observation,expectedRevision:r.observation.revision};
  }
 }
 return {state,input:current};
}
function signature(input){
 const {revision,...snapshot}=input.observation;
 // Exact named snapshot equivalence only: native history, admissibility and future behavior can differ.
 return canonical({snapshot,graph:input.graph,bindings:input.bindings,conduitBindings:input.conduitBindings??[]});
}
export function groupMorphologySnapshots(provider,input,baseline,evidence){
 check(Array.isArray(evidence)&&evidence.length<=64,'candidate budget');
 const original=signature(isolated(provider,input,baseline).input),groups=new Map();
 for(let i=0;i<evidence.length;i++){
  const k=signature(isolated(provider,input,baseline,evidence[i]).input);
  if(!groups.has(k))groups.set(k,{representative:i,members:[],equivalentToBaseline:k===original});
  groups.get(k).members.push(i);
 }
 return {version:1,contract:'ADP-C13-snapshot-groups',groups:[...groups.values()],candidateCount:evidence.length,distinctSnapshots:groups.size,semanticEquivalence:'not-proven'};
}
export function exploreAdaptiveMorphologies(provider,input,baseline,options){
 check(options?.constraints!=null,'explicit search constraints required');
 const search=exploreMorphologies(provider,input,baseline,options);
 return {version:1,contract:'ADP-C13-search',search,grouping:groupMorphologySnapshots(provider,input,baseline,search.accepted),selection:null};
}
function protocol(p){
 fields(p,['namespace','steps','durationS','substeps','iterations','skinM','forceN','direction']);
 id(p.namespace);
 check(p.namespace.length<=40&&int(p.steps,1,32)&&bounded(p.durationS,.001,.1)&&int(p.substeps,1,8)&&int(p.iterations,1,64)&&bounded(p.skinM,1e-6,.01)&&vec(p.forceN)&&vec(p.direction)&&Math.abs(norm(p.direction)-1)<=1e-10,'protocol');
 return cp(p);
}
function regional(rows,k){
 if(!rows.length||rows.some(r=>r[k]===null||r[k]===undefined))return null;
 const n=rows.reduce((s,r)=>s+r[k],0);check(nat(n),'regional metric');return n;
}
function sample(input){
 const o=input.observation,a=own(o,input.actorId),owned=new Set([a.mechanicalBodyId,...a.segmentBodyIds]),body=o.bodies.find(b=>b.id===a.mechanicalBodyId);
 const joints=o.joints.filter(j=>owned.has(j.a)&&owned.has(j.b)),links=o.links.filter(l=>owned.has(l.a)||owned.has(l.b));
 const h=projectHomeostasis(input),complete=h.regions.length===owned.size&&h.regions.every(r=>owned.has(r.bodyId));
 check(body&&vec(body.positionM)&&nat(a.workRemainingUJ)&&nat(o.balances.workSpentUJ)&&nat(o.balances.workRemainingUJ),'native sample');
 const gaps=joints.map(j=>{check(vec(j.anchorAWorldM)&&vec(j.anchorBWorldM),'joint anchor witness');return norm(sub(j.anchorAWorldM,j.anchorBWorldM));});
 return {positionM:cp(body.positionM),actorWorkUJ:a.workRemainingUJ,worldWorkSpentUJ:o.balances.workSpentUJ,worldWorkRemainingUJ:o.balances.workRemainingUJ,damage:complete?regional(h.regions,'damage'):null,energyDeficitUJ:complete?regional(h.regions,'energyDeficitUJ'):null,liquidDeficitG:complete?regional(h.regions,'liquidDeficitG'):null,unmetVitalUJ:complete?regional(h.regions,'unmetVitalUJ'):null,jointGapM:gaps.length?Math.max(...gaps):null,brokenLinks:links.filter(l=>l.broken).length,physicalTimeS:o.physicalTimeS};
}
const diff=(a,b)=>a===null||b===null?null:a-b;
const peak=(rows,k)=>rows.some(r=>r[k]===null)?null:Math.max(...rows.map(r=>r[k]));
function run(provider,root,plan){
 const {o}=ports(provider);let {state,input}=root;
 const a=own(input.observation,input.actorId);check(norm(plan.forceN)<=a.maxForceN+1e-12,'force exceeds native actor limit');
 const start=sample(input),samples=[start],receipts=[];
 for(let i=0;i<plan.steps;i++){
  const command={id:plan.namespace+'-probe-'+i,kind:'advance',expectedRevision:input.expectedRevision,durationS:plan.durationS,substeps:plan.substeps,iterations:plan.iterations,skinM:plan.skinM,...(norm(plan.forceN)>0?{wrenches:[{actor:input.actorId,forceN:cp(plan.forceN),torqueNm:[0,0,0]}]}:{})};
  const r=o.stepWorld(state,command,{includeContacts:false});
  const t=projectPhysicalTransition(input.worldId,input.observation,r);
  check(!r.retry&&t.status==='committed'&&r.receipt.kind==='advance'&&r.receipt.id===command.id,'native trial transition');
  state=r.state;input={...input,observation:r.observation,expectedRevision:r.observation.revision};
  receipts.push(cp(r.receipt));samples.push(sample(input));
 }
 const end=samples.at(-1),elapsedPhysicalS=end.physicalTimeS-start.physicalTimeS,displacement=sub(end.positionM,start.positionM),workSpentUJ=start.actorWorkUJ-end.actorWorkUJ,worldWorkSpentUJ=end.worldWorkSpentUJ-start.worldWorkSpentUJ;
 check(Math.abs(elapsedPhysicalS-plan.steps*plan.durationS)<=1e-9*Math.max(1,elapsedPhysicalS)&&nat(workSpentUJ)&&nat(worldWorkSpentUJ)&&workSpentUJ<=worldWorkSpentUJ&&start.worldWorkRemainingUJ-end.worldWorkRemainingUJ===worldWorkSpentUJ,'trial clock/work balance');
 return {start,end,receipts,metrics:{elapsedPhysicalS,forwardDisplacementM:dot(displacement,plan.direction),displacementM:norm(displacement),workSpentUJ,worldWorkSpentUJ,peakJointGapM:peak(samples,'jointGapM'),brokenLinkDelta:end.brokenLinks-start.brokenLinks,damageDelta:diff(end.damage,start.damage),peakEnergyDeficitUJ:peak(samples,'energyDeficitUJ'),peakLiquidDeficitG:peak(samples,'liquidDeficitG'),unmetVitalDeltaUJ:diff(end.unmetVitalUJ,start.unmetVitalUJ)}};
}
export function compareMorphologyFunction(provider,input,baseline,evidence,experiment){
 const plan=protocol(experiment),control=isolated(provider,input,baseline),candidate=isolated(provider,input,baseline,evidence);
 const a=control.input.observation,b=candidate.input.observation;
 check(eq(a.balances,b.balances)&&a.physicalTimeS===b.physicalTimeS&&own(a,input.actorId).workRemainingUJ===own(b,input.actorId).workRemainingUJ,'matched initial accounts');
 const reference=run(provider,control,plan),trial=run(provider,candidate,plan),differences={};
 for(const k of Object.keys(reference.metrics))differences[k]=diff(trial.metrics[k],reference.metrics[k]);
 return {version:1,contract:'ADP-C13-comparison',worldId:input.worldId,organismId:input.organismId,actorId:input.actorId,baselineRevision:input.expectedRevision,candidateCommands:cp(evidence.commands),protocol:plan,reference,trial,differences,fitness:null,causalStatus:'matched-model-comparison-not-biological-proof',status:'isolated-experiment-not-admitted'};
}
export function verifyAdaptiveComparison(provider,input,baseline,evidence,record){
 const actual=compareMorphologyFunction(provider,input,baseline,evidence,record.protocol);
 check(eq(actual,record),'comparison evidence mismatch');return actual;
}
export function trialAdaptiveRecipe(provider,input,baseline,recipe,roleBindings,namespace,experiment){
 const evidence=trialMorphologyRecipe(provider,input,baseline,recipe,roleBindings,namespace);
 return {evidence,comparison:compareMorphologyFunction(provider,input,baseline,evidence,experiment)};
}
// Generic handoff; not a native ZETA own-observation, selection or consent event.
export function exportAdaptiveEvidence(provider,input,baseline,evidence,record){
 const r=verifyAdaptiveComparison(provider,input,baseline,evidence,record);
 return {version:1,contract:'ADP-C13-experiment-evidence',worldId:r.worldId,organismId:r.organismId,actorId:r.actorId,baselineRevision:r.baselineRevision,protocol:cp(r.protocol),candidateCommands:cp(r.candidateCommands),reference:cp(r.reference.metrics),trial:cp(r.trial.metrics),differences:cp(r.differences),provenance:'isolated-native-comparison',personalEvidence:false,selection:null};
}
