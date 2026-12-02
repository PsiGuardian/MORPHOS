// HYDROS PHYSICAL OBSERVATION v1 consumer. No HYDROS import or physical mutation.
import {jsonData,id,ref,canonical,requireThat as check} from '../core/validation.js';
import {measureConvexCell} from '../form/convex-cells.js';
import {sub,cross,dot,norm,add,mul} from '../core/math.js';
const eq=(a,b)=>canonical(a)===canonical(b),copy=structuredClone;
const nat=v=>Number.isSafeInteger(v)&&v>=0;
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const v3=v=>Array.isArray(v)&&v.length===3&&v.every(finite);
const bounded=(a,n)=>Array.isArray(a)&&a.length<=n;
function records(a,n){check(bounded(a,n),'OBSERVATION record budget');const m=new Map();for(const r of a){jsonData(r);id(r.id);check(!m.has(r.id),'OBSERVATION duplicate ID');m.set(r.id,r);}return m;}
const scoped=(scope,id)=>JSON.stringify([scope,id]);
function shape(b,version){
 const q=b.orientationWXYZ;check(v3(b.positionM)&&Array.isArray(q)&&q.length===4&&q.every(finite)&&Math.abs(Math.hypot(...q)-1)<1e-7,'OBSERVATION body pose');
 const s=b.shape;
 if(version>=2&&s?.kind==='convex'){
  check(bounded(s.vertices,128)&&s.vertices.length>=4&&bounded(s.triangles,252)&&s.triangles.length>=4&&v3(b.shapeCentreOfMassLocalM),'OBSERVATION convex shape');
  // Internal geometry-validation tag only, never a physical or visual material binding.
  const cell={version:1,id:b.id,materialRef:{id:'geometry-validation',revision:1},vertices:s.vertices,faces:s.triangles};
  const volume=measureConvexCell(cell),origin=s.vertices[0];let centroid=[0,0,0],total=0;
  for(const f of s.triangles){const [a,b,c]=f.map(i=>sub(s.vertices[i],origin));const v=dot(a,cross(b,c))/6;total+=v;centroid=add(centroid,mul(add(add(a,b),c),v/4));}
  check(total>0&&Math.abs(total-volume)<=volume*1e-8,'OBSERVATION convex volume');
  centroid=add(origin,mul(centroid,1/total));check(norm(sub(centroid,b.shapeCentreOfMassLocalM))<=1e-8*Math.max(1,...s.vertices.map(v=>norm(sub(v,origin)))),'OBSERVATION convex centre of mass');
  return {kind:'convex',verticesM:s.vertices.map(v=>sub(v,b.shapeCentreOfMassLocalM)),triangles:copy(s.triangles),positionM:copy(b.positionM),orientationXYZW:[q[1],q[2],q[3],q[0]],localOrigin:'native-centre-of-mass',polyhedralVolumeM3:volume};
 }
 check(s&&['box','sphere'].includes(s.kind),'OBSERVATION shape');
 const size=s.kind==='box'?(v3(s.halfM)&&s.halfM.every(x=>x>0)?s.halfM.map(x=>2*x):null):(finite(s.radiusM)&&s.radiusM>0?Array(3).fill(2*s.radiusM):null);
 check(size,'OBSERVATION shape dimensions');
 return {kind:s.kind==='box'?'box':'ellipsoid',sizeM:size,positionM:copy(b.positionM),orientationXYZW:[q[1],q[2],q[3],q[0]]};
}
function stocks(a){check(bounded(a,64),'OBSERVATION material stocks');const ids=new Set();for(const r of a){ref(r.ref);const k=canonical(r.ref);check(!ids.has(k)&&['solidG','liquidG','vapourG'].every(x=>nat(r[x])),'OBSERVATION material stock');ids.add(k);}}

function constraints(scope,o,bs){
 const v=o.schemaVersion,actors=records(o.actors,128),gs=records(o.grips,512),js=v===5?records(o.joints,32):new Map();
 const key=(kind,id)=>JSON.stringify([scope,kind,id]),unit=x=>v3(x)&&Math.abs(norm(x)-1)<1e-7;
 const nonneg=x=>finite(x)&&x>=0;
 function anchors(g){check(bs.has(g.a)&&bs.has(g.b)&&g.a!==g.b&&v3(g.anchorALocalM)&&v3(g.anchorBLocalM)&&v3(g.anchorAWorldM)&&v3(g.anchorBWorldM)&&nonneg(g.anchorGapM)&&Math.abs(norm(sub(g.anchorAWorldM,g.anchorBWorldM))-g.anchorGapM)<1e-7*Math.max(1,g.anchorGapM),'OBSERVATION constraint anchors');}
 const grips=[...gs.values()].map(g=>{anchors(g);check(['active','lost','released'].includes(g.status)&&['preloadN','friction','maxForceN','maxTorqueNm','releaseDistanceM'].every(k=>nonneg(g[k])),'OBSERVATION grip');if(v>=4)id(g.group);
  if(g.axisALocal!==undefined)check(unit(g.axisALocal)&&unit(g.axisBLocal)&&unit(g.axisAWorld)&&unit(g.axisBWorld)&&nonneg(g.axisErrorRad),'OBSERVATION grip axis');
  return {key:key('grip',g.id),native:copy(g),bodyKeys:[key('body',g.a),key('body',g.b)],status:g.status,segmentM:g.status==='active'?[copy(g.anchorAWorldM),copy(g.anchorBWorldM)]:null,groupId:g.group??null,axisWorld:g.axisAWorld??null,carriedBodyId:null,wearing:null,physicalAuthority:'HYDROS'};
 });
 const joints=v===5?[...js.values()].map(j=>{anchors(j);check(['ball','hinge','slider'].includes(j.kind)&&bs.has(j.ownerBody)&&v3(j.pointM)&&nonneg(j.transverseGapM),'OBSERVATION joint');
  if(j.kind==='ball')check([j.axisWorld,j.axisErrorRad,j.angleRad,j.displacementM].every(x=>x===null),'OBSERVATION ball axis');
  else check(unit(j.axisWorld)&&nonneg(j.axisErrorRad)&&(j.angleRad===null||finite(j.angleRad))&&finite(j.displacementM)&&finite(j.min)&&finite(j.max)&&j.min<j.max&&nonneg(j.limitTolerance),'OBSERVATION joint axis and limits');
  return {key:key('joint',j.id),native:copy(j),bodyKeys:[key('body',j.a),key('body',j.b)],pointM:copy(j.pointM),axisWorld:copy(j.axisWorld),coordinate:j.kind==='hinge'?{unit:'rad',value:j.angleRad,min:j.min,max:j.max}:j.kind==='slider'?{unit:'m',value:j.displacementM,min:j.min,max:j.max}:null,physicalAuthority:'HYDROS',anatomicalBinding:null};
 }):null;
 for(const a of actors.values()){
  check((a.mechanicalBodyId===null||bs.has(a.mechanicalBodyId))&&a.carriedBodyId===null&&a.carriedBodyStatus==='not-inferred-from-point-grip'&&Array.isArray(a.activeGripIds),'OBSERVATION actor binding');
  const segments=v===5?a.segmentBodyIds:[];check(Array.isArray(segments)&&new Set(segments).size===segments.length&&segments.every(i=>bs.has(i)),'OBSERVATION actor segments');
  const expected=[...gs.values()].filter(g=>g.status==='active'&&(g.a===a.mechanicalBodyId||segments.includes(g.a))).map(g=>g.id).sort();
  check(eq([...a.activeGripIds].sort(),expected),'OBSERVATION actor grip coverage');
 }
 return {grips,joints};
}

export function projectPhysicalWorld(scope,o){
 id(scope);check([1,2,3,4,5].includes(o?.schemaVersion)&&o.domain==='physical-world'&&nat(o.revision)&&finite(o.physicalTimeS)&&o.physicalTimeS>=0&&v3(o.gravityMps2),'OBSERVATION world version');
 const bs=records(o.bodies,512),ss=records(o.slots,2048),ls=records(o.links,128);records(o.actors,128);
 const bodies=o.bodies.map(b=>{check(finite(b.massKg)&&b.massKg>0&&typeof b.fixed==='boolean'&&['external-fixed-boundary','material-slot'].includes(b.massAuthority),'OBSERVATION body mass');stocks(b.materialStocks);check(b.materialSlotId===null||ss.has(b.materialSlotId),'OBSERVATION body slot');return {key:scoped(scope,b.id),native:copy(b),geometry:shape(b,o.schemaVersion)};});
 const slots=o.slots.map(s=>{stocks(s.materialStocks);check(v3(s.positionM)&&['reduced-column-volume','gas-volume-not-modeled'].includes(s.geometryModel),'OBSERVATION slot geometry');return {key:scoped(scope,s.id),native:copy(s),terrainMesh:null};});
 const links=o.links.map(l=>{check(bs.has(l.a)&&bs.has(l.b)&&l.a!==l.b&&typeof l.broken==='boolean'&&l.model==='centre-axial-spring'&&v3(l.anchorAWorldM)&&v3(l.anchorBWorldM)&&(l.materialSlotId===null||ss.has(l.materialSlotId)),'OBSERVATION link');return {key:scoped(scope,l.id),native:copy(l),surfaceAnchor:null};});
 check(bounded(o.assemblies,512),'OBSERVATION assemblies');const grouped=new Set();
 const assemblies=o.assemblies.map(a=>{jsonData(a);check(a.rigidAssembly===false&&a.model==='connected-active-axial-links'&&Array.isArray(a.bodyIds)&&a.bodyIds.length>1&&Array.isArray(a.linkIds),'OBSERVATION assembly');const members=new Set(a.bodyIds);check(members.size===a.bodyIds.length&&a.bodyIds.every(i=>bs.has(i)&&!grouped.has(i)),'OBSERVATION assembly members');const expected=o.links.filter(l=>!l.broken&&members.has(l.a)&&members.has(l.b)).map(l=>l.id).sort();check(eq([...a.linkIds].sort(),expected),'OBSERVATION assembly links');const reached=new Set([a.bodyIds[0]]);for(let i=0;i<members.size;i++)for(const k of expected){const l=ls.get(k);if(reached.has(l.a)||reached.has(l.b)){reached.add(l.a);reached.add(l.b);}}check(reached.size===members.size,'OBSERVATION disconnected assembly');for(const i of members)grouped.add(i);return {...copy(a),bodyKeys:a.bodyIds.map(i=>scoped(scope,i))};});
 for(const l of o.links)if(!l.broken)check(assemblies.some(a=>a.bodyIds.includes(l.a)&&a.bodyIds.includes(l.b)),'OBSERVATION omitted active link');
 const ct=o.contacts;check(ct&&['available','not-requested'].includes(ct.status)&&bounded(ct.points,4096),'OBSERVATION contacts');check(ct.status==='available'?ct.model==='instantaneous-geometric-manifold-not-force-or-event':ct.points.length===0,'OBSERVATION contact provenance');
 for(const p of ct.points){jsonData(p);check(bs.has(p.a)&&bs.has(p.b)&&v3(p.pointM)&&v3(p.normalAtoB)&&finite(p.penetrationM)&&p.penetrationM>=0,'OBSERVATION contact point');}
 jsonData(o.balances);jsonData(o.unavailable);check(o.unavailable&&Object.entries(o.unavailable).every(([k,x])=>x?.status==='unavailable'||o.schemaVersion===5&&k==='articularLimits'&&x?.status==='available-for-native-joints-only'),'OBSERVATION unavailable');
 return {version:1,...(o.schemaVersion>=2?{observationSchemaVersion:o.schemaVersion}:{}),...(o.schemaVersion>=3?constraints(scope,o,bs):{}),scope,revision:o.revision,physicalTimeS:o.physicalTimeS,gravityMps2:copy(o.gravityMps2),bodies,slots,links,assemblies,contacts:copy(ct),actors:copy(o.actors),balances:copy(o.balances),unavailable:copy(o.unavailable),physicalAuthority:'HYDROS',geometrySource:'native-observation',terrainMesh:null};
}
function expectedChanges(a,b){const x=new Map(a.map(r=>[r.id,r])),y=new Map(b.map(r=>[r.id,r]));return [...new Set([...x.keys(),...y.keys()])].sort().filter(k=>!eq(x.get(k)??null,y.get(k)??null)).map(k=>({id:k,before:x.get(k)??null,after:y.get(k)??null}));}
// The host must authenticate the injected port and commit returned native state.
export function projectPhysicalTransition(scope,previous,result){
 const before=projectPhysicalWorld(scope,previous),after=projectPhysicalWorld(scope,result?.observation),r=result.receipt,d=result.delta;
 check(previous.schemaVersion===result.observation.schemaVersion,'OBSERVATION schema change');jsonData(r);check(r&&nat(r.revision)&&typeof result.retry==='boolean','OBSERVATION receipt');
 if(result.retry){check(d===null&&result.observationStatus==='retry-no-new-delta'&&r.revision<=before.revision&&after.revision===before.revision&&['bodies','slots','links','balances',...(previous.schemaVersion>=3?['grips','actors']:[]),...(previous.schemaVersion===5?['joints']:[])].every(k=>eq(previous[k],result.observation[k])),'OBSERVATION invalid retry');return {version:1,status:'retry',receipt:copy(r),projection:after,delta:null};}
 check(result.observationStatus==='committed'&&d&&r.revision===after.revision&&d.fromRevision===before.revision&&d.toRevision===after.revision&&after.revision===before.revision+1,'OBSERVATION revision mismatch');
 for(const k of ['bodies','slots','links',...(previous.schemaVersion>=3?['grips','actors']:[]),...(previous.schemaVersion===5?['joints']:[])])check(eq(d[k],expectedChanges(previous[k],result.observation[k])),'OBSERVATION delta mismatch '+k);
 check(eq(d.balancesBefore,previous.balances)&&eq(d.balancesAfter,result.observation.balances),'OBSERVATION balance mismatch');
 return {version:1,status:'committed',receipt:copy(r),projection:after,delta:copy(d)};
}
export function projectRegionalPhysiology(scope,o,transport=null){
 id(scope);check(o?.schemaVersion===1&&o.domain==='regional-physiology'&&[2,3].includes(o.sourceVersion)&&nat(o.totalMicroReserve),'OBSERVATION physiology version');
 const units={stock:'micro-reserve-point',phase:'cycle-index-0-to-255',amplitude:'funded-model-amplitude-0-to-128',deficit:'dimensionless',position:'source-anatomical-graph-coordinate-no-SI-claim'};check(eq(o.units,units),'OBSERVATION physiology units');
 const rs=records(o.regions,256);let sum=0;for(const r of o.regions){check(v3(r.referencePosition)&&nat(r.stockMicroReserve)&&finite(r.deficit)&&r.deficit>=0&&r.deficit<=1&&(r.attachmentId===null||typeof r.attachmentId==='string'),'OBSERVATION region');sum+=r.stockMicroReserve;check(o.sourceVersion===2?[r.phaseIndex,r.contractionAmplitude,r.paidMicroReserve].every(x=>x===null):nat(r.phaseIndex)&&r.phaseIndex<=255&&nat(r.contractionAmplitude)&&r.contractionAmplitude<=128&&nat(r.paidMicroReserve),'OBSERVATION rhythm');}check(sum===o.totalMicroReserve,'OBSERVATION total reserve');
 check(bounded(o.connections,4096),'OBSERVATION connections');const connected=new Set();for(const e of o.connections){jsonData(e);check(rs.has(e.fromRegionId)&&rs.has(e.toRegionId)&&e.fromRegionId!==e.toRegionId,'OBSERVATION connection');connected.add(JSON.stringify([e.fromRegionId,e.toRegionId]));connected.add(JSON.stringify([e.toRegionId,e.fromRegionId]));}
 if(transport!==null){
  check(transport.unit==='micro-reserve-point'&&transport.timeBasis==='one-native-transport-sweep'&&bounded(transport.edges,4096)&&bounded(transport.regions,256)&&transport.regions.length===rs.size,'OBSERVATION transport');
  const incoming=new Map(),outgoing=new Map();let moved=0;for(const e of transport.edges){jsonData(e);check(connected.has(JSON.stringify([e.fromRegionId,e.toRegionId]))&&nat(e.transferredMicroReserve),'OBSERVATION transfer');const n=e.transferredMicroReserve;incoming.set(e.toRegionId,(incoming.get(e.toRegionId)??0)+n);outgoing.set(e.fromRegionId,(outgoing.get(e.fromRegionId)??0)+n);moved+=n;}
  check(nat(moved)&&moved===transport.movedMicroReserve,'OBSERVATION moved reserve');const seen=new Set();for(const r of transport.regions){jsonData(r);check(rs.has(r.regionId)&&!seen.has(r.regionId)&&['beforeMicroReserve','inputMicroReserve','outputMicroReserve','afterMicroReserve'].every(k=>nat(r[k])),'OBSERVATION transport region');seen.add(r.regionId);const n=BigInt(r.beforeMicroReserve)+BigInt(r.inputMicroReserve)-BigInt(r.outputMicroReserve)+BigInt(incoming.get(r.regionId)??0)-BigInt(outgoing.get(r.regionId)??0);check(n===BigInt(r.afterMicroReserve)&&r.afterMicroReserve===rs.get(r.regionId).stockMicroReserve,'OBSERVATION regional conservation');}
 }
 jsonData(o.unavailable);check(o.unavailable&&Object.values(o.unavailable).every(x=>x?.status==='unavailable'),'OBSERVATION physiology unavailable');
 return {version:1,scope,species:o.species,units:copy(units),sourceVersion:o.sourceVersion,regions:o.regions.map(r=>({...copy(r),key:scoped(scope,r.id),geometryDeformation:null,tissueVolumeM3:null})),connections:copy(o.connections),totalMicroReserve:o.totalMicroReserve,stress:o.stress,desync:o.desync,lastTransport:copy(o.lastTransport),transport:copy(transport),unavailable:copy(o.unavailable)};
}
