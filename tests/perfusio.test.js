import test from 'node:test';
import assert from 'node:assert/strict';
import {projectPerfusio,comparePerfusio,checkpointPerfusio,restorePerfusio,RELEASE_VERSION} from '../src/index.js';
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
test('PRF: native reserve is a subset, deficits and pump scope; checkpoint rederived',()=>{
 const a=perfused(),before=structuredClone(a),p=projectPerfusio(a);
 assert.deepEqual(a,before);assert.equal(p.actorRemainingUJ,1000);assert.equal(p.regionalRemainingUJ,500);assert.equal(p.actorUnallocatedUJ,500);
 assert.equal(p.networks[0].regionalResources[1].energy.deficitUJ,250);assert.equal(p.networks[0].regionalResources[0].pumpSource,true);assert.equal(p.networks[0].regionalResources[1].integrity,null);
 const cp=checkpointPerfusio(a);assert.deepEqual(restorePerfusio(cp,a),p);cp.projection.actorRemainingUJ++;assert.throws(()=>restorePerfusio(cp,a),/checkpoint differs/);
 const b=structuredClone(a);b.expectedRevision=1;b.observation.revision=1;assert.equal(comparePerfusio(p,projectPerfusio(b)).retained.length,2);
});
test('PRF: rejects forged work balance, duplicate region, fake deficits and allocation totals',()=>{
 for(const change of [p=>p.regions[0].remainingUJ++,p=>p.regions[1].bodyId='a',p=>p.regions[1].deficitUJ=0,p=>p.actorUnallocatedUJ++]){const a=perfused();change(a.observation.actors[0].metabolism.vascularNetworks[0].perfusion);assert.throws(()=>projectPerfusio(a),/PERFUSIO/);}
});
test('PRF: optional native repair ledger and legacy absence',()=>{
 const a=perfused(),n=a.observation.actors[0].metabolism.vascularNetworks[0];
 for(const x of n.perfusion.regions)x.repairSpentUJ=0;
 n.regeneration={version:1,networkId:'blood',actorId:'agent',physicalTimeS:0,model:'bounded declared integrity points; not tissue mechanics or age',regions:n.perfusion.regions.map(x=>({bodyId:x.bodyId,damage:100,damageApplied:0,repairApplied:0,repairMaterialG:0,repairSpentUJ:0,integrityPPM:999900,remainingWorkUJ:x.remainingUJ,repairConstituent:{id:'matrix',revision:1},repairPointsPerG:10,repairUJPerG:5,maxUsefulRepairG:10,fundedRepairG:x.remainingUJ?10:0,status:x.remainingUJ?'repairable-by-model':'unfunded-damage'}))};
 assert.equal(projectPerfusio(a).networks[0].regionalResources[0].integrity.integrityPPM,999900);
 n.regeneration.regions[0].fundedRepairG++;assert.throws(()=>projectPerfusio(a),/repair budget/);
 const b=fixture();b.observation.actors[0].workRemainingUJ=100;assert.equal(projectPerfusio(b).regionalRemainingUJ,null);
});
