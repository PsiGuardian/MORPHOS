import test from 'node:test';
import assert from 'node:assert/strict';
import {proposeAngiogenesis,compareAngiogenesis,RELEASE_VERSION} from '../src/index.js';
function fixture(){
 const ref={id:'water',revision:1},ids=['a','b'];
 const slots=ids.map((id,i)=>({id,kind:'bulk',positionM:[i,0,0],materialStocks:[{ref,solidG:0,liquidG:100-i*50,vapourG:0}],geometryModel:'reduced-column-volume',solidM3:0,liquidM3:(100-i*50)*1e-6,volumeM3:(100-i*50)*1e-6,capacityM3:1,porosity:0}));
 const bodies=slots.map(s=>({id:s.id,materialSlotId:s.id,massKg:s.materialStocks[0].liquidG/1000,massAuthority:'material-slot',fixed:false,positionM:s.positionM,orientationWXYZ:[1,0,0,0],shape:{kind:'box',halfM:[.01,.01,.01]},materialStocks:s.materialStocks}));
 const compartments=ids.map((bodyId,i)=>({bodyId,role:i?'tissue':'reservoir',referenceG:0,referencePressurePa:0,stiffnessPaPerG:10,minG:25,maxG:200,liquidG:100-i*50,pressurePa:1000-i*500,deficitG:0,capacityRemainingG:100+i*50}));
 const network={version:1,networkId:'blood',actorId:'agent',constituent:ref,physicalTimeS:0,compartments,edges:[{id:'ab',a:'a',b:'b',pressureDifferencePa:500,conductanceGPerPaS:.1,maxRateGps:100}],ledger:{transportedG:0},model:'declared linear gauge pressure; no solved fluid field'};
 return {worldId:'world',organismId:'human:1',actorId:'agent',expectedRevision:0,graph:{version:1,regions:ids.map(id=>({id,attachment:id}))},bindings:ids.map(id=>({regionId:id,attachmentId:id,slotId:id,aspect:[1,1,1]})),observation:{schemaVersion:5,domain:'physical-world',revision:0,physicalTimeS:0,gravityMps2:[0,0,0],bodies,slots,links:[],assemblies:[],grips:[],joints:[],actors:[{id:'agent',mechanicalBodyId:'a',segmentBodyIds:['b'],carriedBodyId:null,carriedBodyStatus:'not-inferred-from-point-grip',activeGripIds:[],metabolism:{vascularNetworks:[network]}}],contacts:{status:'not-requested',points:[]},balances:{},unavailable:{}}};
}
function funded(revision=0){
 const a=fixture();a.expectedRevision=revision;a.observation.revision=revision;
 a.graph.regions[1].parent='a';
 const slot={id:'tube',kind:'bulk',positionM:[0,0,1],materialStocks:[{ref:{id:'matrix',revision:1},solidG:50,liquidG:0,vapourG:0},{ref:{id:'water',revision:1},solidG:0,liquidG:25,vapourG:0}],geometryModel:'reduced-column-volume',solidM3:.000025,liquidM3:.000025,volumeM3:.00005,capacityM3:1,porosity:0};
 a.observation.slots.push(slot);a.observation.bodies.push({id:'tube',materialSlotId:'tube',massKg:.075,massAuthority:'material-slot',fixed:false,positionM:slot.positionM,orientationWXYZ:[1,0,0,0],shape:{kind:'box',halfM:[.05,.005,.025]},materialStocks:slot.materialStocks});
 a.observation.actors[0].segmentBodyIds.push('tube');a.conduitBindings=[{networkId:'blood',edgeId:'ab',slotId:'tube',lengthM:.1}];return a;
}
test('ANG: dedicated native stock yields exact annulus and nested regional totals',()=>{
 const a=funded(),before=structuredClone(a),p=proposeAngiogenesis(a),c=p.conduits[0],g=c.geometry;
 assert.deepEqual(a,before);assert.match(RELEASE_VERSION,/^1\.2\.0-alpha\.\d+$/);
 assert.ok(Math.abs(Math.PI*g.lengthM*g.innerRadiusM**2-c.lumenVolumeM3)<1e-12);
 assert.ok(Math.abs(Math.PI*g.lengthM*(g.outerRadiusM**2-g.innerRadiusM**2)-c.wallVolumeM3)<1e-12);
 assert.equal(p.hierarchy.length,1);assert.equal(p.hierarchy[0].children[0].regionId,'b');
 assert.ok(Math.abs(p.hierarchy[0].aggregateVolumeM3-.00015)<1e-12);
 assert.equal(c.placement,null);assert.deepEqual(p.unfundedEdges,[]);
});
test('ANG: unfunded edges remain without geometry; reject double counting and cycles',()=>{
 const a=funded();assert.equal(proposeAngiogenesis({...a,conduitBindings:[]}).unfundedEdges.length,1);
 assert.throws(()=>proposeAngiogenesis({...a,conduitBindings:[{...a.conduitBindings[0],slotId:'a'}]}),/duplicated stock/);
 assert.throws(()=>proposeAngiogenesis({...a,conduitBindings:[...a.conduitBindings,...a.conduitBindings]}),/duplicated stock/);
 a.graph.regions[0].parent='b';assert.throws(()=>proposeAngiogenesis(a),/cycle/);
});
test('ANG: identity retained across geometric evolution; no silent rebind',()=>{
 const a=proposeAngiogenesis(funded()),input=funded(1);input.conduitBindings[0].lengthM=.2;
 const b=proposeAngiogenesis(input);assert.equal(a.conduits[0].id,b.conduits[0].id);assert.equal(compareAngiogenesis(a,b).retained[0].lengthDeltaM,.1);
 const bad=structuredClone(b);bad.conduits[0].slotId='other';assert.throws(()=>compareAngiogenesis(a,bad),/reconfiguration/);
});
