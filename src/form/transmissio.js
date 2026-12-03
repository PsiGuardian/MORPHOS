// TRANSMISSIO C36 — native THERMOS transmission in one closed conductive domain.
// Graph and regional accounting are observations; no alternate physical integrator.
import {canonical,id,fields,integer,number} from '../core/validation.js';
const cp=structuredClone,eq=(a,b)=>canonical(a)===canonical(b),order=(a,b)=>a<b?-1:a>b?1:0;
const check=(x,m)=>{if(!x)throw Error('MORPHOS TRANSMISSIO: '+m);};
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const sum=a=>a.reduce((s,x)=>{check(finite(x)&&finite(s+x),'finite energy ledger');return s+x;},0);
const uniq=a=>new Set(a).size===a.length,close=(a,b,tol=1e-9)=>finite(a)&&finite(b)&&Math.abs(a-b)<=tol*Math.max(1,Math.abs(a),Math.abs(b));
function providerCheck(p){check(p?.THERMOS_PORT_VERSION===1&&typeof p?.HydrosThermos==='function'&&typeof p.HydrosThermos.restore==='function','native THERMOS v1 required');}
function restore(p,s){
 providerCheck(p);check(s?.version===1&&Array.isArray(s.state?.temperature)&&s.state.temperature.length<=4096,'native grid budget');
 const w=p.HydrosThermos.restore(cp(s));check(eq(w.snapshot(),s),'snapshot witness');
 const r=w.report();check(r.boundary==='insulated'&&['power','boundaryFlux','u','v'].every(k=>s.state[k].every(x=>x===0)),'closed stationary conduction required');return w;
}
function partition(c,n){
 fields(c,['regions','sourceRegionIds','loadRegionIds']);
 check(Array.isArray(c.regions)&&c.regions.length>=2&&c.regions.length<=32&&uniq(c.regions.map(r=>r.id)),'region budget');
 const seen=new Set();
 for(const r of c.regions){fields(r,['id','cells']);id(r.id);check(Array.isArray(r.cells)&&r.cells.length>0&&r.cells.length<=n,'region cells');for(const k of r.cells){integer(k,0,n-1,'cell index');check(!seen.has(k),'disjoint partition');seen.add(k);}}
 check(seen.size===n,'complete grid partition');
 for(const a of [c.sourceRegionIds,c.loadRegionIds]){check(Array.isArray(a)&&a.length>=1&&uniq(a)&&a.every(k=>c.regions.some(r=>r.id===k)),'objective regions');}
 check(uniq([...c.sourceRegionIds,...c.loadRegionIds]),'source/load separation');
 return cp(c);
}
function graph(s,r,c){
 const {nx,ny,dx,dy,depth}=r.grid,k=s.config.conductivity,T=s.state.temperature,owner=new Map(c.regions.flatMap(x=>x.cells.map(i=>[i,x.id]))),edges=[];
 const add=(a,b,area,distance)=>{
  const conductanceWPerK=k[a]&&k[b]?2*k[a]*k[b]/(k[a]+k[b])*area/distance:0,gradientK=T[a]-T[b],instantaneousFluxW=conductanceWPerK*gradientK;
  check([conductanceWPerK,gradientK,instantaneousFluxW].every(finite)&&conductanceWPerK>=0,'native face projection');
  edges.push({a,b,fromRegion:owner.get(a),toRegion:owner.get(b),conductanceWPerK,gradientK,instantaneousFluxW});
 };
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const a=y*nx+x;if(x+1<nx)add(a,a+1,dy*depth,dx);if(y+1<ny)add(a,a+nx,dx*depth,dy);}
 const adj=Array.from({length:nx*ny},()=>[]);
 for(const e of edges)if(e.conductanceWPerK>0){adj[e.a].push(e.b);adj[e.b].push(e.a);}
 const seen=new Set(),components=[];
 for(let a=0;a<adj.length;a++)if(!seen.has(a)){const q=[a];seen.add(a);for(let i=0;i<q.length;i++)for(const b of adj[q[i]])if(!seen.has(b)){seen.add(b);q.push(b);}components.push({cells:q.sort((a,b)=>a-b),regions:[...new Set(q.map(k=>owner.get(k)))].sort(order)});}
 const reachability=c.sourceRegionIds.flatMap(from=>c.loadRegionIds.map(to=>({from,to,connected:components.some(q=>q.regions.includes(from)&&q.regions.includes(to))})));
 return {edges,components,reachability,integratedFaceEnergyJ:null};
}
function observe(p,s,c){
 const w=restore(p,s),r=w.report(),T=w.fields().temperature,{dx,dy,depth}=r.grid,vol=dx*dy*depth,C=s.config.density.map((rho,i)=>rho*s.config.heatCapacity[i]*vol);
 check(C.length===T.length&&C.every(x=>finite(x)&&x>0),'native capacities');
 const g=graph(s,r,c);
 const regions=c.regions.map(a=>{
  const capacityJK=sum(a.cells.map(i=>C[i])),energyJ=sum(a.cells.map(i=>C[i]*T[i]));
  const netInstantaneousInflowW=sum(g.edges.map(e=>e.fromRegion===a.id&&e.toRegion!==a.id?-e.instantaneousFluxW:e.toRegion===a.id&&e.fromRegion!==a.id?e.instantaneousFluxW:0));
  return {id:a.id,cells:cp(a.cells),capacityJK,energyJ,meanTemperatureK:energyJ/capacityJK,minTemperatureK:Math.min(...a.cells.map(i=>T[i])),maxTemperatureK:Math.max(...a.cells.map(i=>T[i])),netInstantaneousInflowW};
 });
 check(close(sum(regions.map(x=>x.energyJ)),r.energy.thermal)&&close(sum(regions.map(x=>x.netInstantaneousInflowW)),0,1e-7),'regional ledger projection');
 return {timeS:r.time,steps:r.steps,grid:cp(r.grid),massKg:r.mass,energy:cp(r.energy),temperaturesK:T,capacitiesJK:C,regions,graph:g,sourceEnergyJ:sum(regions.filter(x=>c.sourceRegionIds.includes(x.id)).map(x=>x.energyJ)),loadEnergyJ:sum(regions.filter(x=>c.loadRegionIds.includes(x.id)).map(x=>x.energyJ)),model:'native stationary sensible heat conduction',commonWorldBinding:null};
}
export function describeTransmissionNetwork(provider,baseline,configuration){
 const w=restore(provider,baseline),c=partition(configuration,w.fields().temperature.length);
 return {version:1,contract:'TRN-C36-description',configuration:c,observation:observe(provider,baseline,c),function:null};
}
function protocol(p){
 fields(p,['id','stages','goal','residualToleranceJ']);id(p.id);number(p.residualToleranceJ,1e-12,1,'energy tolerance');fields(p.goal,['minLoadGainJ']);number(p.goal.minLoadGainJ,1e-9,1e12,'load gain');
 check(Array.isArray(p.stages)&&p.stages.length>=1&&p.stages.length<=16,'stage budget');let duration=0;
 for(const t of p.stages){fields(t,['durationS','maxDt','maxSubsteps']);number(t.durationS,.001,4,'duration');number(t.maxDt,1e-6,4,'time step');integer(t.maxSubsteps,1,4096,'native step budget');duration+=t.durationS;}
 check(duration<=16,'total duration budget');return cp(p);
}
export function trialTransmission(provider,baseline,configuration,plan){
 const original=cp(baseline),w=restore(provider,baseline),c=partition(configuration,w.fields().temperature.length),p=protocol(plan);
 let state=cp(baseline);const initial=observe(provider,state,c),samples=[initial],journal=[];let refusal=null;
 for(const [i,t] of p.stages.entries()){
  const before=samples.at(-1),solver=restore(provider,state),saved=solver.snapshot();let step;
  try{step=solver.step(t.durationS,{maxDt:t.maxDt,maxSubsteps:t.maxSubsteps});}catch(e){if(!(e instanceof RangeError))throw e;check(eq(solver.snapshot(),saved),'native refusal mutated state');refusal={stage:i,reason:String(e.message)};break;}
  const next=solver.snapshot(),after=observe(provider,next,c);
  check(eq(next.config,state.config)&&eq(after.capacitiesJK,before.capacitiesJK)&&eq(next.state.power,state.state.power)&&eq(next.state.boundaryFlux,state.state.boundaryFlux)&&eq(next.state.u,state.state.u)&&eq(next.state.v,state.state.v),'unchanged native domain');
  check(close(after.timeS-before.timeS,t.durationS)&&after.steps-before.steps===step.substeps&&after.massKg===before.massKg,'native clock and mass');
  check(['sourceHeat','boundaryHeat','recoveredHeat'].every(k=>after.energy[k]===before.energy[k]),'no imported or external heat');
  // Region energy difference equals net internal exchange over interval in closed stationary model.
  // Compute from temperature differences, avoiding subtraction of large absolute inventories.
  const regionTransfers=c.regions.map(r=>({regionId:r.id,netReceivedJ:sum(r.cells.map(k=>before.capacitiesJK[k]*(after.temperaturesK[k]-before.temperaturesK[k])))}));
  const residualJ=sum(regionTransfers.map(r=>r.netReceivedJ)),nativeResidualIncrementJ=after.energy.residual-before.energy.residual;
  const agreement=close(residualJ,nativeResidualIncrementJ,Math.max(1e-9,p.residualToleranceJ));
  const withinDeclaredTolerance=agreement&&Math.abs(residualJ)<=p.residualToleranceJ&&Math.abs(nativeResidualIncrementJ)<=p.residualToleranceJ;
  // Entropy change under the stated constant heat-capacity model; not heat loss.
  const entropyChangeJK=before.temperaturesK.every((x,k)=>x>0&&after.temperaturesK[k]>0)?sum(before.temperaturesK.map((x,k)=>before.capacitiesJK[k]*Math.log1p((after.temperaturesK[k]-x)/x))):null;
  journal.push({stage:i,durationS:t.durationS,nativeSubsteps:step.substeps,regionTransfers,residualJ,nativeResidualIncrementJ,withinDeclaredTolerance,entropyChangeJK});
  state=next;samples.push(after);
 }
 const final=samples.at(-1),regionalNet=c.regions.map(r=>({regionId:r.id,netReceivedJ:sum(r.cells.map(k=>initial.capacitiesJK[k]*(final.temperaturesK[k]-initial.temperaturesK[k])))}));
 const sourceNetReleaseJ=-sum(regionalNet.filter(r=>c.sourceRegionIds.includes(r.regionId)).map(r=>r.netReceivedJ));
 const loadNetGainJ=sum(regionalNet.filter(r=>c.loadRegionIds.includes(r.regionId)).map(r=>r.netReceivedJ));
 const intermediateNetGainJ=sum(regionalNet.filter(r=>!c.sourceRegionIds.includes(r.regionId)&&!c.loadRegionIds.includes(r.regionId)).map(r=>r.netReceivedJ));
 const residualJ=sum(regionalNet.map(r=>r.netReceivedJ)),nativeResidualIncrementJ=final.energy.residual-initial.energy.residual,elapsedS=final.timeS-initial.timeS;
 const withinDeclaredTolerance=Math.abs(residualJ)<=p.residualToleranceJ&&Math.abs(nativeResidualIncrementJ)<=p.residualToleranceJ&&journal.every(j=>j.withinDeclaredTolerance);
 check(eq(baseline,original),'source snapshot changed');
 return {version:1,contract:'TRN-C36-trial',configuration:c,protocol:p,initial,final,samples,journal,refusal,metrics:{regionalNet,sourceNetReleaseJ,loadNetGainJ,intermediateNetGainJ,residualJ,nativeResidualIncrementJ,withinDeclaredTolerance,elapsedS,meanNetLoadPowerW:elapsedS>0?loadNetGainJ/elapsedS:null,entropyChangeJK:journal.every(j=>j.entropyChangeJK!==null)?sum(journal.map(j=>j.entropyChangeJK)):null,sourceAttributedDeliveryJ:null,transmissionEfficiency:null,usefulOutputWorkJ:null},checkpoint:state,status:refusal?'native-refused-partial-sandbox':!withinDeclaredTolerance?'residual-outside-tolerance':loadNetGainJ>=p.goal.minLoadGainJ?'goal-met-in-sandbox':'goal-unmet',liveAdmission:null};
}
// Matched initial temperatures, density, capacity, grid and protocol. Vary only native conductivity.
// No mutation of a running solver's topology or unsupported geometry-to-conductivity inference.
export function compareTransmissionTopologies(provider,baseline,configuration,plan,alternatives){
 const w=restore(provider,baseline),s=w.snapshot(),n=s.state.temperature.length;
 check(s.state.time===0&&s.state.steps===0&&eq(s.state.temperature,s.config.temperature)&&['sourceHeat','boundaryHeat','recoveredHeat'].every(k=>s.state[k]===0),'genesis comparison only');
 check(Array.isArray(alternatives)&&alternatives.length>=2&&alternatives.length<=4&&uniq(alternatives.map(a=>a.id)),'comparison budget');
 const rows=alternatives.map(a=>{
  fields(a,['id','conductivity']);id(a.id);check(Array.isArray(a.conductivity)&&a.conductivity.length===n,'conductivity field');a.conductivity.forEach(x=>number(x,0,1e9,'conductivity'));
  const next=new provider.HydrosThermos({...cp(s.config),conductivity:cp(a.conductivity)}).snapshot();
  return {id:a.id,result:trialTransmission(provider,next,configuration,plan)};
 });
 return {version:1,contract:'TRN-C36-comparison',rows,selection:null,physicalReconfiguration:null};
}
export function verifyTransmission(provider,baseline,configuration,plan,record){
 const r=trialTransmission(provider,baseline,configuration,plan);check(eq(r,record),'transmission evidence mismatch');return r;
}
export function exportTransmissionEvidence(provider,baseline,configuration,plan,record){
 const r=verifyTransmission(provider,baseline,configuration,plan,record);
 return {version:1,contract:'TRN-C36-evidence',configuration:r.configuration,protocol:r.protocol,status:r.status,initial:r.initial,final:r.final,metrics:r.metrics,journal:r.journal,refusal:r.refusal,personalEvidence:false,recipientReevaluationRequired:true,commonWorldBinding:null,liveAdmission:null};
}
