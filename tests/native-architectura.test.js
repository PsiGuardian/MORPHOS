import test from 'node:test';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
import {initialArchitectura,trialArchitectureExtension,advanceArchitectura,restoreArchitectura,exportArchitectureEvidence,describeArchitectureSpace,RELEASE_VERSION} from '../src/index.js';
test('ARC native: progressive material connections, conserved stock, sampled cavity and open interface',{skip:!process.env.ARC_HYDROS_ROOT&&!process.env.REQUIRE_ARC},async()=>{
 assert.ok(process.env.ARC_HYDROS_ROOT,'native provider path required');
 const provider=await import(pathToFileURL(resolve(process.env.ARC_HYDROS_ROOT,'index.js')).href);
 const {HydrosMaterials,cinematicaPhysicalWorldPort:v,physicalObservationPortV5:o}=provider;
 const reg=new HydrosMaterials();for(const [id,density] of [['soil',2000],['water',1000],['rock',2000]])reg.registerSubstance({id,revision:1,properties:{density:{value:density,status:'estimated',source:'synthetic'}},provenance:{kind:'test',source:'synthetic'}});
const z=[0,0,0],q=[1,0,0,0],b=id=>({id,velocityMps:z,angularMomentum:z,orientation:q,shape:{kind:'box',halfM:[.05,.05,.05]},friction:.5,restitution:0});
const s=(id,kind,positionM,grams,porosity=0)=>({id,kind,positionM,grams,porosity,areaM2:1,capacityM3:1});
const cfg=g=>({matter:{registry:reg.snapshot(),materials:['soil','water','rock'].map(id=>({ref:{id,revision:1},latentUJPerG:id==='water'?2000000000:null})),slots:[s('soil','bed',[-1,0,0],[[10000,0,0],z,z],.5),s('water','vessel',[-1,0,0],[z,[0,10000,0],z]),s('mix','bulk',[0,0,0],[z,z,z],.3),s('joint','bulk',[0,.1,0],[z,z,z],.3),s('a','bulk',[-.5,.05,0],[z,z,[2000,0,0]]),s('b','bulk',[.5,.05,0],[z,z,[2000,0,0]])],actors:[{id:'agent',positionM:[0,0,0],reachM:2,forceN:1000,gripN:2000,gripFriction:.5,torqueNm:100,workUJ:1e10}],heatUJ:1e13,gravityMps2:g,handlingUJPerG:10,excavationUJPerG:100,compactionPa:100},bodies:[b('a'),b('b')],supports:[{...b('floor'),positionM:[0,-.05,0],massKg:1,shape:{kind:'box',halfM:[2,.05,2]}}]});

 const c=cfg(0);c.supports=[];const a=c.matter.slots.find(x=>x.id==='a'),b0=c.matter.slots.find(x=>x.id==='b');a.positionM=[0,.1,0];b0.positionM=[0,0,0];
 for(const [id,pos] of [['c',[.1,0,0]],['d',[-.1,0,0]]]){c.matter.slots.push({...structuredClone(b0),id,positionM:pos});c.bodies.push(b(id));}
 c.matter.actors[0].positionM=a.positionM;c.actorBindings=[{actorId:'agent',bodyId:'a'}];
 const world=v.create(c),baseline=v.checkpoint(world),config={bodyIds:['b'],grid:{originM:[-.2,-.2,-.2],cellSizeM:.05,dimensions:[8,8,8]}};
 let h=initialArchitectura(provider,'world',baseline,config);assert.equal(h.current.nativeStockMassG,2000);
 function event(id,target,revision){const group=id+'-grip',jointId=id+'-joint';return {addBodyIds:[target],plan:{version:1,id,expectedRevision:revision,maxDurationS:0,budgets:[{actorId:'agent',maxWorkUJ:100000}],stages:[
 {command:{id:id+'-hold',kind:'funded-constrain',actor:'agent',body:'b',group,constraintKind:'grip',contactIndices:[0,1,2,3],preloadN:100,maxForceN:100,maxTorqueNm:10,releaseDistanceM:.02},witnesses:[{kind:'grip-active',group}]},
 {command:{id:id+'-join',kind:'funded-attach-joint',actor:'agent',connectorBodyId:'b',gripGroup:group,a:'b',b:target,jointId,jointKind:'ball',contactIndex:'centroid',maxGapM:.01,maxForceN:100,maxTorqueNm:10,maxMotorEffort:0},witnesses:[{kind:'joint-present',jointId}]},
 {command:{id:id+'-release',kind:'release-constraint',actor:'agent',group},witnesses:[{kind:'grip-released',group}]}]}};}
 const events=[event('first','c',0)];h=advanceArchitectura(provider,h,events[0]);assert.equal(h.current.nativeStockMassG,4000);assert.equal(h.current.edges.length,1);
 const second=event('second','d',h.current.revision),bad=structuredClone(second);bad.plan.stages[1].command.gripGroup='absent';
 assert.equal(trialArchitectureExtension(provider,h,bad).status,'native-refused');
 events.push(second);h=advanceArchitectura(provider,h,second);assert.equal(h.current.nativeStockMassG,6000);assert.equal(h.current.edges.length,2);assert.equal(h.current.hierarchy.length,1);
 assert.equal(h.history.reduce((n,x)=>n+x.receipt.workUJ,0),80000);
 assert.deepEqual(v.audit(v.restore(h.checkpoint)).constituentG,v.audit(world).constituentG);
 assert.deepEqual(restoreArchitectura(provider,h,'world',baseline,config,events),h);
 const tampered=structuredClone(h);tampered.current.nativeStockMassG++;assert.throws(()=>restoreArchitectura(provider,tampered,'world',baseline,config,events),/checkpoint mismatch/);
 assert.equal(exportArchitectureEvidence(provider,h,'world',baseline,config,events).personalEvidence,false);
 assert.deepEqual(v.checkpoint(world),baseline);
 // Six stationary material walls, all dimensions binary-exact. No fabricated observation.
 const room=structuredClone(c),walls=[];
 for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
  const id='wall-'+axis+'-'+(sign===1?'p':'n'),half=[0,1,2].map(j=>j===axis?.0625:j<axis?.125:.25),pos=[3,0,0];pos[axis]+=sign*.1875;
  const grams=half.reduce((n,x)=>n*2*x,1)*2000000;
  room.matter.slots.push(s(id,'bulk',pos,[z,z,[grams,0,0]]));room.bodies.push({...b(id),shape:{kind:'box',halfM:half}});walls.push(id);
 }
 const chamber=v.create(room),observation=o.world(chamber,{includeContacts:false}),grid={originM:[2.625,-.375,-.375],cellSizeM:.125,dimensions:[6,6,6]};
 const enclosed=describeArchitectureSpace('room',observation,walls,grid);
 assert.equal(enclosed.counts['interior-candidate'],8);assert.equal(enclosed.volumesM3['interior-candidate'],.015625);
 const open=describeArchitectureSpace('room',observation,walls.filter(id=>id!=='wall-0-p'),grid);
 assert.equal(open.counts['interior-candidate'],0);assert.equal(open.navigability,null);
 assert.equal(Object.values(enclosed.counts).reduce((a,b)=>a+b,0),216);assert.match(RELEASE_VERSION,/^1\.2\.0-alpha\.\d+$/);
});
