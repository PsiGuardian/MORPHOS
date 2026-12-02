import test from 'node:test';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
import {MaterialRegistry,reconstructObservedForm,verifyObservedForm,compareImitationStructures,extractObservedGesture,transposeObservedGesture,verifyGestureTransposition,RELEASE_VERSION} from '../src/index.js';
test('MIM native: mixed convex/primitive reconstruction, partition and two-joint observed gesture transposition',{skip:!process.env.MIM_HYDROS_ROOT&&!process.env.REQUIRE_MIM},async()=>{
 assert.ok(process.env.MIM_HYDROS_ROOT,'native provider path required');
 const provider=await import(pathToFileURL(resolve(process.env.MIM_HYDROS_ROOT,'index.js')).href);
 const {HydrosMaterials,cinematicaPhysicalWorldPort:pw,physicalObservationPortV5:obs,convexContactPort}=provider;
 const z=[0,0,0],shape={kind:'box',halfM:[.125,.125,.125]};
function fixture({moving=false,reserved=false}={}){
 const reg=new HydrosMaterials();reg.registerSubstance({id:'matrix',revision:1,properties:{density:{value:2000,status:'estimated',source:'synthetic'}},provenance:{kind:'test',source:'synthetic'}});
 const rows=[['a',[0,.5,0]],['b',[.25,.5,0]],['c',[.5,.5,0]]];
 return pw.create({materialModel:'condensed-rigid-v1',...(reserved?{vascularPolicy:[{id:'ring',actorId:'agent',constituent:0,compartments:['b','c'].map(bodyId=>({bodyId,role:'tissue',referenceG:0,referencePressurePa:0,stiffnessPaPerG:10,minG:0,maxG:200})),edges:[{id:'bc',a:'b',b:'c',conductanceGPerPaS:.1,maxRateGps:100}]}]}:{}),matter:{registry:reg.snapshot(),materials:[{ref:{id:'matrix',revision:1},latentUJPerG:null}],slots:rows.map(([id,positionM])=>({id,kind:'bulk',positionM,grams:[[31250,0,0]],porosity:0,areaM2:1,capacityM3:1})),actors:[{id:'agent',positionM:[0,.5,0],reachM:1,forceN:100,gripN:100,gripFriction:0,torqueNm:10,workUJ:1000000}],heatUJ:1e9,gravityMps2:10,handlingUJPerG:10,excavationUJPerG:100,compactionPa:100},bodies:rows.map(([id])=>({id,shape,velocityMps:moving&&id==='b'?[.01,0,0]:z,angularMomentum:z,orientation:[1,0,0,0],friction:0,restitution:0})),supports:[],actorBindings:[{actorId:'agent',bodyId:'a'}],actorSegments:rows.slice(1).map(([bodyId])=>({actorId:'agent',bodyId}))});
}
const cmd=(s,id,kind,p)=>({id,kind,expectedRevision:s.revision,...p});
function joints(s){for(const [a,b] of [['a','b'],['b','c']])s=pw.step(s,cmd(s,'joint-'+a,'attach-joint',{actor:'agent',a,b,jointId:'joint-'+a,jointKind:'hinge',contactIndex:'centroid',axisWorld:[1,0,0],min:-.2,max:.2,limitTolerance:.005,maxAxisErrorRad:.1,maxGapM:.01,maxForceN:100,maxTorqueNm:10,maxMotorEffort:1})).state;return s;}
const split=(s,i=1,axis=0)=>cmd(s,'split-'+i,'split-anatomical-body',{actor:'agent',bodyId:'b',newBodyId:'child-'+i,seamJointId:'seam-'+i,axis});
const merge=(s,i=1)=>cmd(s,'merge-'+i,'merge-anatomical-bodies',{actor:'agent',bodyId:'b',otherBodyId:'child-'+i,seamJointId:'seam-'+i});

 
 
 
 
 const cfg=structuredClone(fixture().genesis);cfg.matter.gravityMps2=0;
 const vertices=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]].map(v=>v.map(x=>x*.125));
 const faces=[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[3,7,6],[3,6,2],[0,4,7],[0,7,3],[1,2,6],[1,6,5]];
 cfg.bodies.find(b=>b.id==='c').shape=convexContactPort.createShape(vertices,faces);
 let s=joints(pw.create(cfg)),baseline=pw.checkpoint(s);
 const source={worldId:'source',observation:obs.world(s,{includeContacts:false}),rootRole:'root',bindings:[{role:'root',bodyId:'a'},{role:'middle',bodyId:'b'},{role:'tip',bodyId:'c'}]};
 const registry=new MaterialRegistry(),materialRef={id:'visual',revision:1};registry.register({schemaVersion:1,...materialRef,physicalRef:null,provenance:{kind:'test',source:'synthetic'}});
 const options={designId:'reconstruction',scale:2,materials:source.bindings.map(b=>({role:b.role,materialRef})),cuts:[{role:'tip',planes:[{normal:[1,0,0],offsetM:1}]}]};
 const form=reconstructObservedForm(source,options,registry);
 assert.equal(form.components.length,3);const tip=form.components.find(p=>p.role==='tip');assert.equal(tip.cells.length,2);
 assert.ok(Math.abs(tip.representedVolumeM3-.125)<1e-9);assert.ok(Math.abs(tip.approximationResidualM3)<1e-9);
 assert.equal(form.physicalMassKg,null);assert.equal(form.physicalAdmission,null);assert.deepEqual(verifyObservedForm(source,options,registry,form),form);
 const bad=structuredClone(form);bad.components[0].representedVolumeM3++;assert.throws(()=>verifyObservedForm(source,options,registry,bad),/evidence mismatch/);
 const transitions=[];
 for(let i=0;i<4;i++){const r=obs.stepWorld(s,cmd(s,'move-'+i,'advance',{durationS:.008,substeps:4,iterations:48,skinM:.001,contractions:[{actor:'agent',jointId:'joint-a',positive:.25,negative:0,activationCostW:.01},{actor:'agent',jointId:'joint-b',positive:0,negative:.25,activationCostW:.01}]}),{includeContacts:false});s=r.state;const {state,...result}=r;transitions.push(result);}
 const channels=[{role:'alpha',jointId:'joint-a'},{role:'beta',jointId:'joint-b'}],e=extractObservedGesture(source,transitions,channels);
 assert.equal(e.sequence.frames.length,5);assert.ok(Math.abs(e.sequence.durationS-.032)<1e-10);
 assert.ok(e.sequence.frames.some(f=>Math.abs(f.targets.alpha)>1e-8||Math.abs(f.targets.beta)>1e-8));
 const target={...source,worldId:'target',rootRole:'base',bindings:[{role:'base',bodyId:'a'},{role:'link',bodyId:'b'},{role:'end',bodyId:'c'}]};
 const roles=[{sourceRole:'root',targetRole:'base'},{sourceRole:'middle',targetRole:'link'},{sourceRole:'tip',targetRole:'end'}],map=[{role:'alpha',jointId:'joint-a',direction:1},{role:'beta',jointId:'joint-b',direction:-1}];
 assert.equal(compareImitationStructures(source,target,roles).comparison.topologyDistance,0);
 const t=transposeObservedGesture(source,transitions,channels,target,roles,map,{timeScale:2});
 assert.ok(Math.abs(t.sequence.durationS-.064)<1e-10);assert.equal(t.physicalExecution,null);
 assert.deepEqual(verifyGestureTransposition(source,transitions,channels,target,roles,map,{timeScale:2},t),t);
 assert.throws(()=>extractObservedGesture(source,transitions.slice(1),channels));
 assert.deepEqual(pw.checkpoint(pw.restore(baseline)),baseline);assert.match(RELEASE_VERSION,/^1\.2\.0-alpha\.\d+$/);
});
