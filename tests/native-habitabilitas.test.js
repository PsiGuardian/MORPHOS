import test from 'node:test';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
import {describeHabitat,compareHabitatConfigurations,trialHabitatExchange,verifyHabitatExchange,exportHabitatEvidence,RELEASE_VERSION} from '../src/index.js';
test('HAB native: two body scales, open/closed geometry, native storage flow and latent heat',{skip:!process.env.HAB_HYDROS_ROOT&&!process.env.REQUIRE_HAB},async()=>{
 assert.ok(process.env.HAB_HYDROS_ROOT,'native provider path required');
 const provider=await import(pathToFileURL(resolve(process.env.HAB_HYDROS_ROOT,'index.js')).href);
 const {HydrosMaterials,cinematicaPhysicalWorldPort:v}=provider;
 const reg=new HydrosMaterials();for(const [id,density] of [['soil',2000],['water',1000],['rock',2000]])reg.registerSubstance({id,revision:1,properties:{density:{value:density,status:'estimated',source:'synthetic'}},provenance:{kind:'test',source:'synthetic'}});
const z=[0,0,0],q=[1,0,0,0],b=id=>({id,velocityMps:z,angularMomentum:z,orientation:q,shape:{kind:'box',halfM:[.05,.05,.05]},friction:.5,restitution:0});
const s=(id,kind,positionM,grams,porosity=0)=>({id,kind,positionM,grams,porosity,areaM2:1,capacityM3:1});
const cfg=g=>({matter:{registry:reg.snapshot(),materials:['soil','water','rock'].map(id=>({ref:{id,revision:1},latentUJPerG:id==='water'?2000000000:null})),slots:[s('soil','bed',[-1,0,0],[[10000,0,0],z,z],.5),s('water','vessel',[-1,0,0],[z,[0,10000,0],z]),s('mix','bulk',[0,0,0],[z,z,z],.3),s('joint','bulk',[0,.1,0],[z,z,z],.3),s('a','bulk',[-.5,.05,0],[z,z,[2000,0,0]]),s('b','bulk',[.5,.05,0],[z,z,[2000,0,0]])],actors:[{id:'agent',positionM:[0,0,0],reachM:2,forceN:1000,gripN:2000,gripFriction:.5,torqueNm:100,workUJ:1e10}],heatUJ:1e13,gravityMps2:g,handlingUJPerG:10,excavationUJPerG:100,compactionPa:100},bodies:[b('a'),b('b')],supports:[{...b('floor'),positionM:[0,-.05,0],massKg:1,shape:{kind:'box',halfM:[2,.05,2]}}]});


 const room=cfg(9.81);room.supports=[];room.matter.actors[0].positionM=room.matter.slots.find(x=>x.id==='a').positionM;room.actorBindings=[{actorId:'agent',bodyId:'a'}];
 room.matter.slots.push(s('large','bulk',[-3,0,0],[z,z,[31250,0,0]]));
 room.bodies.push({...b('large'),shape:{kind:'box',halfM:[.125,.125,.125]}});
 room.matter.actors.push({...structuredClone(room.matter.actors[0]),id:'large-agent',positionM:[-3,0,0]});room.actorBindings.push({actorId:'large-agent',bodyId:'large'});
 const walls=[];
 for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
  const id='wall-'+axis+'-'+(sign===1?'p':'n'),half=[0,1,2].map(j=>j===axis?.0625:j<axis?.125:.25),pos=[3,0,0];pos[axis]+=sign*.1875;
  const grams=half.reduce((n,x)=>n*2*x,1)*2000000;room.matter.slots.push(s(id,'bulk',pos,[z,z,[grams,0,0]]));room.bodies.push({...b(id),shape:{kind:'box',halfM:half}});walls.push(id);
 }
 room.matter.slots.find(x=>x.id==='water').positionM=[3,.0625,0];
 room.matter.slots.push({...s('storage','vessel',[3,0,0],[z,z,z]),capacityM3:.01},s('vapour','gas',[3,0,0],[z,z,z]));
 const closed=v.create(room),base=v.checkpoint(closed),opened=structuredClone(room);
 opened.matter.slots.find(x=>x.id==='wall-0-p').positionM=[4,0,0];
 const open=v.create(opened),openBase=v.checkpoint(open),route={id:'entry',fromCell:[13,8,8],toCell:[8,8,8]};
 const config={bodyIds:walls,grid:{originM:[2.5,-.5,-.5],cellSizeM:.0625,dimensions:[16,16,16]},actors:['agent','large-agent'].map(actorId=>({actorId,marginM:0,routes:[route]})),storageSlotIds:['water','storage','vapour']};
 const compared=compareHabitatConfigurations(provider,'world',[{id:'closed',baseline:base},{id:'open',baseline:openBase}],config),a=compared.rows[0].observation,b0=compared.rows[1].observation;
 assert.equal(a.confinement.discreteInteriorM3,.015625);assert.equal(b0.confinement.discreteInteriorM3,0);
 assert.equal(a.actors[0].routes[0].status,'no-route-in-conservative-grid');assert.equal(b0.actors[0].routes[0].status,'geometric-route-candidate');assert.equal(b0.actors[1].routes[0].status,'no-route-in-conservative-grid');
 assert.equal(a.storage.find(x=>x.slotId==='storage').nominalRemainingM3,.01);assert.equal(a.storage.find(x=>x.slotId==='vapour').nativeCapacityM3,null);
 assert.equal(a.thermal.roomTemperatureK,null);assert.equal(a.habitability,null);
 const operations=[{id:'hab-flow',kind:'flow',from:'water',to:'storage',constituent:1,conductanceM2ps:.0001,durationS:1},{id:'hab-phase',kind:'phase',from:'storage',to:'vapour',constituent:1,grams:1,evaporate:true}];
 const r=trialHabitatExchange(provider,'world',base,config,operations);
 assert.equal(r.status,'native-slot-exchange-in-sandbox');assert.ok(r.journal[0].grams>=1);assert.equal(r.journal[1].latentTransferUJ,2000000000);
 assert.equal(r.final.thermal.worldHeatUJ,r.initial.thermal.worldHeatUJ-2000000000);assert.equal(r.final.thermal.worldLatentUJ,r.initial.thermal.worldLatentUJ+2000000000);
 assert.equal(r.final.storage.find(x=>x.slotId==='vapour').massG,1);assert.equal(r.final.confinement.airtight,null);
 assert.deepEqual(v.audit(v.restore(r.checkpoint)).constituentG,v.audit(closed).constituentG);assert.deepEqual(verifyHabitatExchange(provider,'world',base,config,operations,r),r);
 const bad=structuredClone(r);bad.final.thermal.worldHeatUJ++;assert.throws(()=>verifyHabitatExchange(provider,'world',base,config,operations,bad),/evidence mismatch/);
 const fail=trialHabitatExchange(provider,'world',base,config,[{...operations[1],id:'no-liquid'}]);assert.equal(fail.status,'native-refused-partial-sandbox');assert.equal(fail.journal.length,0);assert.deepEqual(fail.checkpoint,base);
 assert.equal(exportHabitatEvidence(provider,'world',base,config,operations,r).personalEvidence,false);
 assert.deepEqual(v.checkpoint(closed),base);assert.deepEqual(v.checkpoint(open),openBase);assert.match(RELEASE_VERSION,/^1\.2\.0-alpha\.\d+$/);
});
