// INFORMATIO C40 — coupled material states observed in one native STRUCTURE.
// No logical gates, signal-copy operation, alternate solver or automatic discovery.
import {readMaterialMemory,trialMaterialMemory,projectMaterialMemorySample} from './memoria.js';
import {canonical,id,fields,integer} from '../core/validation.js';
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b);
const check=(x,m)=>{if(!x)throw Error('MORPHOS INFORMATIO: '+m);};
const unique=a=>new Set(a).size===a.length;
function configuration(p,baseline,c){
 fields(c,['input','outputs']);fields(c.input,['id','sensor']);id(c.input.id);
 check(Array.isArray(c.outputs)&&c.outputs.length>=1&&c.outputs.length<=7,'output scope');
 for(const s of c.outputs){fields(s,['id','sensor','goalRegionId']);id(s.id);check(s.sensor.regions.some(r=>r.id===s.goalRegionId),'output goal');}
 const sites=[c.input,...c.outputs];
 check(unique(sites.map(s=>s.id))&&unique(sites.map(s=>s.sensor.nodeIndex)),'distinct observation sites');
 for(const s of sites)check(readMaterialMemory(p,baseline,s.sensor).observation.readable,'initial readable site');
 return cp(c);
}
function connections(baseline,sample,c){
 // Only free-node axial edges: not a comprehensive graph of all possible
 // mechanical influence (e.g. hinge and contact coupling are not certified).
 const edges=baseline.config.bars.flatMap((b,i)=>!baseline.config.nodes[b.a].fixed&&!baseline.config.nodes[b.b].fixed&&!sample.bars[i].broken?[{barIndex:i,a:b.a,b:b.b,youngPa:b.young,areaM2:b.area,forceN:sample.bars[i].force,storedEnergyJ:sample.bars[i].energy}]:[]);
 const reached=new Set([c.input.sensor.nodeIndex]),q=[...reached];
 for(let i=0;i<q.length;i++)for(const e of edges){const next=e.a===q[i]?e.b:e.b===q[i]?e.a:null;if(next!==null&&!reached.has(next)){reached.add(next);q.push(next);}}
 return {edges,outputReachability:c.outputs.map(s=>({id:s.id,freeAxialPath:reached.has(s.sensor.nodeIndex)})),integratedEnergyFluxJ:null};
}
function frame(baseline,s,c){
 return {revision:s.revision,timeS:s.timeS,sites:[c.input,...c.outputs].map(x=>({id:x.id,nodeIndex:x.sensor.nodeIndex,...projectMaterialMemorySample(s,x.sensor)})),coupling:connections(baseline,s,c),intact:s.intact,mechanicalEnergyJ:s.energy.mechanical};
}
export function describeInformationConfiguration(provider,baseline,config){
 const c=configuration(provider,baseline,config),s=readMaterialMemory(provider,baseline,c.input.sensor).observation;
 return {version:1,contract:'INF-C40-description',configuration:c,observation:frame(baseline,s,c),physicalReader:null,physicalLogicFunction:null,commonWorldBinding:null};
}
function entry(frames,id,region,start){
 for(let i=start+1;i<frames.length;i++)if(frames[i].sites.find(s=>s.id===id).regionId===region&&frames[i-1].sites.find(s=>s.id===id).regionId!==region)return {fromTimeS:frames[i-1].timeS,toTimeS:frames[i].timeS,exactCrossingTimeS:null};
 return null;
}
export function trialInformationPropagation(provider,baseline,config,plan){
 const c=configuration(provider,baseline,config),original=cp(baseline);
 check(Array.isArray(plan.stages)&&plan.stages.some(t=>t.kind==='pulse')&&plan.stages.every(t=>t.kind!=='pulse'||t.nodeIndex===c.input.sensor.nodeIndex),'only input may receive external effort');
 const r=trialMaterialMemory(provider,baseline,c.input.sensor,plan),frames=r.samples.map(s=>frame(baseline,s,c)),initial=frames[0],final=frames.at(-1),firstPulse=plan.stages.findIndex(t=>t.kind==='pulse');
 const inputInitial=initial.sites.find(s=>s.id===c.input.id),inputFinal=final.sites.find(s=>s.id===c.input.id);
 check(inputInitial.readSymbol!==plan.goalRegionId,'input must change for propagation test');
 const inputEntry=entry(frames,c.input.id,plan.goalRegionId,firstPulse);
 const outputs=c.outputs.map(x=>{
  const a=initial.sites.find(s=>s.id===x.id),b=final.sites.find(s=>s.id===x.id);
  check(a.readSymbol!==x.goalRegionId,'output goal must differ from initial read');
  const crossing=entry(frames,x.id,x.goalRegionId,firstPulse);
  const firstRead=frames.slice(firstPulse+1).find(s=>s.sites.find(z=>z.id===x.id).readSymbol===x.goalRegionId);
  let delayBoundsS=null;
  if(crossing&&inputEntry)delayBoundsS=[crossing.fromTimeS-inputEntry.toTimeS,crossing.toTimeS-inputEntry.fromTimeS];
  let finalObservedRetentionS=0;
  for(let i=r.journal.length-1;i>=0;i--){
   const j=r.journal[i],before=frames[i].sites.find(s=>s.id===x.id),after=frames[i+1].sites.find(s=>s.id===x.id);
   if(j.kind!=='retain'||before.readSymbol!==x.goalRegionId||after.readSymbol!==x.goalRegionId)break;
   finalObservedRetentionS+=j.durationS;
  }
  return {id:x.id,initialSymbol:a.readSymbol,finalSymbol:b.readSymbol,goalRegionId:x.goalRegionId,goalReached:b.readSymbol===x.goalRegionId,firstObservedEntry:crossing,firstReadableTimeS:firstRead?.timeS??null,observedEntryDelayBoundsS:delayBoundsS,finalObservedRetentionS,continuousRetentionProven:false};
 });
 const met=r.status==='goal-met-in-sandbox'&&inputFinal.readSymbol===plan.goalRegionId&&outputs.every(x=>x.goalReached);
 check(eq(baseline,original),'source snapshot changed');
 return {version:1,contract:'INF-C40-trial',configuration:c,protocol:cp(plan),initial,final,frames,input:{initialSymbol:inputInitial.readSymbol,finalSymbol:inputFinal.readSymbol,firstObservedEntry:inputEntry},outputs,mechanicalWitness:r,metrics:{externalNetWorkJ:r.metrics.externalWorkJ,dampingLossJ:r.metrics.dampingLossJ,fractureLossJ:r.metrics.fractureLossJ,residualJ:r.metrics.residualJ,withinDeclaredTolerance:r.metrics.withinDeclaredTolerance,elapsedS:r.metrics.elapsedS,outputGoalsReached:outputs.filter(x=>x.goalReached).length,outputCount:outputs.length,statisticalReliability:null,informationCapacityBits:null,energyPerBitJ:null},status:met?'propagation-observed':r.status==='goal-met-in-sandbox'?'output-goal-unmet':r.status,commonWorldBinding:null,liveAdmission:null};
}
// Matched genesis ablation: only named direct free-node bars are removed.
// No in-place disassembly, no new physical authority and no causal universality.
export function compareInformationCouplings(provider,baseline,config,plan,alternatives){
 const c=configuration(provider,baseline,config),s=cp(baseline);
 check(s.state.time===0&&s.state.steps===0&&s.state.brokenAt.every(x=>x===null),'intact genesis required');
 const nodes=new Set([c.input,...c.outputs].map(x=>x.sensor.nodeIndex));
 check(Array.isArray(alternatives)&&alternatives.length>=2&&alternatives.length<=4&&unique(alternatives.map(x=>x.id)),'comparison scope');
 check(s.config.hinges.length===0,'hinged ablation unsupported');
 const rows=alternatives.map(a=>{
  fields(a,['id','removeBarIndices']);id(a.id);check(Array.isArray(a.removeBarIndices)&&a.removeBarIndices.length<=16&&unique(a.removeBarIndices),'ablation scope');
  for(const k of a.removeBarIndices){integer(k,0,s.config.bars.length-1,'bar index');const b=s.config.bars[k];check(nodes.has(b.a)&&nodes.has(b.b),'only direct intersite bars');}
  const cfg={...cp(s.config),bars:s.config.bars.filter((_,i)=>!a.removeBarIndices.includes(i)).map(b=>cp(b))};
  const start=new provider.HydrosStructure(cfg).snapshot();
  check(eq(start.state.x,s.state.x)&&eq(start.state.v,s.state.v)&&eq(start.state.loads,s.state.loads),'matched initial positions, velocities and loads');
  return {id:a.id,removedBarIndices:cp(a.removeBarIndices),result:trialInformationPropagation(provider,start,c,plan)};
 });
 return {version:1,contract:'INF-C40-comparison',rows,selection:null,physicalDisassembly:null,generalCausalLaw:null};
}
export function verifyInformationPropagation(provider,baseline,config,plan,record){
 const r=trialInformationPropagation(provider,baseline,config,plan);check(eq(r,record),'information evidence mismatch');return r;
}
export function exportInformationEvidence(provider,baseline,config,plan,record){
 const r=verifyInformationPropagation(provider,baseline,config,plan,record);
 return {version:1,contract:'INF-C40-evidence',configuration:r.configuration,protocol:r.protocol,status:r.status,input:r.input,outputs:r.outputs,frames:r.frames,metrics:r.metrics,personalEvidence:false,recipientReevaluationRequired:true,discoveredLogic:null,commonWorldBinding:null,liveAdmission:null};
}
