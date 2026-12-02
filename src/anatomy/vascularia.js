// VASCULARIA C03: read-only projection of HYDROS VASCULARIS v1.
import {proposeInteriora} from './interiora.js';
import {projectPhysicalWorld} from '../projection/physical-observation.js';
import {id} from '../core/validation.js';
const check=(x,m)=>{if(!x)throw Error('VASCULARIA: '+m);};
const key=(...x)=>JSON.stringify(x);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const finite=Number.isFinite;
const near=(a,b)=>Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(a),Math.abs(b));
export function projectVascularia(input){
 const {organismId,actorId,worldId,observation}=input;id(organismId);id(actorId);
 const p=projectPhysicalWorld(worldId,observation),a=p.actors.find(x=>x.id===actorId);
 check(a&&a.mechanicalBodyId!==null,'native actor');
 const owned=new Set([a.mechanicalBodyId,...a.segmentBodyIds]),interior=proposeInteriora(input);
 const roots=interior.roots.map(r=>{
  check(r.bodyId!==null&&owned.has(r.bodyId),'compartment ownership');
  const rootId=key(worldId,organismId,r.regionId,'root'),ids=new Map(r.children.map(c=>[c.id,key(worldId,organismId,r.regionId,c.phase)]));
  return {...r,id:rootId,children:r.children.map(c=>({...c,id:ids.get(c.id),parentId:rootId})),interfaces:r.interfaces.map(i=>({...i,id:key(ids.get(i.from),ids.get(i.to)),from:ids.get(i.from),to:ids.get(i.to)}))};
 });
 const byBody=new Map(roots.map(r=>[r.bodyId,r]));check(byBody.size===roots.length,'duplicate body');
 const networks=a.metabolism?.vascularNetworks??[];
 check(Array.isArray(networks)&&networks.length<=32,'network list');
 const netIds=new Set(),usedBodies=new Set();
 const out=networks.map(n=>{
  id(n.networkId);check(n.version===1&&n.actorId===actorId&&n.physicalTimeS===p.physicalTimeS&&!netIds.has(n.networkId),'native network scope');netIds.add(n.networkId);
  check(Array.isArray(n.compartments)&&n.compartments.length>=2&&n.compartments.length<=32&&Array.isArray(n.edges)&&n.edges.length<=64,'network bounds');
  const nodes=n.compartments.map(c=>{
   const r=byBody.get(c.bodyId);check(r&&!usedBodies.has(c.bodyId),'explicit native compartment mapping');usedBodies.add(c.bodyId);
   const stock=r.materialStocks.find(s=>s.ref.id===n.constituent?.id&&s.ref.revision===n.constituent?.revision);
   check(nat(c.liquidG)&&c.liquidG===(stock?.liquidG??0)&&nat(c.minG)&&nat(c.maxG)&&c.minG<c.maxG&&c.liquidG<=c.maxG&&c.deficitG===Math.max(0,c.minG-c.liquidG)&&c.capacityRemainingG===c.maxG-c.liquidG&&finite(c.pressurePa)&&finite(c.referencePressurePa)&&finite(c.stiffnessPaPerG)&&c.stiffnessPaPerG>0&&nat(c.referenceG)&&near(c.pressurePa,c.referencePressurePa+c.stiffnessPaPerG*(c.liquidG-c.referenceG)),'native stock/pressure witness');
   return {id:key(worldId,organismId,n.networkId,c.bodyId),rootId:r.id,bodyId:c.bodyId,role:c.role,liquidG:c.liquidG,pressurePa:c.pressurePa,deficitG:c.deficitG,capacityRemainingG:c.capacityRemainingG};
  });
  const map=new Map(nodes.map(c=>[c.bodyId,c])),edges=new Set(),pairs=new Set();
  const connections=n.edges.map(e=>{
   id(e.id);const from=map.get(e.a),to=map.get(e.b),pair=key(...[e.a,e.b].sort());
   check(from&&to&&from!==to&&!edges.has(e.id)&&!pairs.has(pair)&&finite(e.pressureDifferencePa)&&near(e.pressureDifferencePa,from.pressurePa-to.pressurePa)&&finite(e.conductanceGPerPaS)&&e.conductanceGPerPaS>0&&finite(e.maxRateGps)&&e.maxRateGps>0,'native edge witness');edges.add(e.id);pairs.add(pair);
   return {id:key(worldId,organismId,n.networkId,e.id),nativeEdgeId:e.id,from:from.id,to:to.id,pressureDifferencePa:e.pressureDifferencePa,conductanceGPerPaS:e.conductanceGPerPaS,maxRateGps:e.maxRateGps,flowM3ps:null,geometry:null};
  });
  const reached=new Set([nodes[0].id]);for(let i=0;i<nodes.length;i++)for(const e of connections){if(reached.has(e.from))reached.add(e.to);if(reached.has(e.to))reached.add(e.from);}
  check(reached.size===nodes.length,'network connectivity');
  return {id:key(worldId,organismId,n.networkId),nativeNetworkId:n.networkId,constituent:structuredClone(n.constituent),nodes,connections,ledger:structuredClone(n.ledger),pump:structuredClone(n.pump??null),phase:n.phase??null,pressureModel:n.model,geometryStatus:'unfunded-conduit-volume-unavailable'};
 });
 return {version:1,contract:'VAS-C03',worldId,organismId,actorId,physicalRevision:p.revision,roots,networks:out,physicalAuthority:'HYDROS',status:'read-only-projection'};
}
