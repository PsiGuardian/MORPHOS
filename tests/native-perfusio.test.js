import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {projectPerfusio,comparePerfusio,checkpointPerfusio,restorePerfusio} from '../src/index.js';
test('PRF native HYDROS: allocation, pumped transfer, exact checkpoint, regional identities',{skip:!process.env.PRF_HYDROS_ROOT&&!process.env.REQUIRE_PRF},async()=>{
 assert.ok(process.env.PRF_HYDROS_ROOT,'native provider path required');
 const {HydrosMaterials,cinematicaPhysicalWorldPort:pw,physicalObservationPortV5:obs,vascularisPort:vas,perfusioPort:prf}=await import(pathToFileURL(resolve(process.env.PRF_HYDROS_ROOT,'index.js')).href);
 const z=[0,0,0],shape=g=>({kind:'box',halfM:[.05,.05+g*.00005,.05]});
function createPulsatioFixture({workUJ=1000000,headPa=1000}={}){
 const reg=new HydrosMaterials();for(const [id,density] of [['matrix',2000],['water',1000]])reg.registerSubstance({id,revision:1,properties:{density:{value:density,status:'estimated',source:'synthetic'}},provenance:{kind:'test',source:'synthetic'}});
 // Four boxes in a square: every ring edge has face contact;
 // growth along Y is tangential to every transport interface.
 const rows=[['a',[0,.5,0]],['b',[.1,.5,0]],['c',[.1,.5,.1]],['d',[0,.5,.1]]];
 return pw.create({materialModel:'condensed-rigid-v1',vascularPolicy:[{id:'ring',actorId:'agent',constituent:1,compartments:rows.map(([bodyId])=>({bodyId,role:'tissue',referenceG:0,referencePressurePa:0,stiffnessPaPerG:10,minG:25,maxG:200})),edges:[{id:'ab',a:'a',b:'b',conductanceGPerPaS:.1,maxRateGps:100},{id:'bc',a:'b',b:'c',conductanceGPerPaS:.1,maxRateGps:100},{id:'cd',a:'c',b:'d',conductanceGPerPaS:.1,maxRateGps:100},{id:'da',a:'d',b:'a',conductanceGPerPaS:.1,maxRateGps:100}],pump:{edgeId:'ab',headPa,sampleS:.125,contractSamples:2,relaxSamples:2}}],matter:{registry:reg.snapshot(),materials:['matrix','water'].map(id=>({ref:{id,revision:1},latentUJPerG:null})),slots:rows.map(([id,positionM])=>({id,kind:'bulk',positionM,grams:[[2000,0,0],[0,50,0]],porosity:0,areaM2:1,capacityM3:1})),actors:[{id:'agent',positionM:[0,.5,0],reachM:1,forceN:100,gripN:100,gripFriction:0,torqueNm:10,workUJ}],heatUJ:1e9,gravityMps2:0,handlingUJPerG:10,excavationUJPerG:100,compactionPa:100},bodies:rows.map(([id])=>({id,shape:shape(50),velocityMps:z,angularMomentum:z,orientation:[1,0,0,0],friction:0,restitution:0})),supports:[],actorBindings:[{actorId:'agent',bodyId:'a'}],actorSegments:rows.slice(1).map(([bodyId])=>({actorId:'agent',bodyId}))});
}
const cmd=(s,id,kind,p)=>({id,kind,expectedRevision:s.revision,...p});
function sample(s,i){
 const a=pw.step(s,cmd(s,'advance-'+i,'advance',{durationS:.125,substeps:1,iterations:32,skinM:.001})).state,p=vas.plan(a,'ring'),v=vas.observe(a,'ring'),q=p.selected,g=id=>v.compartments.find(c=>c.bodyId===id).liquidG;
 return {a,p,c:cmd(a,'pump-'+i,'circulate-material',{networkId:'ring',...(q?{sourceShape:shape(g(q.from)-q.grams),targetShape:shape(g(q.to)+q.grams)}:{})})};
}

function setup({local=100000,rate=0}={}){
 const cfg=structuredClone(createPulsatioFixture().genesis);
 cfg.perfusioPolicy=[{networkId:'ring',regions:['a','b','c','d'].map(bodyId=>({bodyId,initialWorkUJ:bodyId==='a'?local:0,targetWorkUJ:50000,vitalRateUJPerS:rate}))}];
 return pw.create(cfg);
}

 const s=setup(),{a,p,c}=sample(s,0),r=obs.stepWorld(a,c,{includeContacts:false});
 const args=observation=>({worldId:'world',organismId:'human:1',actorId:'agent',expectedRevision:observation.revision,graph:{version:1,regions:['a','b','c','d'].map(id=>({id,attachment:id,...(id==='a'?{}:{parent:'a'})}))},bindings:['a','b','c','d'].map(id=>({regionId:id,attachmentId:id,slotId:id,aspect:[1,1,1]})),observation});
 const b=projectPerfusio(args(obs.world(a,{includeContacts:false}))),input=args(r.observation),after=projectPerfusio(input);
 assert.equal(after.regionalRemainingUJ,100000-p.selected.pumpWorkUJ);
 assert.equal(after.networks[0].regionalResources.find(x=>x.bodyId==='b').energy.receivedUJ,p.selected.transportedWorkUJ);
 assert.equal(comparePerfusio(b,after).retained.length,4);assert.deepEqual(restorePerfusio(checkpointPerfusio(input),input),after);
 assert.deepEqual(pw.audit(r.state).constituentG,[8000,200]);assert.deepEqual(pw.restore(pw.checkpoint(r.state)),r.state);
});
