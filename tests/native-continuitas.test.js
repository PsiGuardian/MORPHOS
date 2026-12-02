import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {initialContinuitas,advanceContinuitas,restoreContinuitas,projectCapacityResponse} from '../src/index.js';
const options={skip:!process.env.CNT_HYDROS_ROOT&&!process.env.REQUIRE_CNT};
async function provider(){assert.ok(process.env.CNT_HYDROS_ROOT,'native provider path required');return import(pathToFileURL(resolve(process.env.CNT_HYDROS_ROOT,'index.js')).href);}
const args=(observation,ids)=>({worldId:'world',organismId:'human:1',actorId:'agent',expectedRevision:observation.revision,graph:{version:1,regions:ids.map(id=>({id,attachment:id,...(id==='a'?{}:{parent:'a'})}))},bindings:ids.map(id=>({regionId:id,attachmentId:id,slotId:id,aspect:[1,1,1]})),observation});
test('CNT native: reverse an existing edge twice, preserve history and stocks',options,async()=>{
 const {HydrosMaterials,cinematicaPhysicalWorldPort:pw,physicalObservationPortV5:obs,vascularisPort:vas}=await provider();
 const z=[0,0,0],box=x=>({kind:'box',halfM:[x,.05,.05]});
function createVascularFixture(){
 const reg=new HydrosMaterials();for(const [id,density] of [['matrix',2000],['water',1000]])reg.registerSubstance({id,revision:1,properties:{density:{value:density,status:'estimated',source:'synthetic'}},provenance:{kind:'test',source:'synthetic'}});
 const rows=[['a',[0,.5,0],100],['b',[0,.5,.1],0]];
 const compartments=rows.map(([bodyId],i)=>({bodyId,role:i?'tissue':'reservoir',referenceG:0,referencePressurePa:0,stiffnessPaPerG:10,minG:25,maxG:200}));
 return pw.create({materialModel:'condensed-rigid-v1',vascularPolicy:[{id:'blood',actorId:'agent',constituent:1,compartments,edges:[{id:'ab',a:'a',b:'b',conductanceGPerPaS:.1,maxRateGps:100}]}],matter:{registry:reg.snapshot(),materials:['matrix','water'].map(id=>({ref:{id,revision:1},latentUJPerG:null})),slots:rows.map(([id,positionM,g])=>({id,kind:'bulk',positionM,grams:[[2000,0,0],[0,g,0]],porosity:0,areaM2:1,capacityM3:1})),actors:[{id:'agent',positionM:[0,.5,0],reachM:1,forceN:100,gripN:100,gripFriction:.5,torqueNm:10,workUJ:100000}],heatUJ:1e9,gravityMps2:0,handlingUJPerG:10,excavationUJPerG:100,compactionPa:100},bodies:rows.map(([id,,g])=>({id,shape:box(.05+g*.00005),velocityMps:z,angularMomentum:z,orientation:[1,0,0,0],friction:0,restitution:0})),supports:[],actorBindings:[{actorId:'agent',bodyId:'a'}],actorSegments:[{actorId:'agent',bodyId:'b'}]});
}
const cmd=(s,id,kind,p)=>({id,kind,expectedRevision:s.revision,...p});
function vascularCommands(s,i){
 const a=pw.step(s,cmd(s,'advance-'+i,'advance',{durationS:.125,substeps:1,iterations:32,skinM:.001})).state;
 const p=vas.plan(a,'blood'),q=p.selected,view=vas.observe(a,'blood');
 const stock=id=>view.compartments.find(c=>c.bodyId===id).liquidG;
 const c=cmd(a,'circulate-'+i,'circulate-material',{networkId:'blood',...(q?{sourceShape:box(.05+(stock(q.from)-q.grams)*.00005),targetShape:box(.05+(stock(q.to)+q.grams)*.00005)}:{})});
 return {a,p,c};
}

 let s=createVascularFixture(),initial=args(obs.world(s,{includeContacts:false}),['a','b']),input=initial,c=initialContinuitas(initial),results=[];
 for(let i=0;i<2;i++){
  const result=obs.stepWorld(s,cmd(s,'rewire-'+i,'reconfigure-vascular-network',{actor:'agent',networkId:'blood',edges:[{edgeId:'ab',a:i?'a':'b',b:i?'b':'a'}]}),{includeContacts:false});
  c=advanceContinuitas(c,input,result);s=result.state;input=args(result.observation,['a','b']);results.push(result);
 }
 assert.equal(c.rewirings.length,2);assert.equal(c.edges.length,3);assert.equal(c.edges.filter(e=>e.retiredRevision===null).length,1);assert.equal(new Set(c.edges.map(e=>e.incarnationId)).size,3);
 assert.deepEqual(c.regions,initialContinuitas(initial).regions);assert.deepEqual(c.renovation.regions,initialContinuitas(initial).renovation.regions);
 assert.deepEqual(restoreContinuitas(c,initial,results),c);assert.deepEqual(pw.audit(s).constituentG,[4000,100]);assert.deepEqual(pw.restore(pw.checkpoint(s)),s);
 const bad=structuredClone(results[0]);bad.receipt.result.topologyRevision++;assert.throws(()=>advanceContinuitas(initialContinuitas(initial),initial,bad),/topology revision/);
});
test('CNT native: funded repair restores modeled capacity without passive-strength claim',options,async()=>{
 const {HydrosMaterials,cinematicaPhysicalWorldPort:pw,physicalObservationPortV5:obs}=await provider();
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


 const s=setup({damage:500000}),input=args(obs.world(s,{includeContacts:false}),['a','b','c','d']),c=initialContinuitas(input);
 assert.equal(c.capacity.networks[0].regions.find(r=>r.bodyId==='a').motorPPM,500000);
 const r=obs.stepWorld(s,repair(s,'restore',10),{includeContacts:false}),next=advanceContinuitas(c,input,r);
 assert.equal(next.capacity.networks[0].regions.find(r=>r.bodyId==='a').motorPPM,1000000);
 assert.equal(next.capacity.passiveStrengthRestored,null);assert.deepEqual(next.regions,c.regions);
 assert.deepEqual(pw.audit(r.state).constituentG,[8000,200]);
});
