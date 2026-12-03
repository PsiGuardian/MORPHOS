import test from 'node:test';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
import {describeMechanism,trialMechanism,compareMechanismPrograms,verifyMechanism,exportMechanismEvidence,RELEASE_VERSION} from '../src/index.js';
test('MAC native: funded passive connection, native motor, directional and balanced activation, output motion and replay',{skip:!process.env.MAC_HYDROS_ROOT&&!process.env.REQUIRE_MAC},async()=>{
 assert.ok(process.env.MAC_HYDROS_ROOT,'native provider path required');
 const provider=await import(pathToFileURL(resolve(process.env.MAC_HYDROS_ROOT,'index.js')).href);
 const {HydrosMaterials,cinematicaPhysicalWorldPort:v}=provider;
 const reg=new HydrosMaterials();for(const [id,density] of [['soil',2000],['water',1000],['rock',2000]])reg.registerSubstance({id,revision:1,properties:{density:{value:density,status:'estimated',source:'synthetic'}},provenance:{kind:'test',source:'synthetic'}});
const z=[0,0,0],q=[1,0,0,0],b=id=>({id,velocityMps:z,angularMomentum:z,orientation:q,shape:{kind:'box',halfM:[.05,.05,.05]},friction:.5,restitution:0});
const s=(id,kind,positionM,grams,porosity=0)=>({id,kind,positionM,grams,porosity,areaM2:1,capacityM3:1});
const cfg=g=>({matter:{registry:reg.snapshot(),materials:['soil','water','rock'].map(id=>({ref:{id,revision:1},latentUJPerG:id==='water'?2000000000:null})),slots:[s('soil','bed',[-1,0,0],[[10000,0,0],z,z],.5),s('water','vessel',[-1,0,0],[z,[0,10000,0],z]),s('mix','bulk',[0,0,0],[z,z,z],.3),s('joint','bulk',[0,.1,0],[z,z,z],.3),s('a','bulk',[-.5,.05,0],[z,z,[2000,0,0]]),s('b','bulk',[.5,.05,0],[z,z,[2000,0,0]])],actors:[{id:'agent',positionM:[0,0,0],reachM:2,forceN:1000,gripN:2000,gripFriction:.5,torqueNm:100,workUJ:1e10}],heatUJ:1e13,gravityMps2:g,handlingUJPerG:10,excavationUJPerG:100,compactionPa:100},bodies:[b('a'),b('b')],supports:[{...b('floor'),positionM:[0,-.05,0],massKg:1,shape:{kind:'box',halfM:[2,.05,2]}}]});





 const c=cfg(0);c.supports=[];const a=c.matter.slots.find(x=>x.id==='a'),base=c.matter.slots.find(x=>x.id==='b');
 a.positionM=[0,.1,0];base.positionM=[0,0,0];
 c.matter.slots.push({...structuredClone(base),id:'payload',positionM:[.1,0,0]});c.bodies.push(b('payload'));
 c.matter.actors[0].positionM=a.positionM;c.actorBindings=[{actorId:'agent',bodyId:'a'}];
 let world=v.create(c);const step=command=>{world=v.step(world,{expectedRevision:world.revision,...command}).state;};
 step({id:'hold',kind:'funded-constrain',actor:'agent',body:'b',group:'hold',constraintKind:'grip',contactIndices:[0,1,2,3],preloadN:100,maxForceN:100,maxTorqueNm:10,releaseDistanceM:.02});
 step({id:'connect',kind:'funded-attach-joint',actor:'agent',connectorBodyId:'b',gripGroup:'hold',a:'b',b:'payload',jointId:'passive',jointKind:'ball',contactIndex:'centroid',maxGapM:.01,maxForceN:100,maxTorqueNm:10,maxMotorEffort:0});
 step({id:'release',kind:'release-constraint',actor:'agent',group:'hold'});
 step({id:'motor',kind:'attach-joint',actor:'agent',a:'a',b:'b',jointId:'input',jointKind:'hinge',contactIndex:'centroid',axisWorld:[0,1,0],min:-.2,max:.2,limitTolerance:.005,maxAxisErrorRad:.1,maxGapM:.01,maxForceN:100,maxTorqueNm:10,maxMotorEffort:1});
 const baseline=v.checkpoint(world),config={bodyIds:['a','b','payload'],rootBodyId:'a',actorIds:['agent'],inputJointId:'input',outputs:[{id:'linear',kind:'relative-translation',bodyId:'payload',referenceBodyId:'a',directionXYZ:[0,0,1]},{id:'rotation',kind:'body-rotation',bodyId:'payload'}]};
 const desc=describeMechanism(provider,'world',baseline,config);
 assert.equal(desc.observation.graph.components.length,1);assert.equal(desc.observation.graph.paths.find(x=>x.bodyId==='payload').path.length,2);
 assert.equal(desc.observation.motorInterfaces[0].actorId,'agent');assert.equal(desc.observation.graph.globalMobilityDOF,null);
 const stage=(positive,negative)=>({durationS:.005,substeps:4,iterations:48,skinM:.001,contractions:[{actor:'agent',jointId:'input',positive,negative,activationCostW:2}]});
 const goal={minAbsInput:1e-8,outputId:'linear',minAbsOutput:1e-8},budgets=[{actorId:'agent',maxWorkUJ:1000000}];
 const active={id:'active',budgets,goal,stages:[stage(1,0),stage(1,0)]},balanced={id:'balanced',budgets,goal,stages:[stage(.5,.5),stage(.5,.5)]},idle={id:'idle',budgets,goal,stages:[{...stage(0,0),contractions:[]},{...stage(0,0),contractions:[]}]},poor={...structuredClone(active),id:'poor',budgets:[{actorId:'agent',maxWorkUJ:0}]};
 const r=trialMechanism(provider,'world',baseline,config,active);
 assert.equal(r.status,'goal-met-in-sandbox');assert.ok(Math.abs(r.metrics.input.delta)>1e-8);assert.ok(Math.abs(r.metrics.outputs[0].delta)>1e-8);assert.ok(Number.isFinite(r.metrics.outputs[0].observedRatio));assert.equal(r.metrics.outputs[0].ratioUnit,'m/rad');
 assert.equal(r.metrics.activationWorkUJ,20000);assert.ok(r.metrics.mechanicalWorkUJ>0);assert.equal(r.metrics.workUJ,r.metrics.activationWorkUJ+r.metrics.mechanicalWorkUJ);assert.equal(r.metrics.mechanicalEfficiency,null);
 assert.equal(r.final.graph.edges.length,2);assert.deepEqual(v.audit(v.restore(r.checkpoint)).constituentG,v.audit(world).constituentG);
 const comp=compareMechanismPrograms(provider,'world',baseline,config,[active,balanced,idle,poor]);assert.deepEqual(comp.trials[0],r);
 assert.equal(comp.trials[1].status,'goal-unmet');assert.equal(comp.trials[1].metrics.activationWorkUJ,20000);assert.equal(comp.trials[1].metrics.mechanicalWorkUJ,0);assert.equal(comp.trials[1].metrics.outputs[0].observedRatio,null);
 assert.equal(comp.trials[2].metrics.workUJ,0);assert.equal(comp.trials[2].status,'goal-unmet');assert.equal(comp.trials[3].refusal.kind,'declared-budget-exceeded');assert.equal(comp.trials[3].metrics.workUJ,0);
 assert.deepEqual(verifyMechanism(provider,'world',baseline,config,active,r),r);
 const bad=structuredClone(r);bad.metrics.mechanicalWorkUJ++;assert.throws(()=>verifyMechanism(provider,'world',baseline,config,active,bad),/evidence mismatch/);
 assert.equal(exportMechanismEvidence(provider,'world',baseline,config,active,r).personalEvidence,false);
 assert.deepEqual(v.checkpoint(world),baseline);assert.match(RELEASE_VERSION,/^1\.2\.0-alpha\.\d+$/);
});
