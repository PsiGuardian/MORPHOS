import test from 'node:test';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
import {initialOfficina,trialOfficinaBatch,compareOfficinaBatches,advanceOfficina,restoreOfficina,exportOfficinaEvidence,RELEASE_VERSION} from '../src/index.js';
test('OFF native: two stations, repeated use of fragments, alternative and refused chain, exact replay',{skip:!process.env.OFF_HYDROS_ROOT&&!process.env.REQUIRE_OFF},async()=>{
 assert.ok(process.env.OFF_HYDROS_ROOT,'native provider path required');
 const provider=await import(pathToFileURL(resolve(process.env.OFF_HYDROS_ROOT,'index.js')).href);
 const {HydrosMaterials,cinematicaPhysicalWorldPort:v}=provider;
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


 const baseline=v.checkpoint(make());
  const makeChain=(toolStrength=2000)=>{
  const c=structuredClone(baseline.config);
  c.matter.registry.entries=c.matter.registry.entries.map(e=>e.id==='rock'?{...e,properties:{...e.properties,ruptureStress:{...e.properties.ruptureStress,value:toolStrength,lower:toolStrength,upper:toolStrength}}}:e);
  for(const id of ['a','b','blank']){const slot0=c.matter.slots.find(x=>x.id===id);c.matter.slots.push({...structuredClone(slot0),id:id+'2',positionM:[slot0.positionM[0]+1,slot0.positionM[1],slot0.positionM[2]]});}
  c.matter.slots.push({...structuredClone(c.matter.slots.find(x=>x.id==='b')),id:'spare',positionM:[0,.1,1]});
  c.bodies.push(b('a2'),b('b2'),b('spare'));
  c.matter.actors.push({...structuredClone(c.matter.actors[0]),id:'agent2',positionM:[1,.2,0]});
  c.actorBindings.push({actorId:'agent2',bodyId:'a2'});
  let s=v.create(c);
  for(const id of ['blank','blank2'])s=v.step(s,{id:'mat-'+id,kind:'materialize-solid-stock',expectedRevision:s.revision,actor:id==='blank'?'agent':'agent2',slotId:id,shape:{kind:'box',halfM:[.05,.05,.05]}}).state;
  return s;
 };

 const world=makeChain(),start=v.checkpoint(world);
 const config={maintenanceDamageThreshold:.8,stations:[{id:'one',actorId:'agent',manipulatorBodyId:'a',instrumentBodyIds:['b','spare'],stockSlotIds:['blank']},{id:'two',actorId:'agent2',manipulatorBodyId:'a2',instrumentBodyIds:['b2'],stockSlotIds:['blank2']}]};
 let h=initialOfficina(provider,'world',start,config);
 assert.equal(h.current.stations.length,2);assert.equal(h.current.products.length,0);assert.deepEqual(h.current.maintenance,[]);
 const grip={contactIndices:[0,1,2,3],preloadN:100,maxForceN:100,maxTorqueNm:10,releaseDistanceM:.02};
 const cut=axis=>({axis,partitionRatio:{numerator:1,denominator:2}});
 const budgets=[{actorId:'agent',maxWorkUJ:100000},{actorId:'agent2',maxWorkUJ:100000}];
 const stage=(stationId,instrumentBodyId,targetBodyId,newBodyId,axis)=>({stationId,instrumentBodyId,targetBodyId,newBodyId,grip,cut:cut(axis)});
 const a={id:'batch-one',budgets,stages:[stage('one','b','blank','part-a',0),stage('two','b2','blank2','part-b',0)]};
 const alternative={...structuredClone(a),id:'bad-contact'};alternative.stages[0].instrumentBodyId='spare';
 const comparison=compareOfficinaBatches(provider,h,[a,alternative]);assert.equal(comparison.trials[0].status,'native-prepared');assert.equal(comparison.trials[1].status,'native-refused');assert.equal(comparison.trials[1].workUJ,null);
 const events=[{candidates:[a,alternative],selectedId:a.id}];
 h=advanceOfficina(provider,h,events[0]);assert.equal(h.current.products.length,4);assert.ok(h.current.products.every(p=>p.currentMassG===1000));assert.equal(h.current.revision,start.journal.length+6);
 const b2={id:'batch-two',budgets,stages:[stage('one','b','part-a','quarter-a',2),stage('two','b2','part-b','quarter-b',2)]};
 const t=trialOfficinaBatch(provider,h,b2);assert.equal(t.status,'native-prepared');assert.ok(t.dependencies.every(d=>d.producedBy?.startsWith('off:batch-one:')));
 events.push({candidates:[b2],selectedId:b2.id});h=advanceOfficina(provider,h,events[1]);assert.equal(h.current.products.length,6);assert.equal(h.current.products.filter(p=>p.currentMassG===500).length,4);assert.equal(h.current.products.reduce((n,p)=>n+p.currentMassG,0),4000);
 assert.equal(h.workByActor.length,2);assert.deepEqual(h.current.inventory.balances.constituentG,v.audit(world).constituentG);
 assert.deepEqual(restoreOfficina(provider,h,'world',start,config,events),h);
 const bad=structuredClone(h);bad.current.products[0].currentMassG++;assert.throws(()=>restoreOfficina(provider,bad,'world',start,config,events),/checkpoint mismatch/);
 assert.equal(exportOfficinaEvidence(provider,h,'world',start,config,events).personalEvidence,false);
 assert.deepEqual(v.checkpoint(world),start);assert.match(RELEASE_VERSION,/^1\.2\.0-alpha\.\d+$/);
});
