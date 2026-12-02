import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {summarizeHomeostasis,checkpointHomeostasis,restoreHomeostasis} from '../src/index.js';
test('HOM native: deficit damage, funded repair, and 64 satisfied advances',{skip:!process.env.HOM_HYDROS_ROOT&&!process.env.REQUIRE_HOM},async()=>{
 assert.ok(process.env.HOM_HYDROS_ROOT,'native provider path required');
 const {HydrosMaterials,cinematicaPhysicalWorldPort:pw,physicalObservationPortV5:obs,regeneratioPort:reg,perfusioPort:prf}=await import(pathToFileURL(resolve(process.env.HOM_HYDROS_ROOT,'index.js')).href);
 const z=[0,0,0],shape=g=>({kind:'box',halfM:[.05,.05+g*.00005,.05]});
function createPulsatioFixture({workUJ=1000000,headPa=1000}={}){
 const reg=new HydrosMaterials();for(const [id,density] of [['matrix',2000],['water',1000]])reg.registerSubstance({id,revision:1,properties:{density:{value:density,status:'estimated',source:'synthetic'}},provenance:{kind:'test',source:'synthetic'}});
 // Four boxes in a square: every ring edge has face contact;
 // growth along Y is tangential to every transport interface.
 const rows=[['a',[0,.5,0]],['b',[.1,.5,0]],['c',[.1,.5,.1]],['d',[0,.5,.1]]];
 return pw.create({materialModel:'condensed-rigid-v1',vascularPolicy:[{id:'ring',actorId:'agent',constituent:1,compartments:rows.map(([bodyId])=>({bodyId,role:'tissue',referenceG:0,referencePressurePa:0,stiffnessPaPerG:10,minG:25,maxG:200})),edges:[{id:'ab',a:'a',b:'b',conductanceGPerPaS:.1,maxRateGps:100},{id:'bc',a:'b',b:'c',conductanceGPerPaS:.1,maxRateGps:100},{id:'cd',a:'c',b:'d',conductanceGPerPaS:.1,maxRateGps:100},{id:'da',a:'d',b:'a',conductanceGPerPaS:.1,maxRateGps:100}],pump:{edgeId:'ab',headPa,sampleS:.125,contractSamples:2,relaxSamples:2}}],matter:{registry:reg.snapshot(),materials:['matrix','water'].map(id=>({ref:{id,revision:1},latentUJPerG:null})),slots:rows.map(([id,positionM])=>({id,kind:'bulk',positionM,grams:[[2000,0,0],[0,50,0]],porosity:0,areaM2:1,capacityM3:1})),actors:[{id:'agent',positionM:[0,.5,0],reachM:1,forceN:100,gripN:100,gripFriction:0,torqueNm:10,workUJ}],heatUJ:1e9,gravityMps2:0,handlingUJPerG:10,excavationUJPerG:100,compactionPa:100},bodies:rows.map(([id])=>({id,shape:shape(50),velocityMps:z,angularMomentum:z,orientation:[1,0,0,0],friction:0,restitution:0})),supports:[],actorBindings:[{actorId:'agent',bodyId:'a'}],actorSegments:rows.slice(1).map(([bodyId])=>({actorId:'agent',bodyId}))});
}
const cmd=(s,id,kind,p)=>({id,kind,expectedRevision:s.revision,...p});

function setup({local=10000,damage=100,rate=0}={}){
 const cfg=structuredClone(createPulsatioFixture().genesis);
 cfg.perfusioPolicy=[{networkId:'ring',regions:['a','b','c','d'].map(bodyId=>({bodyId,initialWorkUJ:bodyId==='a'?local:0,targetWorkUJ:10000,vitalRateUJPerS:bodyId==='a'?rate:0}))}];
 cfg.regeneratioPolicy=[{networkId:'ring',regions:['a','b','c','d'].map(bodyId=>({bodyId,initialDamage:bodyId==='a'?damage:0,damagePerUnmetUJ:1,damagePerBrokenLink:1000,repairConstituent:0,repairPointsPerG:10,repairUJPerG:20}))}];
 return pw.create(cfg);
}
const tick=(s,i)=>pw.step(s,cmd(s,'tick-'+i,'advance',{durationS:.125,substeps:1,iterations:32,skinM:.001}));
function repair(s,id,g=10){
 const volume=body=>s.matter.slots.find(x=>x.id===body).grams[0][0]/2000000+s.matter.slots.find(x=>x.id===body).grams[1][1]/1000000;
 const shapeFor=v=>({kind:'box',halfM:[.05,v/.02,.05]});
 return cmd(s,id,'repair-tissue',{actor:'agent',networkId:'ring',from:'b',to:'a',constituent:0,grams:g,sourceShape:shapeFor(volume('b')-g/2000000),targetShape:shapeFor(volume('a')+g/2000000)});
}

 const args=observation=>({worldId:'world',organismId:'human:1',actorId:'agent',expectedRevision:observation.revision,graph:{version:1,regions:['a','b','c','d'].map(id=>({id,attachment:id,...(id==='a'?{}:{parent:'a'})}))},bindings:['a','b','c','d'].map(id=>({regionId:id,attachmentId:id,slotId:id,aspect:[1,1,1]})),observation});
 let s=setup({local:0,damage:0,rate:800}),initial=args(obs.world(s,{includeContacts:false})),results=[];
 function step(c){const {state,...r}=obs.stepWorld(s,c,{includeContacts:false});s=state;results.push(r);}
 step(cmd(s,'advance-damage','advance',{durationS:.125,substeps:1,iterations:32,skinM:.001}));
 step(cmd(s,'refill','allocate-regional-work',{actor:'agent',networkId:'ring',bodyId:'a',direction:'allocate',workUJ:10000}));
 step(repair(s,'recover'));
 const w=summarizeHomeostasis(initial,results),a=w.regionalHistory.find(x=>x.id===w.current.regions.find(x=>x.bodyId==='a').id);
 assert.equal(a.peakObservedDamage,100);assert.equal(a.currentDamage,0);assert.equal(a.damageBalance.repairApplied,100);assert.equal(w.observedOwnRepairs,1);
 assert.deepEqual(restoreHomeostasis(checkpointHomeostasis(initial,results),initial,results),w);
 assert.throws(()=>summarizeHomeostasis(initial,[results[1]]),/revision/);
 assert.deepEqual(pw.audit(s).constituentG,[8000,200]);
 s=setup({damage:0,rate:800,local:10000});initial=args(obs.world(s,{includeContacts:false}));results=[];
 for(let i=0;i<64;i++)step(cmd(s,'long-'+i,'advance',{durationS:.125,substeps:1,iterations:32,skinM:.001}));
 const long=summarizeHomeostasis(initial,results);
 assert.equal(long.elapsedPhysicalS,8);assert.ok(long.regionalHistory.every(r=>r.currentDamage===0&&r.peakObservedDamage===0));
 assert.equal(long.cycleHistory[0].samplesElapsed,0);assert.equal(long.longevityConclusion,'not-inferred');assert.equal(prf.observe(s,'ring').regions[0].remainingUJ,3600);
 assert.deepEqual(pw.restore(pw.checkpoint(s)),s);
});
