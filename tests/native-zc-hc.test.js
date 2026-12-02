import test from 'node:test';import assert from 'node:assert/strict';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';import {BiologicalEventProjection,projectMechanicalAnatomy} from '../src/index.js';
const load=(root,file)=>import(pathToFileURL(resolve(root,file)).href);
test('native ZC lineage and adjacent observations with no native checkpoint mutation',async t=>{
 const root=process.env.ZC_ZETA_ROOT;if(!root){if(process.env.REQUIRE_ZC_HC==='1')throw Error('ZETA root required');t.skip();return;}
 const {ZetaGameBridge}=await load(root,'src/game-bridge.js'),z=new ZetaGameBridge({worldId:'w',config:{biology:'vita-v1',fauna:'fauna-v1',seed:27,width:3,height:3,initialPopulation:24,maxPopulation:80,maxTicks:2048}}),p=new BiologicalEventProjection({worldId:'w'});
 let view=z.representation();const start=z.checkpoint(),first=p.apply({view,lifecycle:z.biologicalEvents()});assert.ok(first.events.every(e=>e.type==='founder'));assert.deepEqual(z.checkpoint(),start);
 z.step(1);const before=z.checkpoint(),next=z.representation(),r=p.apply({view:next,lifecycle:z.biologicalEvents(view.tick),changes:z.biologicalChanges(view)});assert.ok(r.observedChanges.length);assert.deepEqual(z.checkpoint(),before);assert.deepEqual(BiologicalEventProjection.restore(p.checkpoint()).checkpoint(),p.checkpoint());
 const cursor=p.cursor;for(let i=0;i<300;i++)z.step(1);const end=p.apply({view:z.representation(),lifecycle:z.biologicalEvents(cursor)});assert.ok(end.events.some(e=>e.type==='death'));assert.equal(end.observedChanges,null);assert.deepEqual(BiologicalEventProjection.restore(p.checkpoint()).checkpoint(),p.checkpoint());
});
test('native HC mechanical anatomy, body scope and restored joint witnesses',async t=>{
 const root=process.env.HC_HYDROS_ROOT;if(!root){if(process.env.REQUIRE_ZC_HC==='1')throw Error('HYDROS root required');t.skip();return;}
 const h=await load(root,'index.js'),reg=new h.HydrosMaterials();reg.registerSubstance({id:'rock',revision:1,properties:{density:{value:2000,status:'estimated',source:'test'}},provenance:{kind:'test',source:'test'}});
 const z=[0,0,0],slot=(id,positionM)=>({id,kind:'bulk',positionM,grams:[[2000,0,0]],porosity:0,areaM2:1,capacityM3:1}),b=id=>({id,velocityMps:z,angularMomentum:z,orientation:[1,0,0,0],shape:{kind:'box',halfM:[.05,.05,.05]},friction:.5,restitution:0});
 const cfg={matter:{registry:reg.snapshot(),materials:[{ref:{id:'rock',revision:1},latentUJPerG:null}],slots:[slot('a',[0,.1,0]),slot('b',z)],actors:[{id:'agent',positionM:[0,.1,0],reachM:2,forceN:1000,gripN:2000,gripFriction:.5,torqueNm:100,workUJ:1e10}],heatUJ:1e13,gravityMps2:0,handlingUJPerG:10,excavationUJPerG:100,compactionPa:100},bodies:[b('a'),b('b')],supports:[],actorBindings:[{actorId:'agent',bodyId:'a'}],actorSegments:[{actorId:'agent',bodyId:'b'}]};
 const port=h.cinematicaPhysicalWorldPort,s=port.create(cfg),state=port.step(s,{id:'j5',kind:'attach-joint',expectedRevision:0,actor:'agent',a:'a',b:'b',jointId:'j',jointKind:'ball',contactIndex:0,maxGapM:.01,maxForceN:100,maxTorqueNm:10}).state;
 const input=w=>({worldId:'w',physicalRevision:w.revision,observation:h.physicalObservationPortV5.world(w),anatomy:h.observeMechanicalAnatomy(w,'agent')});
 const x=input(state),p=projectMechanicalAnatomy(x);assert.equal(p.bodies.length,2);assert.equal(p.joints.length,1);assert.equal(p.regions,null);assert.equal(p.renderRigTransform,null);assert.deepEqual(projectMechanicalAnatomy(input(port.restore(port.checkpoint(state)))),p);
 const bad=structuredClone(x);bad.anatomy.bodies[0].massKg+=1;assert.throws(()=>projectMechanicalAnatomy(bad),/body observation mismatch/);
});
