// CONSORTIUM C20 — observed exchange graph and matched detached protocol experiments.
import {initialSymbiosis,advanceSymbiosis} from './symbiosis.js';
import {canonical,id,fields} from '../core/validation.js';
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b),order=(a,b)=>a<b?-1:a>b?1:0;
const check=(x,m)=>{if(!x)throw Error('MORPHOS CONSORTIUM: '+m);};
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const add=(a,b)=>{check(nat(a)&&nat(b)&&nat(a+b),'counter capacity');return a+b;};
const key=(...x)=>canonical(x);
function components(vertices,edges,directed=false){
 const graph=new Map(vertices.map(v=>[v,[]]));
 for(const e of edges){graph.get(e.from).push(e.to);if(!directed)graph.get(e.to).push(e.from);}
 const reach=v=>{const seen=new Set([v]),q=[v];while(q.length)for(const x of graph.get(q.pop()))if(!seen.has(x)){seen.add(x);q.push(x);}return seen;};
 const seen=new Set(),groups=[];for(const v of vertices)if(!seen.has(v)){const r=[...reach(v)].filter(x=>!directed||reach(x).has(v)).sort(order);for(const x of r)seen.add(x);groups.push(r);}
 return groups;
}
export function analyzeConsortium(symbiosis,{minTransactions=2}={}){
 check(symbiosis?.contract==='SYM-C19'&&Array.isArray(symbiosis.exchanges)&&symbiosis.exchanges.length<=128&&nat(minTransactions)&&minTransactions>=1&&minTransactions<=128,'exchange scope');
 const m=new Map(),vertices=new Set(),costs=new Map(),seen=new Set();
 for(const x of symbiosis.exchanges){
  id(x.transactionId);id(x.from);id(x.to);id(x.payer);check(!seen.has(x.transactionId)&&x.from!==x.to&&nat(x.grams)&&x.grams>0&&nat(x.handlingWorkUJ)&&[x.from,x.to].includes(x.payer),'exchange record');seen.add(x.transactionId);
  vertices.add(x.from);vertices.add(x.to);
  const k=key(x.from,x.to,x.materialRef,x.phase),v=m.get(k)??{from:x.from,to:x.to,materialRef:cp(x.materialRef),phase:x.phase,grams:0,transactions:0};
  v.grams=add(v.grams,x.grams);v.transactions++;m.set(k,v);
  costs.set(x.payer,add(costs.get(x.payer)??0,x.handlingWorkUJ));
 }
 const nodes=[...vertices].sort(order),edges=[...m.values()].filter(e=>e.transactions>=minTransactions).sort((a,b)=>order(key(a.from,a.to,a.materialRef,a.phase),key(b.from,b.to,b.materialRef,b.phase)));
 const weak=components(nodes,edges),strong=components(nodes,edges,true);
 const removal=nodes.map(removed=>{
  const retained=nodes.filter(v=>v!==removed),surviving=edges.filter(e=>e.from!==removed&&e.to!==removed);
  const before=components(retained,edges.filter(e=>e.from!==removed&&e.to!==removed)); // static deletion only, no counterfactual physical execution
  return {removed,remainingComponents:before,remainingDirectedComponents:components(retained,surviving,true),lostEdges:edges.length-surviving.length,physicalResilience:null};
 });
 return {version:1,contract:'CNS-C20-analysis',minTransactions,nodes,edges,weakComponents:weak,strongComponents:strong,removal,handlingWorkByOrganism:nodes.map(organismId=>({organismId,handlingWorkUJ:costs.get(organismId)??0})),functionalComplementarity:null,biologicalBenefit:null,centralPolicy:null};
}
export function initialConsortium(worldId,configuration,attributions,options={}){
 const symbiosis=initialSymbiosis(worldId,configuration,attributions);
 return {version:1,contract:'CNS-C20',symbiosis,analysis:analyzeConsortium(symbiosis,options)};
}
export function advanceConsortium(head,frame,transition=null){
 check(head?.version===1&&head.contract==='CNS-C20','registry contract');check(eq(head.analysis,analyzeConsortium(head.symbiosis,{minTransactions:head.analysis.minTransactions})),'analysis head');
 const symbiosis=advanceSymbiosis(head.symbiosis,frame,transition);
 return {version:1,contract:'CNS-C20',symbiosis,analysis:analyzeConsortium(symbiosis,{minTransactions:head.analysis.minTransactions})};
}
export function replayConsortium(worldId,configuration,attributions,events,options={}){
 check(Array.isArray(events)&&events.length<=128,'history budget');let s=initialConsortium(worldId,configuration,attributions,options);
 for(const e of events){fields(e,['frame','transition']);s=advanceConsortium(s,e.frame,e.transition);}return s;
}
export function restoreConsortium(checkpoint,worldId,configuration,attributions,events,options={}){
 const s=replayConsortium(worldId,configuration,attributions,events,options);check(eq(s,checkpoint),'historical checkpoint mismatch');return s;
}
// Same material route and amounts; only payer assignment changes. This measures cost allocation,
// not the benefit of cooperation relative to all possible individual strategies.
export function compareConsortiumProtocols(provider,{worldId,configuration,attributions,frame,baseline,namespace,transfers}){
 id(worldId);id(namespace);check(namespace.length<=40&&Array.isArray(transfers)&&transfers.length>=1&&transfers.length<=16,'trial budget');
 const p=provider?.cinematicaPhysicalWorldPort,o=provider?.physicalObservationPortV5;
 check(p?.version===5&&o?.version===5,'native provider');
 const payers=new Set(frame.associations.map(a=>a.actorId));
 for(const t of transfers){fields(t,['from','to','constituent','phase','grams','referencePayer','collectivePayer']);id(t.from);id(t.to);check(t.from!==t.to&&nat(t.constituent)&&nat(t.grams)&&t.grams>0&&['solid','liquid'].includes(t.phase)&&payers.has(t.referencePayer)&&payers.has(t.collectivePayer),'transfer protocol');}
 check(new Set(transfers.map(t=>t.referencePayer)).size===1&&new Set(transfers.map(t=>t.collectivePayer)).size>=2,'individual vs collective payer assignments');
 const run=mode=>{
  let state=p.restore(cp(baseline));check(eq(p.checkpoint(state),baseline)&&eq(o.world(state,{includeContacts:false}),frame.observation),'baseline witness');
  let s=advanceConsortium(initialConsortium(worldId,configuration,attributions,{minTransactions:1}),frame);const receipts=[];
  for(const [i,t] of transfers.entries()){
   const actor=t[mode+'Payer'],command={id:namespace+'-'+i,kind:'matter',expectedRevision:state.revision,operation:{kind:'transfer',actor,from:t.from,to:t.to,constituent:t.constituent,phase:t.phase,grams:t.grams}};
   const r=o.stepWorld(state,command,{includeContacts:false}),{state:next,...result}=r;state=next;
   s=advanceConsortium(s,{...frame,barrier:frame.barrier+i+1,observation:r.observation},{command,result});receipts.push(cp(r.receipt));
  }
  check(s.symbiosis.exchanges.length===transfers.length,'all transfers must be witnessed');
  const end=s.symbiosis.ecology.census.nativeHead.observation;
  return {receipts,exchanges:s.symbiosis.exchanges,work:s.analysis.handlingWorkByOrganism,slots:end.slots,balances:end.balances};
 };
 const reference=run('reference'),collective=run('collective');
 check(eq(reference.slots,collective.slots)&&eq(reference.balances.constituents,collective.balances.constituents),'matched material outcome');
 const w=(r,k)=>r.work.find(x=>x.organismId===k)?.handlingWorkUJ??0;
 const individualDeltas=frame.associations.map(a=>({organismId:a.organismId,handlingWorkDeltaUJ:w(collective,a.organismId)-w(reference,a.organismId),biologicalBenefit:null}));
 return {version:1,contract:'CNS-C20-comparison',worldId,baselineRevision:frame.observation.revision,reference,collective,individualDeltas,consent:null,selection:null,status:'isolated-cost-allocation-experiment'};
}
export function verifyConsortiumProtocols(provider,input,record){
 const r=compareConsortiumProtocols(provider,input);check(eq(r,record),'comparison evidence mismatch');return r;
}
