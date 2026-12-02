import test from 'node:test';import assert from 'node:assert/strict';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import {projectPhysicalWorld,projectPhysicalTransition,StructureScene} from '../src/index.js';
test('native observations v3 v4 v5: grip lifecycle, joints, differential updates and checkpoint',async t=>{
 const root=process.env.CONVERGENCE_HYDROS_ROOT;if(!root){if(process.env.REQUIRE_CONVERGENCE==='1')throw Error('native root required');t.skip('native root absent');return;}
 const h=await import(pathToFileURL(resolve(root,'index.js')).href),reg=new h.HydrosMaterials();reg.registerSubstance({id:'rock',revision:1,properties:{density:{value:2000,status:'estimated',source:'test'}},provenance:{kind:'test',source:'test'}});
 const z=[0,0,0],slot=(id,positionM)=>({id,kind:'bulk',positionM,grams:[[2000,0,0]],porosity:0,areaM2:1,capacityM3:1}),b=id=>({id,velocityMps:z,angularMomentum:z,orientation:[1,0,0,0],shape:{kind:'box',halfM:[.05,.05,.05]},friction:.5,restitution:0});
 const cfg={matter:{registry:reg.snapshot(),materials:[{ref:{id:'rock',revision:1},latentUJPerG:null}],slots:[slot('a',[0,.1,0]),slot('b',z)],actors:[{id:'agent',positionM:[0,.1,0],reachM:2,forceN:1000,gripN:2000,gripFriction:.5,torqueNm:100,workUJ:1e10}],heatUJ:1e13,gravityMps2:0,handlingUJPerG:10,excavationUJPerG:100,compactionPa:100},bodies:[b('a'),b('b')],supports:[],actorBindings:[{actorId:'agent',bodyId:'a'}]};
 for(const [v,port] of [[3,h.dynamicPhysicalWorldPort],[4,h.actuatedPhysicalWorldPort],[5,h.cinematicaPhysicalWorldPort]]){
  const o=h['physicalObservationPortV'+v];let s=port.create(cfg),prev=o.world(s);const scene=new StructureScene('w',prev);
  const step=cmd=>{const r=o.stepWorld(s,cmd),p=projectPhysicalTransition('w',prev,r);const frame=scene.acceptCommitted({status:p.status,observation:r.observation,receipt:r.receipt,delta:r.delta});s=r.state;prev=r.observation;return {p,frame,r};};
  const command=v===3?{id:'g',kind:'grasp',expectedRevision:0,actor:'agent',body:'b',gripId:'grip',contactIndex:0,preloadN:1000,releaseDistanceM:.02}:v===4?{id:'g4',kind:'constrain',expectedRevision:0,actor:'agent',body:'b',group:'g',constraintKind:'grip',contactIndices:[0,1,2,3],preloadN:100,maxForceN:100,maxTorqueNm:10,releaseDistanceM:.02}:{id:'j5',kind:'attach-joint',expectedRevision:0,actor:'agent',a:'a',b:'b',jointId:'j',jointKind:'hinge',contactIndex:0,axisWorld:[0,1,0],min:-.2,max:.2,limitTolerance:.005,maxAxisErrorRad:.1,maxGapM:.01,maxForceN:100,maxTorqueNm:10,maxMotorEffort:1};
  const a=step(command);assert.equal(a.p.projection.observationSchemaVersion,v);
  if(v<5){assert.equal(a.p.projection.grips.length,v===3?1:4);assert.ok(a.p.projection.grips.every(g=>g.segmentM&&g.carriedBodyId===null));assert.equal(a.frame.changes.grips.upsert.length,v===3?1:4);assert.equal(a.p.projection.joints,null);}else{assert.equal(a.p.projection.joints[0].coordinate.unit,'rad');assert.equal(a.p.projection.joints[0].anatomicalBinding,null);assert.equal(a.frame.changes.joints.upsert.length,1);}
  const retry=step(command);assert.equal(retry.p.delta,null);
  const malformed=structuredClone(prev);if(v<5)malformed.actors[0].activeGripIds=[];else malformed.joints[0].anchorGapM+=1;assert.throws(()=>projectPhysicalWorld('w',malformed),/OBSERVATION/);
  const release=v===3?{id:'end',kind:'release-grip',expectedRevision:1,actor:'agent',gripId:'grip'}:v===4?{id:'end',kind:'release-constraint',expectedRevision:1,actor:'agent',group:'g'}:{id:'end',kind:'detach-joint',expectedRevision:1,actor:'agent',jointId:'j'};
  const e=step(release);if(v<5)assert.ok(e.p.projection.grips.every(g=>g.status==='released'&&g.segmentM===null));else assert.equal(e.frame.changes.joints.remove.length,1);
  assert.deepEqual(new StructureScene('w',o.world(port.restore(port.checkpoint(s)))).snapshot(),scene.snapshot());
 }
});
