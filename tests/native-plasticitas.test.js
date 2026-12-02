import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {initialPlasticitas,advancePlasticitas,restorePlasticitas,projectPlasticitas} from '../src/index.js';
const options={skip:!process.env.PLA_HYDROS_ROOT&&!process.env.REQUIRE_PLA};
test('PLA native: pulse exposure and recovery, quiet rewire, anchor migration during repair',options,async()=>{
 assert.ok(process.env.PLA_HYDROS_ROOT,'native provider path required');
 const {HydrosMaterials,cinematicaPhysicalWorldPort:pw,physicalObservationPortV5:obs,vascularisPort:vas,perturbatioPort:psi}=await import(pathToFileURL(resolve(process.env.PLA_HYDROS_ROOT,'index.js')).href);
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
 cfg.regeneratioPolicy=[{networkId:'ring',regions:['a','b','c','d'].map(bodyId=>({bodyId,initialDamage:bodyId==='a'?damage:0,damagePerUnmetUJ:1,damagePerBrokenLink:1000,repairConstituent:0,repairPointsPerG:50000,repairUJPerG:20}))}];
 cfg.aeternitasPolicy=[{networkId:'ring',minimumMotorPPM:0,minimumVascularPPM:0,viableIntegrityPPM:800000}];
 return pw.create(cfg);
}
const tick=(s,i)=>pw.step(s,cmd(s,'tick-'+i,'advance',{durationS:.125,substeps:1,iterations:32,skinM:.001}));
function repair(s,id,g=10){
 const volume=body=>s.matter.slots.find(x=>x.id===body).grams[0][0]/2000000+s.matter.slots.find(x=>x.id===body).grams[1][1]/1000000;
 const shapeFor=v=>({kind:'box',halfM:[.05,v/.02,.05]});
 return cmd(s,id,'repair-tissue',{actor:'agent',networkId:'ring',from:'b',to:'a',constituent:0,grams:g,sourceShape:shapeFor(volume('b')-g/2000000),targetShape:shapeFor(volume('a')+g/2000000)});
}


function world(){const cfg=structuredClone(setup({damage:0,local:500000}).genesis);cfg.perturbatioPolicy={initialWorkUJ:100000,costUJPerMs:100,maxRadiusM:1,propagationMps:1,maxDurationMs:1000,maxPhaseDelaySamples:2};return pw.create(cfg);}
const pulse=s=>cmd(s,'psi','emit-psi-pulse',{originM:[0,.5,0],radiusM:.2,amplitudePPM:1000000,durationMs:500});

 const args=observation=>({worldId:'world',organismId:'human:1',actorId:'agent',expectedRevision:observation.revision,graph:{version:1,regions:['a','b','c','d'].map(id=>({id,attachment:id,...(id==='a'?{}:{parent:'a'})}))},bindings:['a','b','c','d'].map(id=>({regionId:id,attachmentId:id,slotId:id,aspect:[1,1,1]})),observation});
 let s=world(),initial=args(obs.world(s,{includeContacts:false})),input=initial,c=initialPlasticitas(initial),results=[];
 const step=command=>{const r=obs.stepWorld(s,command,{includeContacts:false});c=advancePlasticitas(c,input,r);s=r.state;input=args(r.observation);results.push(r);};
 step(pulse(s));
 assert.equal(c.current.networks[0].exposure[0].exposurePPM,1000000);
 assert.equal(c.current.networks[0].effectivePhaseIndex,2);assert.equal(c.current.networks[0].edges[0].effectiveConductanceGPerPaS,0);assert.equal(c.observedPulses[0].receipt.externalSpentUJ,50000);
 for(let i=0;i<6;i++)step(cmd(s,'advance-'+i,'advance',{durationS:.125,substeps:1,iterations:32,skinM:.001}));
 assert.ok(c.current.networks[0].exposure.every(r=>r.exposurePPM===0));assert.equal(c.current.networks[0].edges[0].effectiveConductanceGPerPaS,.1);assert.equal(c.peaks[0].peakExposurePPM,1000000);
 assert.deepEqual(restorePlasticitas(c,initial,results),c);assert.deepEqual(pw.audit(s).constituentG,[8000,200]);assert.deepEqual(pw.restore(pw.checkpoint(s)),s);
 const bad=structuredClone(input);bad.observation.actors[0].metabolism.vascularNetworks[0].perturbation.regions[0].exposurePPM=1000000;assert.throws(()=>projectPlasticitas(bad),/witness/);
 s=world();initial=args(obs.world(s,{includeContacts:false}));input=initial;c=initialPlasticitas(initial);results=[];
 step(cmd(s,'reverse','reconfigure-vascular-network',{actor:'agent',networkId:'ring',edges:vas.observe(s,'ring').edges.map(e=>({edgeId:e.id,a:e.b,b:e.a}))}));
 assert.equal(c.continuity.rewirings.length,1);assert.deepEqual(restorePlasticitas(c,initial,results),c);
 s=setup({damage:500000});s=pw.step(s,cmd(s,'hinge','attach-joint',{actor:'agent',a:'a',b:'b',jointId:'j',jointKind:'hinge',contactIndex:'centroid',axisWorld:[0,1,0],min:-.3,max:.3,limitTolerance:.001,maxAxisErrorRad:.1,maxGapM:.01,maxForceN:100,maxTorqueNm:10,maxMotorEffort:5})).state;
 initial=args(obs.world(s,{includeContacts:false}));input=initial;c=initialPlasticitas(initial);results=[];
 const j=s.mechanics.joints[0],shift=x=>x.map((v,i)=>v+(i===1?.005:0));
 step({...repair(s,'repair-anchor',10),jointAnchors:[{jointId:'j',anchorALocalM:shift(j.anchorALocalM),anchorBLocalM:shift(j.anchorBLocalM)}]});
 assert.equal(c.migrations.length,1);assert.ok(Math.abs(c.migrations[0].joints[0].worldDisplacementM[1]-.005)<1e-10);
 assert.deepEqual(c.continuity.regions,initialPlasticitas(initial).continuity.regions);assert.deepEqual(restorePlasticitas(c,initial,results),c);assert.deepEqual(pw.audit(s).constituentG,[8000,200]);
});
