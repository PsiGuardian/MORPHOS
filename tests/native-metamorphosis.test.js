import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {proposeMetamorphosis,initialMetamorphosis,advanceMetamorphosis,restoreMetamorphosis} from '../src/index.js';
test('MTA native: repeated split/fusion, passive vascular lineage, and replay',{skip:!process.env.MTA_HYDROS_ROOT&&!process.env.REQUIRE_MTA},async()=>{
 assert.ok(process.env.MTA_HYDROS_ROOT,'native provider path required');
 const {HydrosMaterials,cinematicaPhysicalWorldPort:pw,physicalObservationPortV5:obs,vascularisPort:vas}=await import(pathToFileURL(resolve(process.env.MTA_HYDROS_ROOT,'index.js')).href);
 const z=[0,0,0],shape={kind:'box',halfM:[.125,.125,.125]};
function fixture({moving=false,reserved=false}={}){
 const reg=new HydrosMaterials();reg.registerSubstance({id:'matrix',revision:1,properties:{density:{value:2000,status:'estimated',source:'synthetic'}},provenance:{kind:'test',source:'synthetic'}});
 const rows=[['a',[0,.5,0]],['b',[.25,.5,0]],['c',[.5,.5,0]]];
 return pw.create({materialModel:'condensed-rigid-v1',...(reserved?{vascularPolicy:[{id:'ring',actorId:'agent',constituent:0,compartments:['b','c'].map(bodyId=>({bodyId,role:'tissue',referenceG:0,referencePressurePa:0,stiffnessPaPerG:10,minG:0,maxG:200})),edges:[{id:'bc',a:'b',b:'c',conductanceGPerPaS:.1,maxRateGps:100}]}]}:{}),matter:{registry:reg.snapshot(),materials:[{ref:{id:'matrix',revision:1},latentUJPerG:null}],slots:rows.map(([id,positionM])=>({id,kind:'bulk',positionM,grams:[[31250,0,0]],porosity:0,areaM2:1,capacityM3:1})),actors:[{id:'agent',positionM:[0,.5,0],reachM:1,forceN:100,gripN:100,gripFriction:0,torqueNm:10,workUJ:1000000}],heatUJ:1e9,gravityMps2:10,handlingUJPerG:10,excavationUJPerG:100,compactionPa:100},bodies:rows.map(([id])=>({id,shape,velocityMps:moving&&id==='b'?[.01,0,0]:z,angularMomentum:z,orientation:[1,0,0,0],friction:0,restitution:0})),supports:[],actorBindings:[{actorId:'agent',bodyId:'a'}],actorSegments:rows.slice(1).map(([bodyId])=>({actorId:'agent',bodyId}))});
}
const cmd=(s,id,kind,p)=>({id,kind,expectedRevision:s.revision,...p});
function joints(s){for(const [a,b] of [['a','b'],['b','c']])s=pw.step(s,cmd(s,'joint-'+a,'attach-joint',{actor:'agent',a,b,jointId:'joint-'+a,jointKind:'ball',contactIndex:'centroid',maxGapM:.01,maxForceN:100,maxTorqueNm:10})).state;return s;}
const split=(s,i=1,axis=0)=>cmd(s,'split-'+i,'split-anatomical-body',{actor:'agent',bodyId:'b',newBodyId:'child-'+i,seamJointId:'seam-'+i,axis});
const merge=(s,i=1)=>cmd(s,'merge-'+i,'merge-anatomical-bodies',{actor:'agent',bodyId:'b',otherBodyId:'child-'+i,seamJointId:'seam-'+i});

 function vascularFixture(){
 const cfg=structuredClone(fixture().genesis),reg=HydrosMaterials.restore(cfg.matter.registry);
 reg.registerSubstance({id:'water',revision:1,properties:{density:{value:1000,status:'estimated',source:'synthetic'}},provenance:{kind:'test',source:'synthetic'}});
 cfg.matter.registry=reg.snapshot();cfg.matter.materials.push({ref:{id:'water',revision:1},latentUJPerG:null});cfg.matter.gravityMps2=0;
 cfg.matter.slots=cfg.matter.slots.map(x=>({...x,grams:x.id==='b'?[[15626,0,0],[0,7812,0]]:x.id==='c'?[[19250,0,0],[0,6000,0]]:[[31250,0,0],[0,0,0]]}));
 cfg.vascularPolicy=[{id:'blood',actorId:'agent',constituent:1,compartments:['b','c'].map(bodyId=>({bodyId,role:'tissue',referenceG:0,referencePressurePa:0,stiffnessPaPerG:1,minG:0,maxG:20000})),edges:[{id:'bc',a:'b',b:'c',conductanceGPerPaS:.1,maxRateGps:100}]}];
 return joints(pw.create(cfg));
}
const vascularSplit=s=>({...split(s),vascularPartition:{networkId:'blood',seamEdgeId:'seam-flow',childEdgeIds:['bc'],conductanceGPerPaS:.1,maxRateGps:100}});

 const args=observation=>({worldId:'world',organismId:'human:1',actorId:'agent',expectedRevision:observation.revision,graph:{version:1,regions:['a','b','c'].map(id=>({id,attachment:id,...(id==='a'?{}:{parent:'a'})}))},bindings:['a','b','c'].map(id=>({regionId:id,attachmentId:id,slotId:id,aspect:[1,1,1]})),observation});
 let s=joints(fixture()),initial=args(obs.world(s,{includeContacts:false})),input=initial,c=initialMetamorphosis(initial),results=[];
 const step=command=>{const p=proposeMetamorphosis(input,command);assert.equal(p.status,'proposal-not-admitted');const r=obs.stepWorld(s,command,{includeContacts:false});c=advanceMetamorphosis(c,input,r);s=r.state;input={...input,...c.scope,observation:r.observation,expectedRevision:r.observation.revision};results.push(r);};
 for(let i=1;i<=16;i++){step(split(s,i,i%3));step(merge(s,i));}
 assert.equal(c.transformations.length,32);assert.equal(c.epochs.length,32);assert.equal(c.regions.filter(r=>r.retiredRevision===null).length,3);assert.equal(new Set(c.regions.map(r=>r.id)).size,c.regions.length);
 assert.deepEqual(restoreMetamorphosis(c,initial,results),c);assert.deepEqual(pw.audit(s).constituentG,[93750]);assert.deepEqual(pw.restore(pw.checkpoint(s)),s);
 const bad=structuredClone(c);bad.regions[0].bornRevision++;assert.throws(()=>restoreMetamorphosis(bad,initial,results),/checkpoint mismatch/);
 s=vascularFixture();initial=args(obs.world(s,{includeContacts:false}));input=initial;c=initialMetamorphosis(initial);results=[];
 step(vascularSplit(s));assert.equal(c.current.current.networks.length,1);assert.equal(vas.observe(s,'blood').compartments.length,3);
 step(merge(s));assert.equal(vas.observe(s,'blood').compartments.length,2);assert.deepEqual(restoreMetamorphosis(c,initial,results),c);
});
