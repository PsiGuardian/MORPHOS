import test from 'node:test';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
import {describeInstrumentContacts,observeInstrumentEnvelope,compareInstrumentedCut,verifyInstrumentedCut,exportInstrumentEvidence,RELEASE_VERSION} from '../src/index.js';
test('INS native: actual contact, funded grip and constitutive cut compared with ungripped control',{skip:!process.env.INS_HYDROS_ROOT&&!process.env.REQUIRE_INS},async()=>{
 assert.ok(process.env.INS_HYDROS_ROOT,'native provider path required');
 const provider=await import(pathToFileURL(resolve(process.env.INS_HYDROS_ROOT,'index.js')).href);
 const {HydrosMaterials,cinematicaPhysicalWorldPort:v,physicalObservationPortV5:o}=provider;
 const reg=new HydrosMaterials();for(const [id,density] of [['soil',2000],['water',1000],['rock',2000]])reg.registerSubstance({id,revision:1,properties:{density:{value:density,status:'estimated',source:'synthetic'}},provenance:{kind:'test',source:'synthetic'}});
const z=[0,0,0],q=[1,0,0,0],b=id=>({id,velocityMps:z,angularMomentum:z,orientation:q,shape:{kind:'box',halfM:[.05,.05,.05]},friction:.5,restitution:0});
const slot=(id,kind,positionM,grams,porosity=0)=>({id,kind,positionM,grams,porosity,areaM2:1,capacityM3:1});
const cfg=g=>({matter:{registry:reg.snapshot(),materials:['soil','water','rock'].map(id=>({ref:{id,revision:1},latentUJPerG:id==='water'?2000000000:null})),slots:[slot('soil','bed',[-1,0,0],[[10000,0,0],z,z],.5),slot('water','vessel',[-1,0,0],[z,[0,10000,0],z]),slot('mix','bulk',[0,0,0],[z,z,z],.3),slot('joint','bulk',[0,.1,0],[z,z,z],.3),slot('a','bulk',[-.5,.05,0],[z,z,[2000,0,0]]),slot('b','bulk',[.5,.05,0],[z,z,[2000,0,0]])],actors:[{id:'agent',positionM:[0,0,0],reachM:2,forceN:1000,gripN:2000,gripFriction:.5,torqueNm:100,workUJ:1e10}],heatUJ:1e13,gravityMps2:g,handlingUJPerG:10,excavationUJPerG:100,compactionPa:100},bodies:[b('a'),b('b')],supports:[{...b('floor'),positionM:[0,-.05,0],massKg:1,shape:{kind:'box',halfM:[2,.05,2]}}]});

 const make=(toolStrength=2000)=>{
  const c=cfg(0);c.supports=[];
  c.matter.registry.entries=c.matter.registry.entries.map(e=>['soil','rock'].includes(e.id)?{...e,properties:{...e.properties,young:{value:100000,lower:100000,upper:100000,status:'estimated',source:'synthetic'},ruptureStress:{value:e.id==='soil'?1000:toolStrength,lower:e.id==='soil'?1000:toolStrength,upper:e.id==='soil'?1000:toolStrength,status:'estimated',source:'synthetic'}}}:e);
  c.matter.slots.find(x=>x.id==='a').positionM=[0,.2,0];c.matter.slots.find(x=>x.id==='b').positionM=[0,.1,0];c.matter.actors[0].positionM=[0,.2,0];c.actorBindings=[{actorId:'agent',bodyId:'a'}];
  c.matter.slots.push({...structuredClone(c.matter.slots.find(x=>x.id==='b')),id:'blank',positionM:[0,0,0],grams:[[2000,0,0],z,z]});
  let s=v.create(c);s=v.step(s,{id:'materialize',kind:'materialize-solid-stock',expectedRevision:0,actor:'agent',slotId:'blank',shape:{kind:'box',halfM:[.05,.05,.05]}}).state;return s;
 };
 const s=make(),baseline=v.checkpoint(s),protocol={namespace:'ins',actorId:'agent',instrumentBodyId:'b',targetBodyId:'blank',newBodyId:'fragment',grip:{manipulatorBody:'a',contactIndices:[0,1,2,3],preloadN:100,maxForceN:100,maxTorqueNm:10,releaseDistanceM:.02},cut:{normalXYZ:[1,0,0],offsetM:0,partitionRatio:{numerator:1,denominator:2},cutAreaM2:.01,processZoneM:.001}};
 const contacts=describeInstrumentContacts('world',o.world(s,{includeContacts:true}),protocol);assert.ok(contacts.instrumentContacts.length>=3);assert.equal(contacts.grips.length,0);
 const r=compareInstrumentedCut(provider,'world',baseline,protocol);
 assert.equal(r.control.status,'native-refused');assert.match(r.control.refusal.reason,/active owned tool grip/);assert.equal(r.control.workSpentUJ,0);assert.deepEqual(r.control.checkpoint,baseline);
 assert.equal(r.instrumented.status,'native-partition-realized-in-sandbox');assert.equal(r.instrumented.journal.length,2);
 assert.deepEqual(r.instrumented.fragments.map(x=>x.massKg),[1,1]);assert.ok(r.instrumented.workSpentUJ>=40050&&r.instrumented.workSpentUJ<=40051);
 assert.ok(Math.abs(r.instrumented.envelope.tractionForceN-10)<1e-9);assert.ok(Math.abs(r.instrumented.envelope.toolForceLimitN-20)<1e-9);
 const held=v.step(s,r.instrumented.journal[0].command).state,env=observeInstrumentEnvelope(provider,'world',v.checkpoint(held),{actorId:'agent',toolBodyId:'b',bodyId:'blank',gripGroup:'ins-grip',cutAreaM2:.01,processZoneM:.001});
 assert.deepEqual(env.envelope,r.instrumented.envelope);assert.equal(env.actualTransmittedForceN,null);
 assert.deepEqual(v.audit(v.restore(r.instrumented.checkpoint)).constituentG,v.audit(s).constituentG);
 assert.deepEqual(verifyInstrumentedCut(provider,'world',baseline,protocol,r),r);
 const bad=structuredClone(r);bad.instrumented.workSpentUJ++;assert.throws(()=>verifyInstrumentedCut(provider,'world',baseline,protocol,bad),/evidence mismatch/);
 const weak=make(500),wb=v.checkpoint(weak),w=compareInstrumentedCut(provider,'world',wb,protocol);
 assert.equal(w.instrumented.status,'native-refused');assert.equal(w.instrumented.envelope.admissible,false);assert.equal(w.instrumented.journal.length,1);assert.equal(w.instrumented.workSpentUJ,20000);
 assert.match(w.instrumented.refusal.reason,/constitutive tool or actuator envelope exceeded/);
 assert.deepEqual(v.checkpoint(weak),wb);assert.deepEqual(v.checkpoint(s),baseline);
 assert.equal(exportInstrumentEvidence(provider,'world',baseline,protocol,r).personalEvidence,false);
 assert.equal(r.comparison.efficiencyGain,null);assert.match(RELEASE_VERSION,/^1\.2\.0-alpha\.\d+$/);
});
