import test from 'node:test';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
import {describeLogisticConfiguration,trialLogisticTransport,compareLogisticPlans,verifyLogisticTransport,replayLogisticChain,restoreLogisticChain,exportLogisticEvidence,RELEASE_VERSION} from '../src/index.js';
test('LOG native: funded cooperative solid cargo motion, release, matched alternatives and budget refusal',{skip:!process.env.LOG_HYDROS_ROOT&&!process.env.REQUIRE_LOG},async()=>{
 assert.ok(process.env.LOG_HYDROS_ROOT,'native provider path required');
 const provider=await import(pathToFileURL(resolve(process.env.LOG_HYDROS_ROOT,'index.js')).href);
 const {HydrosMaterials,cinematicaPhysicalWorldPort:v}=provider;
 const reg=new HydrosMaterials();for(const [id,density] of [['soil',2000],['water',1000],['rock',2000]])reg.registerSubstance({id,revision:1,properties:{density:{value:density,status:'estimated',source:'synthetic'}},provenance:{kind:'test',source:'synthetic'}});
const z=[0,0,0],q=[1,0,0,0],b=id=>({id,velocityMps:z,angularMomentum:z,orientation:q,shape:{kind:'box',halfM:[.05,.05,.05]},friction:.5,restitution:0});
const s=(id,kind,positionM,grams,porosity=0)=>({id,kind,positionM,grams,porosity,areaM2:1,capacityM3:1});
const cfg=g=>({matter:{registry:reg.snapshot(),materials:['soil','water','rock'].map(id=>({ref:{id,revision:1},latentUJPerG:id==='water'?2000000000:null})),slots:[s('soil','bed',[-1,0,0],[[10000,0,0],z,z],.5),s('water','vessel',[-1,0,0],[z,[0,10000,0],z]),s('mix','bulk',[0,0,0],[z,z,z],.3),s('joint','bulk',[0,.1,0],[z,z,z],.3),s('a','bulk',[-.5,.05,0],[z,z,[2000,0,0]]),s('b','bulk',[.5,.05,0],[z,z,[2000,0,0]])],actors:[{id:'agent',positionM:[0,0,0],reachM:2,forceN:1000,gripN:2000,gripFriction:.5,torqueNm:100,workUJ:1e10}],heatUJ:1e13,gravityMps2:g,handlingUJPerG:10,excavationUJPerG:100,compactionPa:100},bodies:[b('a'),b('b')],supports:[{...b('floor'),positionM:[0,-.05,0],massKg:1,shape:{kind:'box',halfM:[2,.05,2]}}]});



 const c=cfg(0);c.supports=[];const a=c.matter.slots.find(x=>x.id==='a'),load=c.matter.slots.find(x=>x.id==='b');a.positionM=[0,.1,0];load.positionM=[0,0,0];
 c.matter.slots.push({...structuredClone(a),id:'c',positionM:[0,-.1,0]});c.bodies.push(b('c'));
 c.matter.actors[0].positionM=a.positionM;c.matter.actors.push({...structuredClone(c.matter.actors[0]),id:'partner',positionM:[0,-.1,0]});
 c.actorBindings=[{actorId:'agent',bodyId:'a'},{actorId:'partner',bodyId:'c'}];
 const world=v.create(c),baseline=v.checkpoint(world),config={cargoId:'b',actorIds:['agent','partner']};
 const desc=describeLogisticConfiguration(provider,'world',baseline,config);assert.equal(desc.observation.cargo.massG,2000);assert.equal(desc.observation.grips.length,0);assert.equal(desc.containerCapacity,null);
 const grip={contactIndices:[0,1,2,3],preloadN:100,maxForceN:100,maxTorqueNm:10,releaseDistanceM:.02};
 const first={kind:'load',actorId:'agent',manipulatorBodyId:'a',group:'first',grip},second={kind:'load',actorId:'partner',manipulatorBodyId:'c',group:'second',grip};
 const wrench=actor=>({actor,forceN:[10,0,0],torqueNm:z});
 const move={kind:'move',durationS:.005,substeps:4,iterations:48,skinM:.001,wrenches:[wrench('agent'),wrench('partner')],requiredGroups:['first','second']};
 const release=t=>({kind:'unload',actorId:t.actorId,group:t.group});
 const goal={directionXYZ:[1,0,0],minProgressM:1e-8,requireReleased:true},budgets=[{actorId:'agent',maxWorkUJ:100000},{actorId:'partner',maxWorkUJ:100000}];
 const together={id:'together',budgets,goal,stages:[first,second,move,release(first),release(second)]};
 const single={id:'single',budgets,goal,stages:[first,{...move,wrenches:[wrench('agent')],requiredGroups:['first']},release(first)]};
 const poor={...structuredClone(together),id:'poor'};poor.budgets[1].maxWorkUJ=0;
 const r=trialLogisticTransport(provider,'world',baseline,config,together);
 assert.equal(r.status,'goal-met-in-sandbox');assert.ok(r.metrics.progressM>=1e-8);assert.ok(Math.abs(r.metrics.elapsedPhysicalS-.005)<1e-10);
 assert.equal(r.metrics.massG,2000);assert.equal(r.metrics.cargoMassLossG,0);assert.equal(r.metrics.released,true);assert.equal(r.journal.length,5);
 assert.equal(r.samples[2].grips.length,8);assert.equal(r.final.grips.length,0);assert.ok(r.metrics.workByActor.every(x=>x.spentUJ>0));
 assert.deepEqual(v.audit(v.restore(r.checkpoint)).constituentG,v.audit(world).constituentG);
 const comparison=compareLogisticPlans(provider,'world',baseline,config,[together,single,poor]);
 assert.deepEqual(comparison.trials[0],r);assert.equal(comparison.trials[2].status,'refused-partial-sandbox');assert.equal(comparison.trials[2].refusal.kind,'declared-budget-exceeded');assert.equal(comparison.trials[2].journal.length,1);assert.equal(comparison.selection,null);
 assert.deepEqual(verifyLogisticTransport(provider,'world',baseline,config,together,r),r);
 const bad=structuredClone(r);bad.metrics.massG++;assert.throws(()=>verifyLogisticTransport(provider,'world',baseline,config,together,bad),/evidence mismatch/);
 const chain=replayLogisticChain(provider,'world',baseline,config,[together]);assert.equal(chain.completed,true);assert.deepEqual(restoreLogisticChain(provider,'world',baseline,config,[together],chain),chain);
 assert.equal(exportLogisticEvidence(provider,'world',baseline,config,together,r).personalEvidence,false);
 assert.deepEqual(v.checkpoint(world),baseline);assert.match(RELEASE_VERSION,/^1\.2\.0-alpha\.\d+$/);
});
