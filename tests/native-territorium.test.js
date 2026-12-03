import test from 'node:test';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
import {initialTerritorium,trialTerritorialChange,advanceTerritorium,compareTerritorialConfigurations,restoreTerritorium,exportTerritoriumEvidence,RELEASE_VERSION} from '../src/index.js';
test('TER native: multiple sites, route networks, resource flow, connected extension and fragmentation',{skip:!process.env.TER_HYDROS_ROOT&&!process.env.REQUIRE_TER},async()=>{
 assert.ok(process.env.TER_HYDROS_ROOT,'native provider path required');
 const provider=await import(pathToFileURL(resolve(process.env.TER_HYDROS_ROOT,'index.js')).href);
 const {HydrosMaterials,cinematicaPhysicalWorldPort:v}=provider;
 const reg=new HydrosMaterials();for(const [id,density] of [['soil',2000],['water',1000],['rock',2000]])reg.registerSubstance({id,revision:1,properties:{density:{value:density,status:'estimated',source:'synthetic'}},provenance:{kind:'test',source:'synthetic'}});
const z=[0,0,0],q=[1,0,0,0],b=id=>({id,velocityMps:z,angularMomentum:z,orientation:q,shape:{kind:'box',halfM:[.05,.05,.05]},friction:.5,restitution:0});
const s=(id,kind,positionM,grams,porosity=0)=>({id,kind,positionM,grams,porosity,areaM2:1,capacityM3:1});
const cfg=g=>({matter:{registry:reg.snapshot(),materials:['soil','water','rock'].map(id=>({ref:{id,revision:1},latentUJPerG:id==='water'?2000000000:null})),slots:[s('soil','bed',[-1,0,0],[[10000,0,0],z,z],.5),s('water','vessel',[-1,0,0],[z,[0,10000,0],z]),s('mix','bulk',[0,0,0],[z,z,z],.3),s('joint','bulk',[0,.1,0],[z,z,z],.3),s('a','bulk',[-.5,.05,0],[z,z,[2000,0,0]]),s('b','bulk',[.5,.05,0],[z,z,[2000,0,0]])],actors:[{id:'agent',positionM:[0,0,0],reachM:2,forceN:1000,gripN:2000,gripFriction:.5,torqueNm:100,workUJ:1e10}],heatUJ:1e13,gravityMps2:g,handlingUJPerG:10,excavationUJPerG:100,compactionPa:100},bodies:[b('a'),b('b')],supports:[{...b('floor'),positionM:[0,-.05,0],massKg:1,shape:{kind:'box',halfM:[2,.05,2]}}]});


 const c=cfg(0);c.supports=[];const a=c.matter.slots.find(x=>x.id==='a'),b0=c.matter.slots.find(x=>x.id==='b');
 a.positionM=[0,.1,0];b0.positionM=[0,0,0];c.matter.actors[0].positionM=a.positionM;c.actorBindings=[{actorId:'agent',bodyId:'a'}];
 for(const [id,pos] of [['c',[.1,0,0]],['d',[-.1,0,0]],['e',[-.375,.375,0]]]){c.matter.slots.push({...structuredClone(b0),id,positionM:pos});c.bodies.push(b(id));}
 c.matter.actors.push({...structuredClone(c.matter.actors[0]),id:'agent2',positionM:[-.375,.375,0]});c.actorBindings.push({actorId:'agent2',bodyId:'e'});
 c.matter.slots.find(x=>x.id==='water').positionM=[-.25,-.25,0];c.matter.slots.push(s('store','vessel',[.25,-.25,0],[z,z,z]));
 const world=v.create(c),baseline=v.checkpoint(world);
 const site=(id,lo,hi,anchor,body,stations=[])=>({id,minCell:[lo,0,0],maxCellExclusive:[hi,16,16],anchorCell:[anchor,3,8],bodyIds:[body],stations});
 const config={grid:{originM:[-.5,-.5,-.5],cellSizeM:.0625,dimensions:[16,16,16]},sites:[site('west',0,8,3,'d'),site('middle',8,9,8,'b',[{id:'post',actorId:'agent',instrumentBodyIds:['b']}]),site('east',9,16,12,'c')],actors:[{actorId:'agent',marginM:0},{actorId:'agent2',marginM:0}],resourceSlotIds:['water','store']};
 let h=initialTerritorium(provider,'world',baseline,config);const events=[];
 assert.equal(h.current.sites.length,3);assert.equal(h.current.mechanicalBodyComponents.length,3);assert.equal(h.current.actors.length,2);
 assert.ok(h.current.actors.every(a=>a.routes.length===3&&a.routes.every(r=>r.status==='geometric-route-candidate')));
 assert.equal(h.current.sites.find(s=>s.id==='west').resourceMassG,10000);
 assert.equal(h.current.sites.find(s=>s.id==='middle').stations[0].actorPresent,true);
 function join(id,target,revision){const group=id+'-grip',jointId=id+'-joint';return {id,commands:[
 {id:id+'-hold',kind:'funded-constrain',expectedRevision:revision,actor:'agent',body:'b',group,constraintKind:'grip',contactIndices:[0,1,2,3],preloadN:100,maxForceN:100,maxTorqueNm:10,releaseDistanceM:.02},
 {id:id+'-join',kind:'funded-attach-joint',expectedRevision:revision+1,actor:'agent',connectorBodyId:'b',gripGroup:group,a:'b',b:target,jointId,jointKind:'ball',contactIndex:'centroid',maxGapM:.01,maxForceN:100,maxTorqueNm:10,maxMotorEffort:0},
 {id:id+'-release',kind:'release-constraint',expectedRevision:revision+2,actor:'agent',group}]};}
 function accept(e){events.push(e);h=advanceTerritorium(provider,h,e);}
 const first=join('first','d',0);accept(first);assert.equal(h.current.mechanicalBodyComponents.length,2);assert.equal(h.current.crossConnections.length,1);
 const second=join('second','c',h.current.revision);accept(second);assert.equal(h.current.mechanicalBodyComponents.length,1);assert.equal(h.current.crossConnections.length,2);
 const transfer={id:'transfer',commands:[{id:'water-transfer',kind:'matter',expectedRevision:h.current.revision,operation:{kind:'transfer',actor:'agent',from:'water',to:'store',constituent:1,phase:'liquid',grams:1000}}]};
 accept(transfer);assert.equal(h.cumulativeTransfers.length,1);assert.equal(h.cumulativeTransfers[0].fromSite,'west');assert.equal(h.cumulativeTransfers[0].toSite,'east');
 assert.equal(h.current.sites.find(s=>s.id==='west').resourceMassG,9000);assert.equal(h.current.sites.find(s=>s.id==='east').resourceMassG,1000);
 const refused=structuredClone(transfer);refused.id='refused';refused.commands[0].id='too-much';refused.commands[0].expectedRevision=h.current.revision;refused.commands[0].operation.grams=10000;
 const checkpoint=h.checkpoint;accept(refused);assert.equal(h.history.at(-1).result.status,'native-refused');assert.deepEqual(h.checkpoint,checkpoint);
 const detach={id:'fragment',commands:[{id:'detach-west',kind:'detach-joint',expectedRevision:h.current.revision,actor:'agent',jointId:'first-joint'}]};
 accept(detach);assert.equal(h.current.mechanicalBodyComponents.length,2);assert.equal(h.current.crossConnections.length,1);assert.equal(h.history.at(-1).result.delta.removedConnections.length,1);
 const comparison=compareTerritorialConfigurations(provider,'world',[{id:'before',baseline},{id:'after',baseline:h.checkpoint}],config);
 assert.equal(comparison.contrasts[0].delta.addedConnections.length,1);assert.equal(comparison.selection,null);
 assert.deepEqual(v.audit(v.restore(h.checkpoint)).constituentG,v.audit(world).constituentG);
 assert.deepEqual(restoreTerritorium(provider,h,'world',baseline,config,events),h);
 const bad=structuredClone(h);bad.cumulativeTransfers[0].grams++;assert.throws(()=>restoreTerritorium(provider,bad,'world',baseline,config,events),/checkpoint mismatch/);
 assert.equal(exportTerritoriumEvidence(provider,h,'world',baseline,config,events).personalEvidence,false);
 assert.deepEqual(v.checkpoint(world),baseline);assert.match(RELEASE_VERSION,/^1\.2\.0-alpha\.\d+$/);
});
