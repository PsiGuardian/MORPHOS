import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {initialRenovatio,advanceRenovatio,replayRenovatio,restoreRenovatio} from '../src/index.js';
test('REN native: repair and repeated solid redistribution preserve identity and gross flow',{skip:!process.env.REN_HYDROS_ROOT&&!process.env.REQUIRE_REN},async()=>{
 assert.ok(process.env.REN_HYDROS_ROOT,'native provider path required');
 const {HydrosMaterials,cinematicaPhysicalWorldPort:pw,physicalObservationPortV5:obs}=await import(pathToFileURL(resolve(process.env.REN_HYDROS_ROOT,'index.js')).href);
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
 let s=setup(),initial=args(obs.world(s,{includeContacts:false})),input=initial,c=initialRenovatio(initial),results=[];
 const step=command=>{const {state,...r}=obs.stepWorld(s,command,{includeContacts:false});c=advanceRenovatio(c,input,r);s=state;input=args(r.observation);results.push(r);};
 step(repair(s,'repair'));
 for(let i=0;i<32;i++){
  const from=i%2?'b':'a',to=i%2?'a':'b',grams=10,volume=id=>s.matter.slots.find(x=>x.id===id).grams[0][0]/2000000+s.matter.slots.find(x=>x.id===id).grams[1][1]/1000000,shapeFor=v=>({kind:'box',halfM:[.05,v/.02,.05]});
  step(cmd(s,'renew-'+i,'transfer-body-material',{actor:'agent',from,to,constituent:0,grams,phase:'solid',purpose:'distribution',sourceShape:shapeFor(volume(from)-grams/2000000),targetShape:shapeFor(volume(to)+grams/2000000)}));
 }
 assert.equal(c.transitions,33);assert.equal(c.verifiedTransfers,33);assert.deepEqual(c.regions.map(r=>r.id),initialRenovatio(initial).regions.map(r=>r.id));
 const a=c.regions.find(r=>r.bodyId==='a').stocks.find(x=>x.ref.id==='matrix'&&x.phase==='solidG');
 assert.equal(a.verifiedInG,170);assert.equal(a.verifiedOutG,160);assert.equal(a.grams,2010);
 assert.deepEqual(replayRenovatio(initial,results),c);assert.deepEqual(restoreRenovatio(c,initial,results),c);
 assert.throws(()=>advanceRenovatio(c,input,results[0]),/revision|committed/);
 const bad=structuredClone(c);bad.regions[0].stocks[0].verifiedInG++;assert.throws(()=>restoreRenovatio(bad,initial,results),/checkpoint mismatch/);
 assert.deepEqual(pw.audit(s).constituentG,[8000,200]);assert.deepEqual(pw.restore(pw.checkpoint(s)),s);
});
