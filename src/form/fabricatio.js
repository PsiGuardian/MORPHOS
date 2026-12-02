// FABRICATIO C23: native discrete inventory experiments, not spatial construction.
import {composeInventiveAssembly} from '../anatomy/inventio.js';
import {describeObservedComposition} from './compositio.js';
import {composeGestureSequence} from '../anatomy/gestus.js';
import {matrix,transform,point,norm,sub,dot} from '../core/math.js';
import {id,fields,integer,canonical} from '../core/validation.js';
const check=(x,m)=>{if(!x)throw Error('MORPHOS FABRICATIO: '+m);};
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b),order=(a,b)=>a<b?-1:a>b?1:0;
const sorted=a=>[...a].sort((a,b)=>order(a.id,b.id));
function restore(provider,baseline){
 const C=provider?.HydrosTransformation;check(typeof C?.restore==='function','native TRANSFORMATION provider');
 const w=C.restore(cp(baseline));check(eq(w.snapshot(),baseline),'baseline witness');w.assert();return w;
}
function mm(v){const x=v*1000,n=Math.round(x);check(Number.isFinite(x)&&Math.abs(x-n)<=1e-7&&n>=1&&n<=100000,'target outside integer millimeter model');return n;}
function faceNormals(size,anchor,scale,rotation){
 const p=anchor.map(x=>x*scale),m=matrix(transform([0,0,0],rotation)),origin=point(m,[0,0,0]),out=[];
 for(let i=0;i<3;i++)if(Math.abs(Math.abs(p[i])-size[i]/2000)<=1e-9){
  const n=[0,0,0];n[i]=Math.sign(p[i]);out.push(sub(point(m,n),origin));
 }
 return out;
}
function describeTargets(sources,plan,registry){
 const hypothesis=composeInventiveAssembly(sources,plan,registry),ds=sources.map(s=>describeObservedComposition(s.worldId,s.observation,{rootRole:s.rootRole,bindings:s.bindings}));
 const targets=plan.pieces.map(p=>{
  const part=ds[p.sourceIndex].parts.find(x=>x.role===p.role),physicalRef=registry.get(p.materialRef).physicalRef;
  check(part.shape.kind==='box','native fabrication supports cuboids only');
  check(physicalRef!==null,'physical material mapping required');
  return {id:p.id,physicalRef:cp(physicalRef),sizeMm:part.shape.sizeM.map(v=>mm(v*p.scale)),scale:p.scale,rotation:cp(p.rotation)};
 });
 const surfaces=plan.connections.map(c=>{
  const a=targets.find(t=>t.id===c.parent),b=targets.find(t=>t.id===c.child);
  const x=faceNormals(a.sizeMm,c.parentAnchorM,a.scale,a.rotation),y=faceNormals(b.sizeMm,c.childAnchorM,b.scale,b.rotation);
  return {parent:c.parent,child:c.child,positionM:cp(hypothesis.connections.find(e=>e.child===c.child).positionM),parentNormals:x,childNormals:y,opposedFaceNormals:x.some(n=>y.some(m=>dot(n,m)<-1+1e-9)),contactAreaM2:null,bonding:null};
 });
 return {hypothesis,targets,surfaces};
}
// Exact candidate cut mass at every axis, in native integer grams. This is a filter,
// not a substitute for native density, authority and energy checks.
function fit(item,target){
 const p=item.parts[0];if(item.kind!=='piece'||item.parts.length!==1||p.waste||p.shape?.kind!=='cuboid'||!eq(p.ref,target.physicalRef))return null;
 const dims=[...p.shape.sizeMm];let mass=BigInt(p.massG);const cuts=[];
 for(let axis=0;axis<3;axis++){
  if(dims[axis]<target.sizeMm[axis])return null;
  if(dims[axis]===target.sizeMm[axis])continue;
  const n=mass*BigInt(target.sizeMm[axis]),d=BigInt(dims[axis]);if(n%d!==0n||n/d<=0n||n/d>=mass)return null;
  mass=n/d;cuts.push({axis,atMm:target.sizeMm[axis]});dims[axis]=target.sizeMm[axis];
 }
 return {cuts,expectedMassG:Number(mass)};
}
export function prepareFabricationProcess(provider,baseline,sources,assemblyPlan,registry,{actor,namespace,stockIds}){
 id(actor);id(namespace);check(namespace.length<=40&&Array.isArray(stockIds)&&stockIds.length>=1&&stockIds.length<=128&&new Set(stockIds).size===stockIds.length,'stock selection budget');stockIds.forEach(id);
 const w=restore(provider,baseline),stock=sorted(stockIds.map(k=>w.get(k)));check(stock.every(x=>x.owner===actor),'stock ownership');
 const {hypothesis,targets,surfaces}=describeTargets(sources,assemblyPlan,registry);
 const edges=targets.map(t=>stock.flatMap(s=>{const f=fit(s,t);return f?[{itemId:s.id,...f}]:[];}).sort((a,b)=>a.cuts.length-b.cuts.length||order(a.itemId,b.itemId)));
 // Deterministic bipartite matching: at most one initial stock piece per target.
 // Offcuts retained; not recursively reused by this first planner.
 const assigned=new Map(),choice=new Map();
 function augment(i,seen){
  for(const f of edges[i]){if(seen.has(f.itemId))continue;seen.add(f.itemId);
   if(!assigned.has(f.itemId)||augment(assigned.get(f.itemId),seen)){assigned.set(f.itemId,i);choice.set(i,f);return true;}
  }return false;
 }
 for(let i=0;i<targets.length;i++)augment(i,new Set());
 const missing=targets.filter((_,i)=>!choice.has(i)).map(t=>t.id);
 const base={version:1,contract:'FAB-C23-plan',actor,namespace,baselineOperations:w.report().operations,designId:assemblyPlan.designId,targets,surfaces,materialRequirements:cp(hypothesis.materialRequirements),alternatives:targets.map((t,i)=>({targetId:t.id,stockCandidates:edges[i]})),missing};
 if(missing.length)return {...base,allocations:[],operations:[],outputId:null,status:'insufficient-compatible-stock'};
 const operations=[],allocations=[],outputs=[],dependencies=[],used=new Set([...baseline.initial.items.map(x=>x.id),...baseline.journal.flatMap(c=>c.outputIds??[]),...stockIds]);
 const journalIds=new Set(baseline.journal.map(c=>c.operationId));
 function fresh(k){check(!used.has(k),'generated item id collision');used.add(k);return k;}
 function step(command,dependsOn){check(!journalIds.has(command.operationId),'generated operation id collision');journalIds.add(command.operationId);operations.push({id:command.operationId,dependsOn:cp(dependsOn),command});}
 for(const [i,t] of targets.entries()){
  const f=choice.get(i),initial=f.itemId,offcuts=[];let input=initial,prev=[];
  for(const [j,c] of f.cuts.entries()){
   const tag=namespace+'-'+i+'-'+j,part=fresh(tag+'-part'),offcut=fresh(tag+'-offcut'),operationId=tag+'-cut';
   step({operationId,actor,kind:'cut',inputIds:[input],outputIds:[part,offcut],axis:c.axis,atMm:c.atMm},prev);
   input=part;prev=[operationId];offcuts.push(offcut);
  }
  allocations.push({targetId:t.id,inputId:initial,outputId:input,offcutIds:offcuts,expectedMassG:f.expectedMassG});
  outputs.push(input);dependencies.push(...prev);
 }
 let outputId=outputs[0];
 if(outputs.length>1){outputId=fresh(namespace+'-group');step({operationId:namespace+'-assemble',actor,kind:'assemble',inputIds:outputs,outputIds:[outputId]},dependencies);}
 return {...base,allocations,operations,outputId,status:'native-ledger-plan-not-admitted'};
}
// Gesture hypotheses are separate from inventory operations, validated by GESTUS.
export function composeFabricationGestures(process,specifications){
 check(process?.contract==='FAB-C23-plan'&&process.status==='native-ledger-plan-not-admitted'&&Array.isArray(specifications)&&specifications.length<=process.operations.length,'gesture scope');
 const seen=new Set(),rows=specifications.map(s=>{
  fields(s,['operationId','channels','clips']);check(process.operations.some(o=>o.id===s.operationId)&&!seen.has(s.operationId),'gesture operation identity');seen.add(s.operationId);
  return {operationId:s.operationId,sequence:composeGestureSequence(s.channels,s.clips)};
 });
 return {version:1,contract:'FAB-C23-gesture-hypotheses',rows,physicalExecution:null};
}
export function trialFabricationProcess(provider,baseline,sources,assemblyPlan,registry,options){
 const plan=prepareFabricationProcess(provider,baseline,sources,assemblyPlan,registry,options),w=restore(provider,baseline),initial=w.assert(),journal=[];
 let refusal=null;
 for(const op of plan.operations){
  check(op.dependsOn.every(k=>journal.some(r=>r.operationId===k)),'unfulfilled dependency');
  const before=w.snapshot(),pre=w.report();let preview;
  try{preview=w.preview(cp(op.command));}catch(e){
   if(!(e instanceof RangeError))throw e;check(eq(w.snapshot(),before),'native refusal mutated inventory');
   refusal={operationId:op.id,reason:String(e.message),status:'native-preview-refused'};break;
  }
  check(preview.status==='admissible-ledger-model'&&preview.inventoryCommitted===false&&eq(w.snapshot(),before),'non-consuming native preview');
  const receipt=w.commit(cp(op.command)),after=w.assert();
  check(receipt.status==='committed'&&receipt.operationId===op.id&&receipt.kind===op.command.kind&&receipt.actor===plan.actor&&receipt.sequence===pre.operations+1&&eq(receipt.outputs,preview.outputs)&&receipt.energyCostUJ===preview.energyCostUJ,'native receipt continuity');
  check(eq(after.massG,initial.massG)&&BigInt(after.energy.spentUJ)-BigInt(pre.energy.spentUJ)===BigInt(receipt.energyCostUJ)&&after.energy.residualUJ==='0','mass and energy reconciliation');
  check(eq(w.receipt(op.id),receipt),'native receipt readback');
  journal.push(receipt);
 }
 const complete=plan.status==='native-ledger-plan-not-admitted'&&!refusal,final=w.assert(),realization=[];
 if(complete){
  const output=w.get(plan.outputId);check(output.parts.length===plan.targets.length,'output part count');
  for(const [i,t] of plan.targets.entries()){
   const p=output.parts[i],a=plan.allocations[i];
   check(eq(p.ref,t.physicalRef)&&p.shape?.kind==='cuboid'&&!p.waste&&p.massG===a.expectedMassG,'native output material witness');
   const delta=p.shape.sizeMm.map((v,j)=>v-t.sizeMm[j]);check(delta.every(v=>v===0),'native dimensional mismatch');
   realization.push({targetId:t.id,nativePartIndex:i,physicalRef:cp(p.ref),massG:p.massG,targetSizeMm:cp(t.sizeMm),actualSizeMm:cp(p.shape.sizeMm),dimensionDeltaMm:delta});
  }
  for(const a of plan.allocations)for(const k of a.offcutIds)check(w.get(k).kind==='piece','offcut retained');
 }
 return {version:1,contract:'FAB-C23-trial',plan,journal,refusal,realization,initialReport:initial,finalReport:final,workSpentUJ:(BigInt(final.energy.spentUJ)-BigInt(initial.energy.spentUJ)).toString(),finalSnapshot:w.snapshot(),physicalPlacement:null,mechanicalCohesion:null,liveAdmission:null,status:complete?'native-inventory-realized-in-sandbox':refusal?'native-refused-partial-sandbox':'insufficient-compatible-stock'};
}
export function verifyFabricationProcess(provider,baseline,sources,assemblyPlan,registry,options,record){
 const r=trialFabricationProcess(provider,baseline,sources,assemblyPlan,registry,options);check(eq(r,record),'process evidence mismatch');return r;
}
