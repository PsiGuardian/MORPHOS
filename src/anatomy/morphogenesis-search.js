// MPG-C12: bounded native sandbox search. No live-state publication or evolutionary decision authority.
import {initialMetamorphosis,advanceMetamorphosis,proposeMetamorphosis} from './metamorphosis.js';
import {canonical,id,fields} from '../core/validation.js';
const check=(x,m)=>{if(!x)throw Error('MORPHOS MORPHOGENESIS: '+m);};
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b);
const order=(a,b)=>a<b?-1:a>b?1:0;
const bounded=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
function ports(provider){
 const p=provider?.cinematicaPhysicalWorldPort,o=provider?.physicalObservationPortV5;
 check(p?.version===5&&o?.version===5&&['restore','checkpoint','audit'].every(k=>typeof p[k]==='function')&&['world','stepWorld'].every(k=>typeof o[k]==='function'),'native ports');return {p,o};
}
function begin(provider,input,baseline){
 const {p,o}=ports(provider),state=p.restore(cp(baseline));
 check(eq(p.checkpoint(state),baseline)&&eq(o.world(state,{includeContacts:false}),input.observation),'baseline witness (contacts disabled)');
 const m=initialMetamorphosis(input);
 return {checkpoint:cp(baseline),input:cp(input),m,commands:[]};
}
function transition(provider,node,command){
 const {p,o}=ports(provider);
 const proposal=proposeMetamorphosis(node.input,command);
 const state=p.restore(cp(node.checkpoint));
 // Native execution is on an isolated restored state. Never return it to a live writer.
 const result=o.stepWorld(state,cp(command),{includeContacts:false});
 check(!result.retry&&result.observationStatus==='committed','new native transition');
 const m=advanceMetamorphosis(node.m,node.input,result);
 check(eq(m.scope,proposal.nextScope),'proposed/native scope mismatch');
 const checkpoint=p.checkpoint(result.state);
 return {checkpoint,input:{...node.input,...m.scope,observation:result.observation,expectedRevision:result.observation.revision},m,commands:[...node.commands,cp(command)]};
}
function metrics(node){
 const o=node.input.observation,a=o.actors.find(x=>x.id===node.input.actorId),owned=new Set([a.mechanicalBodyId,...a.segmentBodyIds]),bs=o.bodies.filter(b=>owned.has(b.id));
 const js=o.joints.filter(j=>owned.has(j.a)&&owned.has(j.b));
 const massKg=bs.reduce((s,b)=>s+b.massKg,0);
 const roots=node.m.current.current.regions;
 const networks=a.metabolism?.vascularNetworks??[];
 check(Number.isFinite(massKg)&&Number.isSafeInteger(a.workRemainingUJ),'observed metrics');
 return {bodyCount:bs.length,jointCount:js.length,massKg,workRemainingUJ:a.workRemainingUJ,observedRegionCount:roots.length,vascularNetworks:networks.map(n=>({networkId:n.networkId,compartmentCount:n.compartments.length,edgeCount:n.edges.length,transportedG:n.ledger.transportedG})),functionalAdvantage:null,viability:null};
}
function report(node){
 return {version:1,contract:'MPG-C12-evidence',worldId:node.input.worldId,organismId:node.input.organismId,actorId:node.input.actorId,finalRevision:node.input.expectedRevision,commands:cp(node.commands),metrics:metrics(node),lineage:cp(node.m.regions),transformations:cp(node.m.transformations),status:'native-sandbox-feasible-not-admitted'};
}
function* candidates(node,namespace,ordinal,constraints=null){
 const o=node.input.observation,a=o.actors.find(x=>x.id===node.input.actorId);
 const common={actor:a.id,expectedRevision:o.revision};
 // Prefer inverse fusions first so shallow search can explore reversible paths.
 for(const p of node.m.partitions.filter(p=>p.mergedRevision===null).sort((a,b)=>order(a.seamJointId,b.seamJointId))){
  yield {...common,id:namespace+'-tx-'+ordinal(),kind:'merge-anatomical-bodies',bodyId:p.bodyId,otherBodyId:p.childBodyId,seamJointId:p.seamJointId};
 }
 if(constraints&&a.segmentBodyIds.length+1>=constraints.maxBodies)return;
 for(const bodyId of [...a.segmentBodyIds].sort(order)){
  if(!node.input.bindings.some(b=>b.slotId===bodyId))continue;
  // No invented vascular policy: only nonvascular split enumeration in C12.
  if((a.metabolism?.vascularNetworks??[]).some(n=>n.compartments.some(c=>c.bodyId===bodyId)))continue;
  if(constraints){const body=o.bodies.find(b=>b.id===bodyId);if(!body||body.massKg/2<constraints.minChildMassKg)continue;}
  for(const axis of constraints?.axes??[0,1,2]){
   const tag=namespace+'-'+ordinal();
   yield {...common,id:tag+'-tx',kind:'split-anatomical-body',bodyId,newBodyId:tag+'-body',axis,seamJointId:tag+'-seam'};
  }
 }
}
export function exploreMorphologies(provider,input,baseline,{namespace,maxDepth=2,maxAttempts=32,constraints=null}={}){
 id(namespace);check(namespace.length<=40&&bounded(maxDepth,1,3)&&bounded(maxAttempts,1,64),'search budget');
 if(constraints!==null){fields(constraints,['maxBodies','minChildMassKg','axes']);check(bounded(constraints.maxBodies,1,128)&&Number.isFinite(constraints.minChildMassKg)&&constraints.minChildMassKg>0&&Array.isArray(constraints.axes)&&constraints.axes.length>=1&&constraints.axes.length<=3&&new Set(constraints.axes).size===constraints.axes.length&&constraints.axes.every(a=>[0,1,2].includes(a)),'exploration constraints');}
 const root=begin(provider,input,baseline),queue=[root],accepted=[],rejected=[];
 let attempts=0,serial=0;
 while(queue.length&&attempts<maxAttempts){
  const node=queue.shift();
  if(node.commands.length>=maxDepth)continue;
  for(const command of candidates(node,namespace,()=>++serial,constraints)){
   if(attempts>=maxAttempts)break;attempts++;
   // Invalid proposals and explicit native refusals are distinguishable from observer bugs.
   try{proposeMetamorphosis(node.input,command);}catch(e){rejected.push({path:[...node.commands,cp(command)],stage:'proposal-refused',reason:String(e.message)});continue;}
   const {p,o}=ports(provider),state=p.restore(cp(node.checkpoint));
   let result;
   try{result=o.stepWorld(state,cp(command),{includeContacts:false});}
   catch(e){if(!(e instanceof RangeError))throw e;rejected.push({path:[...node.commands,cp(command)],stage:'native-evaluation-refused',reason:String(e.message)});continue;}
   check(!result.retry&&result.observationStatus==='committed','new native transition');
   const m=advanceMetamorphosis(node.m,node.input,result);
   const child={checkpoint:p.checkpoint(result.state),input:{...node.input,...m.scope,observation:result.observation,expectedRevision:result.observation.revision},m,commands:[...node.commands,cp(command)]};
   accepted.push(report(child));if(child.commands.length<maxDepth)queue.push(child);
  }
 }
 return {version:1,contract:'MPG-C12-search',baselineRevision:input.expectedRevision,namespace,maxDepth,maxAttempts,...(constraints?{constraints:cp(constraints)}:{}),attempts,accepted,rejected,budgetReached:attempts===maxAttempts,selection:null,status:'isolated-exploration'};
}
export function replayMorphologyCandidate(provider,input,baseline,commands){
 check(Array.isArray(commands)&&commands.length>=1&&commands.length<=3,'path budget');
 let node=begin(provider,input,baseline);
 for(const command of commands)node=transition(provider,node,command);
 return report(node);
}
export function verifyMorphologyCandidate(provider,input,baseline,evidence){
 const actual=replayMorphologyCandidate(provider,input,baseline,evidence.commands);
 check(eq(actual,evidence),'candidate evidence mismatch');return actual;
}
// Portable symbolic recipe: no recipient stocks, permissions, native IDs or receipt authority transferred.
export function exportMorphologyRecipe(provider,input,baseline,evidence){
 const e=verifyMorphologyCandidate(provider,input,baseline,evidence);
 const roles=new Map(),initialRoles=[],seams=new Map(),operations=[];
 for(const b of [...input.bindings].sort((a,b)=>order(a.regionId,b.regionId))){
  const role='r'+initialRoles.length;roles.set(b.slotId,role);initialRoles.push({role,sourceRegionId:b.regionId});
 }
 for(const c of e.commands){
  check(roles.has(c.bodyId)&&!c.vascularPartition,'portable nonvascular grammar');
  if(c.kind==='split-anatomical-body'){
   const child='n'+operations.length,seam='s'+operations.length;
   operations.push({kind:'split',body:roles.get(c.bodyId),child,seam,axis:c.axis});roles.set(c.newBodyId,child);seams.set(c.seamJointId,seam);
  }else{
   check(roles.has(c.otherBodyId)&&seams.has(c.seamJointId),'recipe sibling history');
   operations.push({kind:'merge',body:roles.get(c.bodyId),child:roles.get(c.otherBodyId),seam:seams.get(c.seamJointId)});roles.delete(c.otherBodyId);
  }
 }
 return {version:1,contract:'MPG-C12-recipe',initialRoles,operations,status:'hypothesis-requires-local-evaluation'};
}
export function trialMorphologyRecipe(provider,input,baseline,recipe,roleBindings,namespace){
 id(namespace);check(namespace.length<=40&&recipe?.version===1&&recipe.contract==='MPG-C12-recipe'&&Array.isArray(recipe.operations)&&recipe.operations.length>=1&&recipe.operations.length<=3&&Array.isArray(recipe.initialRoles)&&Array.isArray(roleBindings)&&roleBindings.length===recipe.initialRoles.length,'recipe input');
 const roles=new Map(),seams=new Map();
 for(const r of roleBindings){fields(r,['role','bodyId']);id(r.role);id(r.bodyId);check(!roles.has(r.role)&&!Array.from(roles.values()).includes(r.bodyId)&&input.bindings.some(b=>b.slotId===r.bodyId),'recipient binding');roles.set(r.role,r.bodyId);}
 check(new Set(recipe.initialRoles.map(r=>r.role)).size===roles.size&&recipe.initialRoles.every(r=>roles.has(r.role)),'role coverage');
 let node=begin(provider,input,baseline);
 for(let i=0;i<recipe.operations.length;i++){
  const op=recipe.operations[i],tag=namespace+'-'+i;
  check(roles.has(op.body),'local body role');
  const common={id:tag+'-tx',actor:input.actorId,expectedRevision:node.input.expectedRevision,bodyId:roles.get(op.body)};
  let command;
  if(op.kind==='split'){
   fields(op,['kind','body','child','seam','axis']);id(op.child);id(op.seam);
   check(!roles.has(op.child)&&!seams.has(op.seam)&&[0,1,2].includes(op.axis),'fresh recipe roles');
   command={...common,kind:'split-anatomical-body',axis:op.axis,newBodyId:tag+'-body',seamJointId:tag+'-seam'};
   roles.set(op.child,command.newBodyId);seams.set(op.seam,command.seamJointId);
  }else{
   fields(op,['kind','body','child','seam']);check(op.kind==='merge'&&roles.has(op.child)&&seams.has(op.seam),'recipe merge');
   command={...common,kind:'merge-anatomical-bodies',otherBodyId:roles.get(op.child),seamJointId:seams.get(op.seam)};roles.delete(op.child);seams.delete(op.seam);
  }
  node=transition(provider,node,command);
 }
 return report(node);
}
