import test from 'node:test';
import assert from 'node:assert/strict';
import {projectHomeostasis,summarizeHomeostasis,checkpointHomeostasis,restoreHomeostasis,RELEASE_VERSION} from '../src/index.js';
function fixture(){
 const ref={id:'water',revision:1},ids=['a','b'];
 const slots=ids.map((id,i)=>({id,kind:'bulk',positionM:[i,0,0],materialStocks:[{ref,solidG:0,liquidG:100-i*50,vapourG:0}],geometryModel:'reduced-column-volume',solidM3:0,liquidM3:(100-i*50)*1e-6,volumeM3:(100-i*50)*1e-6,capacityM3:1,porosity:0}));
 const bodies=slots.map(s=>({id:s.id,materialSlotId:s.id,massKg:s.materialStocks[0].liquidG/1000,massAuthority:'material-slot',fixed:false,positionM:s.positionM,orientationWXYZ:[1,0,0,0],shape:{kind:'box',halfM:[.01,.01,.01]},materialStocks:s.materialStocks}));
 const compartments=ids.map((bodyId,i)=>({bodyId,role:i?'tissue':'reservoir',referenceG:0,referencePressurePa:0,stiffnessPaPerG:10,minG:25,maxG:200,liquidG:100-i*50,pressurePa:1000-i*500,deficitG:0,capacityRemainingG:100+i*50}));
 const network={version:1,networkId:'blood',actorId:'agent',constituent:ref,physicalTimeS:0,compartments,edges:[{id:'ab',a:'a',b:'b',pressureDifferencePa:500,conductanceGPerPaS:.1,maxRateGps:100}],ledger:{transportedG:0},model:'declared linear gauge pressure; no solved fluid field'};
 return {worldId:'world',organismId:'human:1',actorId:'agent',expectedRevision:0,graph:{version:1,regions:ids.map(id=>({id,attachment:id}))},bindings:ids.map(id=>({regionId:id,attachmentId:id,slotId:id,aspect:[1,1,1]})),observation:{schemaVersion:5,domain:'physical-world',revision:0,physicalTimeS:0,gravityMps2:[0,0,0],bodies,slots,links:[],assemblies:[],grips:[],joints:[],actors:[{id:'agent',mechanicalBodyId:'a',segmentBodyIds:['b'],carriedBodyId:null,carriedBodyStatus:'not-inferred-from-point-grip',activeGripIds:[],metabolism:{vascularNetworks:[network]}}],contacts:{status:'not-requested',points:[]},balances:{},unavailable:{}}};
}
function perfused(){
 const a=fixture(),actor=a.observation.actors[0],n=actor.metabolism.vascularNetworks[0];
 actor.workRemainingUJ=1000;n.pump={edgeId:'ab',sampleS:.125,contractSamples:2,relaxSamples:2,headPa:1000};n.phase='contraction';n.ledger.samples=0;n.ledger.pumpWorkUJ=0;
 const regions=n.compartments.map((c,i)=>({bodyId:c.bodyId,remainingUJ:i?0:500,allocatedUJ:i?0:500,releasedUJ:0,receivedUJ:0,exportedUJ:0,pumpSpentUJ:0,vitalSpentUJ:0,vitalDueUJ:0,unmetVitalUJ:0,lastIncomingS:0,targetWorkUJ:250,vitalRateUJPerS:0,deficitUJ:i?250:0,sinceIncomingS:0,deliveryStatus:i?'reserve-deficit':'adequate'}));
 n.perfusion={version:1,networkId:'blood',actorId:'agent',physicalTimeS:0,regions,regionalRemainingUJ:500,actorRemainingUJ:1000,actorUnallocatedUJ:500,unit:'microjoule'};
 return a;
}
test('HOM: independent regional deficits, unknown integrity and replayed projection',()=>{
 const a=perfused(),before=structuredClone(a),p=projectHomeostasis(a);
 assert.deepEqual(a,before);assert.match(RELEASE_VERSION,/^1\.2\.0-alpha\.\d+$/);
 assert.equal(p.regions[1].energyDeficitUJ,250);assert.equal(p.regions[1].damage,null);
 assert.equal(p.cycles[0].phase,'contraction');assert.equal(p.chronologicalLifespanLimit,null);
 const w=summarizeHomeostasis(a);assert.equal(w.elapsedPhysicalS,0);assert.equal(w.regionalHistory[0].damageBalance,null);assert.equal(w.longevityConclusion,'not-inferred');
 const cp=checkpointHomeostasis(a);assert.deepEqual(restoreHomeostasis(cp,a),w);
 cp.window.observations++;assert.throws(()=>restoreHomeostasis(cp,a),/checkpoint mismatch/);
});
