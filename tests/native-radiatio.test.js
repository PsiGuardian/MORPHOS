import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {initialRadiatio,advanceRadiatio,restoreRadiatio,correlateRadiatio,RELEASE_VERSION} from '../src/index.js';
test('RAD native: human and animal census, material site, spatial components and actual morphology change',{skip:!process.env.RAD_HYDROS_ROOT&&!process.env.RAD_ZETA_ROOT&&!process.env.REQUIRE_RAD},async()=>{
 assert.ok(process.env.RAD_HYDROS_ROOT&&process.env.RAD_ZETA_ROOT,'native providers required');
 const {HydrosMaterials,cinematicaPhysicalWorldPort:pw,physicalObservationPortV5:obs}=await import(pathToFileURL(resolve(process.env.RAD_HYDROS_ROOT,'index.js')).href);
 const {ZetaGameBridge}=await import(pathToFileURL(resolve(process.env.RAD_ZETA_ROOT,'src/game-bridge.js')).href);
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
 const reg=HydrosMaterials.restore(cfg.matter.registry);
 reg.registerSubstance({id:'water',revision:1,properties:{density:{value:1000,status:'estimated',source:'synthetic'}},provenance:{kind:'test',source:'synthetic'}});
 cfg.matter.registry=reg.snapshot();cfg.matter.materials.push({ref:{id:'water',revision:1},latentUJPerG:null});
 cfg.matter.slots=cfg.matter.slots.map(x=>({...x,grams:[...x.grams,[0,0,0]]}));
 cfg.matter.slots.push({id:'pond',kind:'bulk',positionM:[0,.5,.5],grams:[[0,0,0],[0,1000,0]],porosity:0,areaM2:1,capacityM3:1});
 cfg.matter.gravityMps2=0;
 let s=joints(pw.create(cfg));
 for(const [a,b] of [['a2','b2'],['b2','c2']])s=pw.step(s,cmd(s,'joint-'+a,'attach-joint',{actor:'agent2',a,b,jointId:'joint-'+a,jointKind:'ball',contactIndex:'centroid',maxGapM:.01,maxForceN:100,maxTorqueNm:10})).state;
 
 const zeta=new ZetaGameBridge({worldId:'world',config:{biology:'vita-v1',fauna:'fauna-v1',seed:27,width:3,height:3,initialPopulation:24,maxPopulation:80,maxTicks:2048}});
 const first=zeta.representation(),human=first.organisms.find(r=>r.kind==='human'),animal=first.organisms.find(r=>r.kind==='animal');
 const associations=[{organismId:human.id,actorId:'agent'},{organismId:animal.id,actorId:'agent2'}];
 const configuration={cellSizeM:1,neighborhoodM:1,includeAnimals:true,sites:[{id:'water-site',slotId:'pond',materialRef:{id:'water',revision:1},phase:'liquid',kind:'water'}]};
 const thresholds={maxExtentDistanceM:0,maxTopologyDistance:0},frames=[];let c=initialRadiatio('world',configuration);
 function capture(barrier,bindings){const f={barrier,view:zeta.representation(),lifecycle:zeta.biologicalEvents(),observation:obs.world(s,{includeContacts:false}),associations:bindings,thresholds};c=advanceRadiatio(c,f);frames.push(f);}
 const before=pw.checkpoint(s),z0=zeta.checkpoint();
 capture(1,associations);const a=c.frames[0];assert.equal(c.census.frames[0].livingCount,45);
 assert.deepEqual(a.populationByKind,[{kind:'human',living:24,observed:1,unobserved:23},{kind:'animal',living:21,observed:1,unobserved:20}]);
 assert.equal(a.resources[0].grams,1000);assert.equal(a.neighborhood.components.length,2);
 assert.equal(a.rows.find(r=>r.actorId==='agent').resources[0].withinReachCandidate,true);
 assert.equal(a.rows.find(r=>r.actorId==='agent2').resources[0].withinReachCandidate,false);
 assert.ok(a.rows.every(r=>r.resources[0].accessibleG===null));
 assert.deepEqual(pw.checkpoint(s),before);assert.deepEqual(zeta.checkpoint(),z0);
 s=pw.step(s,split(s)).state;capture(2,associations);
 assert.equal(c.census.frames[1].classification.groups.length,2);
 assert.ok(c.trajectories.find(r=>r.organismId===human.id).morphologyDelta.extentDistanceM>0);
 assert.equal(c.trajectories.find(r=>r.organismId===human.id).elapsedPhysicalS,0);
 s=pw.step(s,cmd(s,'advance-rad','advance',{durationS:.008,substeps:4,iterations:48,skinM:.001,wrenches:[{actor:'agent',forceN:[1,0,0],torqueNm:z}]})).state;capture(3,associations);
 assert.ok(c.trajectories.some(r=>r.displacementM>0));assert.equal(correlateRadiatio(c,'water-site').sampleCount,4);
 for(let i=0;i<200;i++)zeta.step(1);
 const living=new Set(zeta.representation().organisms.map(r=>r.id)),end=pw.checkpoint(s);
 capture(4,associations.filter(r=>living.has(r.organismId)));
 assert.ok(c.census.genealogy.some(r=>r.organismId.includes(':animal:')&&r.parents.length===2));
 assert.deepEqual(pw.checkpoint(s),end);assert.deepEqual(restoreRadiatio(c,'world',configuration,frames),c);
 const bad=structuredClone(c);bad.frames[0].resources[0].grams++;assert.throws(()=>restoreRadiatio(bad,'world',configuration,frames),/checkpoint mismatch/);
 assert.throws(()=>initialRadiatio('world',{...configuration,sites:[...configuration.sites,{...configuration.sites[0],id:'duplicate'}]}),/unique resource stock/);
 assert.match(RELEASE_VERSION,/^1\.2\.0-alpha\.\d+$/);
});
