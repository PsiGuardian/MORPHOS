import test from 'node:test';
import assert from 'node:assert/strict';
import {projectVascularia} from '../src/index.js';
function fixture(){
 const ref={id:'water',revision:1},ids=['a','b'];
 const slots=ids.map((id,i)=>({id,kind:'bulk',positionM:[i,0,0],materialStocks:[{ref,solidG:0,liquidG:100-i*50,vapourG:0}],geometryModel:'reduced-column-volume',solidM3:0,liquidM3:(100-i*50)*1e-6,volumeM3:(100-i*50)*1e-6,capacityM3:1,porosity:0}));
 const bodies=slots.map(s=>({id:s.id,materialSlotId:s.id,massKg:s.materialStocks[0].liquidG/1000,massAuthority:'material-slot',fixed:false,positionM:s.positionM,orientationWXYZ:[1,0,0,0],shape:{kind:'box',halfM:[.01,.01,.01]},materialStocks:s.materialStocks}));
 const compartments=ids.map((bodyId,i)=>({bodyId,role:i?'tissue':'reservoir',referenceG:0,referencePressurePa:0,stiffnessPaPerG:10,minG:25,maxG:200,liquidG:100-i*50,pressurePa:1000-i*500,deficitG:0,capacityRemainingG:100+i*50}));
 const network={version:1,networkId:'blood',actorId:'agent',constituent:ref,physicalTimeS:0,compartments,edges:[{id:'ab',a:'a',b:'b',pressureDifferencePa:500,conductanceGPerPaS:.1,maxRateGps:100}],ledger:{transportedG:0},model:'declared linear gauge pressure; no solved fluid field'};
 return {worldId:'world',organismId:'human:1',actorId:'agent',expectedRevision:0,graph:{version:1,regions:ids.map(id=>({id,attachment:id}))},bindings:ids.map(id=>({regionId:id,attachmentId:id,slotId:id,aspect:[1,1,1]})),observation:{schemaVersion:5,domain:'physical-world',revision:0,physicalTimeS:0,gravityMps2:[0,0,0],bodies,slots,links:[],assemblies:[],grips:[],joints:[],actors:[{id:'agent',mechanicalBodyId:'a',segmentBodyIds:['b'],carriedBodyId:null,carriedBodyStatus:'not-inferred-from-point-grip',activeGripIds:[],metabolism:{vascularNetworks:[network]}}],contacts:{status:'not-requested',points:[]},balances:{},unavailable:{}}};
}
test('native network projection preserves observed pressure and individual namespace',()=>{
 const a=fixture(),before=structuredClone(a),p=projectVascularia(a);
 assert.deepEqual(a,before);assert.equal(p.networks[0].nodes[0].pressurePa,1000);
 assert.equal(p.networks[0].connections[0].flowM3ps,null);assert.equal(p.networks[0].connections[0].geometry,null);
 assert.notEqual(p.roots[0].id,projectVascularia({...a,organismId:'human:2'}).roots[0].id);
});
test('rejects mismatched stock, pressure, edge or physical owner',()=>{
 for(const change of [n=>n.compartments[0].liquidG++,n=>n.compartments[0].pressurePa++,n=>n.edges[0].pressureDifferencePa++]){const a=fixture();change(a.observation.actors[0].metabolism.vascularNetworks[0]);assert.throws(()=>projectVascularia(a),/witness/);}
 const a=fixture();a.observation.actors[0].segmentBodyIds=[];assert.throws(()=>projectVascularia(a),/ownership/);
});
