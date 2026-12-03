import test from 'node:test';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
import {initialInfrastructura,advanceInfrastructura,trialDistribution,compareDistributionSchedules,restoreInfrastructura,exportInfrastructureEvidence,RELEASE_VERSION} from '../src/index.js';
test('INF native: directed service network, relay stocks, alternative routes, interruption and restoration',{skip:!process.env.INF_HYDROS_ROOT&&!process.env.REQUIRE_INF},async()=>{
 assert.ok(process.env.INF_HYDROS_ROOT,'native provider path required');
 const provider=await import(pathToFileURL(resolve(process.env.INF_HYDROS_ROOT,'index.js')).href);
 const {HydrosMaterials,cinematicaPhysicalWorldPort:v}=provider;
 const reg=new HydrosMaterials();for(const [id,density] of [['soil',2000],['water',1000],['rock',2000]])reg.registerSubstance({id,revision:1,properties:{density:{value:density,status:'estimated',source:'synthetic'}},provenance:{kind:'test',source:'synthetic'}});
const z=[0,0,0],q=[1,0,0,0],b=id=>({id,velocityMps:z,angularMomentum:z,orientation:q,shape:{kind:'box',halfM:[.05,.05,.05]},friction:.5,restitution:0});
const s=(id,kind,positionM,grams,porosity=0)=>({id,kind,positionM,grams,porosity,areaM2:1,capacityM3:1});
const cfg=g=>({matter:{registry:reg.snapshot(),materials:['soil','water','rock'].map(id=>({ref:{id,revision:1},latentUJPerG:id==='water'?2000000000:null})),slots:[s('soil','bed',[-1,0,0],[[10000,0,0],z,z],.5),s('water','vessel',[-1,0,0],[z,[0,10000,0],z]),s('mix','bulk',[0,0,0],[z,z,z],.3),s('joint','bulk',[0,.1,0],[z,z,z],.3),s('a','bulk',[-.5,.05,0],[z,z,[2000,0,0]]),s('b','bulk',[.5,.05,0],[z,z,[2000,0,0]])],actors:[{id:'agent',positionM:[0,0,0],reachM:2,forceN:1000,gripN:2000,gripFriction:.5,torqueNm:100,workUJ:1e10}],heatUJ:1e13,gravityMps2:g,handlingUJPerG:10,excavationUJPerG:100,compactionPa:100},bodies:[b('a'),b('b')],supports:[{...b('floor'),positionM:[0,-.05,0],massKg:1,shape:{kind:'box',halfM:[2,.05,2]}}]});



 const c=cfg(0);c.supports=[];const a=c.matter.slots.find(x=>x.id==='a'),b0=c.matter.slots.find(x=>x.id==='b');
 a.positionM=[0,.1,0];b0.positionM=[0,0,0];c.matter.actors[0].positionM=a.positionM;c.actorBindings=[{actorId:'agent',bodyId:'a'}];
 for(const [id,pos] of [['c',[.1,0,0]],['d',[-.1,0,0]]]){c.matter.slots.push({...structuredClone(b0),id,positionM:pos});c.bodies.push(b(id));}
 c.matter.slots.find(x=>x.id==='water').positionM=[-.25,-.25,0];c.matter.slots.push(s('relay','vessel',[.03125,-.25,0],[z,z,z]),s('store','vessel',[.25,-.25,0],[z,z,z]));
 const world=v.create(c),baseline=v.checkpoint(world);
 const site=(id,lo,hi,anchor,body)=>({id,minCell:[lo,0,0],maxCellExclusive:[hi,16,16],anchorCell:[anchor,3,8],bodyIds:[body],stations:[]});
 const config={grid:{originM:[-.5,-.5,-.5],cellSizeM:.0625,dimensions:[16,16,16]},sites:[site('west',0,8,3,'d'),site('middle',8,9,8,'b'),site('east',9,16,12,'c')],actors:[{actorId:'agent',marginM:0}],resourceSlotIds:['water','relay','store']};
 const materialRef={id:'water',revision:1},edge=(id,fromSlot,toSlot,requiredConnections)=>({id,fromSlot,toSlot,requiredConnections,materialRef,phase:'liquid'});
 const connection=(id,a,b)=>({id,a,b,kind:'ball'});
 const service={interfaces:[edge('west-middle','water','relay',[connection('west-joint','b','d')]),edge('middle-east','relay','store',[connection('east-joint','b','c')]),edge('direct','water','store',[])],demands:[{id:'east-stock',slotId:'store',materialRef,phase:'liquid',targetG:2000}]};
 let h=initialInfrastructura(provider,'world',baseline,config,service);const events=[];
 function accept(e){events.push(e);h=advanceInfrastructura(provider,h,e);}
 function join(id,target,jointId){const rev=h.current.revision,group=id+'-grip';return {id,kind:'structure',payload:{id,commands:[
 {id:id+'-hold',kind:'funded-constrain',expectedRevision:rev,actor:'agent',body:'b',group,constraintKind:'grip',contactIndices:[0,1,2,3],preloadN:100,maxForceN:100,maxTorqueNm:10,releaseDistanceM:.02},
 {id:id+'-join',kind:'funded-attach-joint',expectedRevision:rev+1,actor:'agent',connectorBodyId:'b',gripGroup:group,a:'b',b:target,jointId,jointKind:'ball',contactIndex:'centroid',maxGapM:.01,maxForceN:100,maxTorqueNm:10,maxMotorEffort:0},
 {id:id+'-release',kind:'release-constraint',expectedRevision:rev+2,actor:'agent',group}]}};}
 const schedule=(id,edges,grams)=>({id,transfers:edges.map(interfaceId=>({interfaceId,actorId:'agent',grams}))});
 assert.equal(h.current.totalDeficitG,2000);assert.equal(h.current.interfaces.filter(e=>e.status==='candidate-available').length,1);
 accept(join('west','d','west-joint'));accept(join('east','c','east-joint'));
 const relay=schedule('relay-plan',['west-middle','middle-east'],1000),direct=schedule('direct-plan',['direct'],1000);
 const compare=compareDistributionSchedules(provider,h,[relay,direct]),[r,d]=compare.trials;
 assert.equal(r.status,'native-prepared');assert.equal(d.status,'native-prepared');assert.equal(r.grossTransferredG,2000);assert.equal(d.grossTransferredG,1000);assert.equal(r.totalDeficitReductionG,1000);assert.equal(d.totalDeficitReductionG,1000);assert.equal(compare.selection,null);
 assert.ok(r.workUJ>0&&d.workUJ>0);
 const reverse=trialDistribution(provider,h,schedule('reverse',['middle-east','west-middle'],1000));assert.equal(reverse.status,'native-refused');assert.equal(reverse.workUJ,null);
 accept({id:'deliver-one',kind:'distribution',payload:relay});assert.equal(h.current.totalDeficitG,1000);assert.equal(h.current.observedFlows.length,2);
 assert.equal(h.territory.current.resources.find(x=>x.slotId==='relay').massG,0);
 accept({id:'interrupt',kind:'structure',payload:{id:'interrupt',commands:[{id:'detach-west',kind:'detach-joint',expectedRevision:h.current.revision,actor:'agent',jointId:'west-joint'}]}});
 assert.deepEqual(h.history.at(-1).delta.interrupted,['west-middle']);
 const blocked=schedule('blocked',['west-middle','middle-east'],1000),oldCheckpoint=h.territory.checkpoint;
 accept({id:'blocked-delivery',kind:'distribution',payload:blocked});assert.equal(h.history.at(-1).result.status,'prerequisite-blocked');assert.deepEqual(h.territory.checkpoint,oldCheckpoint);
 // Native joint identity may not be reusable; restore service through the same required joint only if native permits.
 accept(join('reconnect','d','west-joint'));assert.deepEqual(h.history.at(-1).delta.restored,['west-middle']);
 accept({id:'deliver-two',kind:'distribution',payload:schedule('relay-again',['west-middle','middle-east'],1000)});
 assert.equal(h.current.totalDeficitG,0);assert.equal(h.current.observedFlows.length,4);assert.equal(h.territory.current.resources.find(x=>x.slotId==='store').massG,2000);
 assert.deepEqual(v.audit(v.restore(h.territory.checkpoint)).constituentG,v.audit(world).constituentG);
 assert.deepEqual(restoreInfrastructura(provider,h,'world',baseline,config,service,events),h);
 const bad=structuredClone(h);bad.current.demands[0].currentG++;assert.throws(()=>restoreInfrastructura(provider,bad,'world',baseline,config,service,events),/checkpoint mismatch/);
 assert.equal(exportInfrastructureEvidence(provider,h,'world',baseline,config,service,events).personalEvidence,false);
 assert.deepEqual(v.checkpoint(world),baseline);assert.match(RELEASE_VERSION,/^1\.2\.0-alpha\.\d+$/);
});
