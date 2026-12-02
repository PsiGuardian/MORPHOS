import test from 'node:test';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
import {compareInstrumentedCut,abstractInstrumentTechnique,evaluateTechniqueCampaign,verifyTechniqueCampaign,exportTechniqueEvidence,RELEASE_VERSION} from '../src/index.js';
test('TEC native: replayed instrument evidence, two-stage chain, substitution, partial objective and refusal',{skip:!process.env.TEC_HYDROS_ROOT&&!process.env.REQUIRE_TEC},async()=>{
 assert.ok(process.env.TEC_HYDROS_ROOT,'native provider path required');
 const provider=await import(pathToFileURL(resolve(process.env.TEC_HYDROS_ROOT,'index.js')).href);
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

 const source=make(),baseline=v.checkpoint(source),protocol={namespace:'source-ins',actorId:'agent',instrumentBodyId:'b',targetBodyId:'blank',newBodyId:'fragment',grip:{manipulatorBody:'a',contactIndices:[0,1,2,3],preloadN:100,maxForceN:100,maxTorqueNm:10,releaseDistanceM:.02},cut:{normalXYZ:[1,0,0],offsetM:0,partitionRatio:{numerator:1,denominator:2},cutAreaM2:.01,processZoneM:.001}};
 const evidence=compareInstrumentedCut(provider,'source',baseline,protocol),sources=[{worldId:'source',baseline,protocol,evidence}];
 assert.equal(abstractInstrumentTechnique(provider,'source',baseline,protocol,evidence).personalEvidence,false);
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
 const strong=makeChain(),weak=makeChain(500),contexts=[{id:'strong',baseline:v.checkpoint(strong)},{id:'weak',baseline:v.checkpoint(weak)}];
 const first={actorId:'agent',manipulatorBody:'a',instrumentBodyId:'b'},second={actorId:'agent2',manipulatorBody:'a2',instrumentBodyId:'b2'},spare={...second,instrumentBodyId:'spare'};
 const budgets=[{actorId:'agent',maxWorkUJ:100000},{actorId:'agent2',maxWorkUJ:100000}];
 const campaign={id:'technique',maxWorkUJ:200000,stages:[{sourceIndex:0,targetBodyId:'blank',newBodyId:'out1'},{sourceIndex:0,targetBodyId:'blank2',newBodyId:'out2'}],candidates:[{id:'direct',alternatives:[[first],[second]],budgets},{id:'fallback',alternatives:[[first],[spare,second]],budgets},{id:'incomplete',alternatives:[[first],[spare]],budgets}]};
 const input={worldId:'trial',sources,contexts,campaign},r=evaluateTechniqueCampaign(provider,input);
 const row=(ctx,id)=>r.rows.find(x=>x.contextId===ctx&&x.candidateId===id);
 assert.equal(row('strong','direct').status,'effective');assert.equal(row('strong','fallback').status,'effective');
 assert.equal(row('strong','direct').completedStages.length,2);assert.equal(row('strong','direct').transformedMassKg,4);
 assert.ok(row('strong','direct').workUJ>=80100&&row('strong','direct').workUJ<=80102);
 assert.equal(row('strong','fallback').workUJ,row('strong','direct').workUJ);
 assert.ok(row('strong','fallback').contactFallbacks.some(x=>x.next==='s1-a1-hand'));
 assert.equal(row('strong','incomplete').status,'objective-unmet');assert.equal(row('strong','incomplete').completedStages.length,1);
 assert.ok(r.rows.filter(x=>x.contextId==='weak').every(x=>x.status==='refused'&&x.workUJ===null));
 assert.deepEqual(r.report.pareto,[]);assert.equal(r.selection,null);
 assert.deepEqual(verifyTechniqueCampaign(provider,input,r),r);
 const bad=structuredClone(r);bad.rows[0].workUJ++;assert.throws(()=>verifyTechniqueCampaign(provider,input,bad),/campaign evidence mismatch/);
 const exported=exportTechniqueEvidence(provider,input,r);assert.equal(exported.personalEvidence,false);assert.equal(exported.recipientReevaluationRequired,true);
 assert.deepEqual(v.checkpoint(source),baseline);assert.deepEqual(v.checkpoint(strong),contexts[0].baseline);assert.deepEqual(v.checkpoint(weak),contexts[1].baseline);assert.match(RELEASE_VERSION,/^1\.2\.0-alpha\.\d+$/);
});
