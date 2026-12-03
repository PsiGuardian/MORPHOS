import test from 'node:test';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
import {describeMobileConfiguration,trialMobileConfiguration,compareMobileConfigurations,verifyMobileConfiguration,exportMobileEvidence,RELEASE_VERSION} from '../src/index.js';
test('VEH native: mapped support and payload, passive hinge, fixed contact, funded motion and matched alternatives',{skip:!process.env.VEH_HYDROS_ROOT&&!process.env.REQUIRE_VEH},async()=>{
 assert.ok(process.env.VEH_HYDROS_ROOT,'native provider path required');
 const provider=await import(pathToFileURL(resolve(process.env.VEH_HYDROS_ROOT,'index.js')).href);
 const {HydrosMaterials,cinematicaPhysicalWorldPort:v}=provider;
 const reg=new HydrosMaterials();for(const [id,density] of [['soil',2000],['water',1000],['rock',2000]])reg.registerSubstance({id,revision:1,properties:{density:{value:density,status:'estimated',source:'synthetic'}},provenance:{kind:'test',source:'synthetic'}});
const z=[0,0,0],q=[1,0,0,0],b=id=>({id,velocityMps:z,angularMomentum:z,orientation:q,shape:{kind:'box',halfM:[.05,.05,.05]},friction:.5,restitution:0});
const s=(id,kind,positionM,grams,porosity=0)=>({id,kind,positionM,grams,porosity,areaM2:1,capacityM3:1});
const cfg=g=>({matter:{registry:reg.snapshot(),materials:['soil','water','rock'].map(id=>({ref:{id,revision:1},latentUJPerG:id==='water'?2000000000:null})),slots:[s('soil','bed',[-1,0,0],[[10000,0,0],z,z],.5),s('water','vessel',[-1,0,0],[z,[0,10000,0],z]),s('mix','bulk',[0,0,0],[z,z,z],.3),s('joint','bulk',[0,.1,0],[z,z,z],.3),s('a','bulk',[-.5,.05,0],[z,z,[2000,0,0]]),s('b','bulk',[.5,.05,0],[z,z,[2000,0,0]])],actors:[{id:'agent',positionM:[0,0,0],reachM:2,forceN:1000,gripN:2000,gripFriction:.5,torqueNm:100,workUJ:1e10}],heatUJ:1e13,gravityMps2:g,handlingUJPerG:10,excavationUJPerG:100,compactionPa:100},bodies:[b('a'),b('b')],supports:[{...b('floor'),positionM:[0,-.05,0],massKg:1,shape:{kind:'box',halfM:[2,.05,2]}}]});




 const c=cfg(0),a=c.matter.slots.find(x=>x.id==='a'),base=c.matter.slots.find(x=>x.id==='b');
 a.positionM=[0,.1,0];base.positionM=[0,0,0];c.supports[0].positionM=[0,-.1,0];
 c.matter.slots.push({...structuredClone(base),id:'payload',positionM:[.1,0,0]});c.bodies.push(b('payload'));
 c.matter.actors[0].positionM=a.positionM;c.actorBindings=[{actorId:'agent',bodyId:'a'}];
 const world=v.create(c),baseline=v.checkpoint(world),config={supportBodyIds:['b'],cargoBodyIds:['payload'],actorIds:['agent'],referenceBodyId:'b'};
 const desc=describeMobileConfiguration(provider,'world',baseline,config);
 assert.equal(desc.observation.massG,4000);assert.equal(desc.observation.cargoMassG,2000);assert.ok(desc.observation.contacts.some(x=>x.relation==='fixed-boundary'));
 const grip={kind:'grip',actorId:'agent',manipulatorBodyId:'a',bodyId:'b',group:'hold',grip:{contactIndices:[0,1,2,3],preloadN:100,maxForceN:100,maxTorqueNm:10,releaseDistanceM:.02}};
 const limits={maxGapM:.01,maxForceN:100,maxTorqueNm:10};
 const hinge={kind:'connect',actorId:'agent',group:'hold',jointId:'joint',a:'b',b:'payload',connectorBodyId:'b',jointKind:'hinge',contactIndex:'centroid',limits:{...limits,axisWorld:[0,1,0],min:-.2,max:.2,limitTolerance:.005,maxAxisErrorRad:.1}};
 const advance={kind:'advance',durationS:.005,substeps:4,iterations:48,skinM:.001,wrenches:[{actor:'agent',forceN:[10,0,0],torqueNm:[0,.01,0]}],requiredGroups:['hold'],requiredJoints:['joint']};
 const release={kind:'release',actorId:'agent',group:'hold'},goal={directionXYZ:[1,0,0],minCargoProgressM:1e-8,requireReleased:true},budgets=[{actorId:'agent',maxWorkUJ:1000000}];
 const plan={id:'hinge',budgets,goal,stages:[grip,hinge,advance,release]},ball={id:'ball',budgets,goal,stages:[grip,{...hinge,jointKind:'ball',limits},advance,release]},unconnected={id:'unconnected',budgets,goal,stages:[grip,{...advance,requiredJoints:[]},release]},poor={...structuredClone(plan),id:'poor',budgets:[{actorId:'agent',maxWorkUJ:0}]};
 const r=trialMobileConfiguration(provider,'world',baseline,config,plan);
 assert.equal(r.status,'goal-met-in-sandbox');assert.equal(r.journal.length,4);assert.equal(r.metrics.released,true);
 assert.equal(r.final.joints[0].kind,'hinge');assert.ok(r.metrics.internalJointSamples[0].values.every(x=>Number.isFinite(x.angleRad)));
 assert.ok(r.metrics.minCargoProgressM>0);assert.equal(r.metrics.cargoMassLossG,0);assert.ok(r.metrics.workUJ>=40000);assert.ok(r.metrics.fixedContactSampleCount>0);
 assert.deepEqual(v.audit(v.restore(r.checkpoint)).constituentG,v.audit(world).constituentG);
 const comp=compareMobileConfigurations(provider,'world',baseline,config,[plan,ball,unconnected,poor]);assert.deepEqual(comp.trials[0],r);assert.equal(comp.trials[1].final.joints[0].kind,'ball');assert.equal(comp.trials[2].final.joints.length,0);assert.equal(comp.trials[3].refusal.kind,'declared-budget-exceeded');assert.equal(comp.trials[3].metrics.workUJ,0);assert.equal(comp.selection,null);
 assert.deepEqual(verifyMobileConfiguration(provider,'world',baseline,config,plan,r),r);
 const bad=structuredClone(r);bad.metrics.cargoMassLossG++;assert.throws(()=>verifyMobileConfiguration(provider,'world',baseline,config,plan,bad),/evidence mismatch/);
 assert.equal(exportMobileEvidence(provider,'world',baseline,config,plan,r).personalEvidence,false);
 assert.deepEqual(v.checkpoint(world),baseline);assert.match(RELEASE_VERSION,/^1\.2\.0-alpha\.\d+$/);
});
