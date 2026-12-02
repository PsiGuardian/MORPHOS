import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {initialSpeciatio,advanceSpeciatio,restoreSpeciatio,describeExpressedMorphology,compareExpressedMorphologies,RELEASE_VERSION} from '../src/index.js';
test('SPC native: common physical census, actual partition, native birth/death history and replay',{skip:!process.env.SPC_HYDROS_ROOT&&!process.env.SPC_ZETA_ROOT&&!process.env.REQUIRE_SPC},async()=>{
 assert.ok(process.env.SPC_HYDROS_ROOT&&process.env.SPC_ZETA_ROOT,'native providers required');
 const {HydrosMaterials,cinematicaPhysicalWorldPort:pw,physicalObservationPortV5:obs}=await import(pathToFileURL(resolve(process.env.SPC_HYDROS_ROOT,'index.js')).href);
 const {ZetaGameBridge}=await import(pathToFileURL(resolve(process.env.SPC_ZETA_ROOT,'src/game-bridge.js')).href);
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

 
 
 
 const cfg=structuredClone(fixture().genesis);
 const move=v=>[v[0]+2,v[1],v[2]], suffix=x=>x+'2';
 cfg.matter.slots.push(...cfg.matter.slots.map(x=>({...structuredClone(x),id:suffix(x.id),positionM:move(x.positionM)})));
 cfg.matter.actors.push(...cfg.matter.actors.map(x=>({...structuredClone(x),id:suffix(x.id),positionM:move(x.positionM)})));
 cfg.bodies.push(...cfg.bodies.map(x=>({...structuredClone(x),id:suffix(x.id)})));
 cfg.actorBindings.push({actorId:'agent2',bodyId:'a2'});
 cfg.actorSegments.push({actorId:'agent2',bodyId:'b2'},{actorId:'agent2',bodyId:'c2'});
 let s=joints(pw.create(cfg));
 for(const [a,b] of [['a2','b2'],['b2','c2']])s=pw.step(s,cmd(s,'joint-'+a,'attach-joint',{actor:'agent2',a,b,jointId:'joint-'+a,jointKind:'ball',contactIndex:'centroid',maxGapM:.01,maxForceN:100,maxTorqueNm:10})).state;
 const zeta=new ZetaGameBridge({worldId:'world',config:{biology:'vita-v1',seed:27,width:3,height:3,initialPopulation:24,maxPopulation:80,maxTicks:2048}});
 const ids=zeta.representation().organisms.filter(r=>r.kind==='human').slice(0,2).map(r=>r.id);
 const associations=[{organismId:ids[0],actorId:'agent'},{organismId:ids[1],actorId:'agent2'}];
 const thresholds={maxExtentDistanceM:0,maxTopologyDistance:0},frames=[];
 let c=initialSpeciatio('world');
 function capture(barrier,bindings){const frame={barrier,view:zeta.representation(),lifecycle:zeta.biologicalEvents(),observation:obs.world(s,{includeContacts:false}),associations:bindings,thresholds};c=advanceSpeciatio(c,frame);frames.push(frame);}
 const baseline=pw.checkpoint(s),z0=zeta.checkpoint();
 capture(1,associations);assert.equal(c.frames[0].livingCount,24);assert.equal(c.frames[0].observedCount,2);assert.equal(c.frames[0].unobserved.length,22);assert.equal(c.frames[0].classification.groups.length,1);
 assert.deepEqual(pw.checkpoint(s),baseline);assert.deepEqual(zeta.checkpoint(),z0);
 const d=describeExpressedMorphology('world',frames[0].observation,'agent');
 assert.deepEqual(compareExpressedMorphologies(d,describeExpressedMorphology('world',frames[0].observation,'agent2')),{topologyDistance:0,extentDistanceM:0,volumeDistanceM3:0,massDifferenceKg:0});
 s=pw.step(s,split(s)).state;capture(2,associations);
 assert.equal(c.frames[1].classification.groups.length,2);assert.equal(c.frames[1].rows.find(r=>r.actorId==='agent').descriptor.bodyCount,4);
 assert.equal(c.frames[1].rows.find(r=>r.actorId==='agent').descriptor.massKg,93.75);
 assert.ok(c.frames[1].classification.distances[0].topologyDistance>0&&c.frames[1].classification.distances[0].extentDistanceM>0);
 const dup=structuredClone(frames[1]);dup.barrier=3;assert.throws(()=>advanceSpeciatio(c,dup),/monotone/);
 for(let i=0;i<300;i++)zeta.step(1);
 const living=new Set(zeta.representation().organisms.map(r=>r.id)),before=pw.checkpoint(s);
 capture(3,associations.filter(a=>living.has(a.organismId)));
 assert.ok(c.genealogy.some(r=>r.parents.length===2));assert.ok(c.genealogy.some(r=>r.deathTick!==null));assert.ok(c.birthObservations.length>0);
 assert.ok(c.birthObservations.every(r=>r.meaning==='native-birth-not-reproductive-compatibility-estimate'));
 assert.deepEqual(pw.checkpoint(s),before);
 assert.deepEqual(restoreSpeciatio(c,'world',frames),c);
 const bad=structuredClone(c);bad.genealogy[0].generation++;assert.throws(()=>restoreSpeciatio(bad,'world',frames),/checkpoint mismatch/);
 assert.match(RELEASE_VERSION,/^1\.2\.0-alpha\.\d+$/);
});
