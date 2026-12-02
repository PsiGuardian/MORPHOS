import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {exploreMorphologies,verifyMorphologyCandidate,exportMorphologyRecipe,trialMorphologyRecipe,RELEASE_VERSION} from '../src/index.js';
test('MPG native: composable search, isolated baseline, verified evidence, recipient trial',{skip:!process.env.MPG_HYDROS_ROOT&&!process.env.REQUIRE_MPG},async()=>{
 assert.ok(process.env.MPG_HYDROS_ROOT,'native provider path required');
 const provider=await import(pathToFileURL(resolve(process.env.MPG_HYDROS_ROOT,'index.js')).href);
 const {HydrosMaterials,cinematicaPhysicalWorldPort:pw,physicalObservationPortV5:obs}=provider;
 const z=[0,0,0],shape={kind:'box',halfM:[.125,.125,.125]};
function fixture({moving=false,reserved=false}={}){
 const reg=new HydrosMaterials();reg.registerSubstance({id:'matrix',revision:1,properties:{density:{value:2000,status:'estimated',source:'synthetic'}},provenance:{kind:'test',source:'synthetic'}});
 const rows=[['a',[0,.5,0]],['b',[.25,.5,0]],['c',[.5,.5,0]]];
 return pw.create({materialModel:'condensed-rigid-v1',...(reserved?{vascularPolicy:[{id:'ring',actorId:'agent',constituent:0,compartments:['b','c'].map(bodyId=>({bodyId,role:'tissue',referenceG:0,referencePressurePa:0,stiffnessPaPerG:10,minG:0,maxG:200})),edges:[{id:'bc',a:'b',b:'c',conductanceGPerPaS:.1,maxRateGps:100}]}]}:{}),matter:{registry:reg.snapshot(),materials:[{ref:{id:'matrix',revision:1},latentUJPerG:null}],slots:rows.map(([id,positionM])=>({id,kind:'bulk',positionM,grams:[[31250,0,0]],porosity:0,areaM2:1,capacityM3:1})),actors:[{id:'agent',positionM:[0,.5,0],reachM:1,forceN:100,gripN:100,gripFriction:0,torqueNm:10,workUJ:1000000}],heatUJ:1e9,gravityMps2:10,handlingUJPerG:10,excavationUJPerG:100,compactionPa:100},bodies:rows.map(([id])=>({id,shape,velocityMps:moving&&id==='b'?[.01,0,0]:z,angularMomentum:z,orientation:[1,0,0,0],friction:0,restitution:0})),supports:[],actorBindings:[{actorId:'agent',bodyId:'a'}],actorSegments:rows.slice(1).map(([bodyId])=>({actorId:'agent',bodyId}))});
}
const cmd=(s,id,kind,p)=>({id,kind,expectedRevision:s.revision,...p});
function joints(s){for(const [a,b] of [['a','b'],['b','c']])s=pw.step(s,cmd(s,'joint-'+a,'attach-joint',{actor:'agent',a,b,jointId:'joint-'+a,jointKind:'ball',contactIndex:'centroid',maxGapM:.01,maxForceN:100,maxTorqueNm:10})).state;return s;}
const split=(s,i=1,axis=0)=>cmd(s,'split-'+i,'split-anatomical-body',{actor:'agent',bodyId:'b',newBodyId:'child-'+i,seamJointId:'seam-'+i,axis});
const merge=(s,i=1)=>cmd(s,'merge-'+i,'merge-anatomical-bodies',{actor:'agent',bodyId:'b',otherBodyId:'child-'+i,seamJointId:'seam-'+i});

 
 const args=(state,organismId='human:1')=>({worldId:'world',organismId,actorId:'agent',expectedRevision:state.revision,graph:{version:1,regions:['a','b','c'].map(id=>({id,attachment:id,...(id==='a'?{}:{parent:'a'})}))},bindings:['a','b','c'].map(id=>({regionId:id,attachmentId:id,slotId:id,aspect:[1,1,1]})),observation:obs.world(state,{includeContacts:false})});
 const s=joints(fixture()),input=args(s),baseline=pw.checkpoint(s),before=structuredClone(baseline);
 const options={namespace:'trial',maxDepth:2,maxAttempts:20},report=exploreMorphologies(provider,input,baseline,options);
 assert.equal(report.attempts,20);assert.equal(report.accepted.length+report.rejected.length,report.attempts);assert.equal(report.selection,null);
 assert.ok(report.accepted.some(x=>x.commands.length===2&&x.commands[1].kind==='merge-anatomical-bodies'));
 assert.ok(report.accepted.every(x=>x.metrics.massKg===93.75&&x.metrics.functionalAdvantage===null));
 assert.deepEqual(pw.checkpoint(s),before);assert.deepEqual(baseline,before);assert.deepEqual(exploreMorphologies(provider,input,baseline,options),report);
 const e=report.accepted.find(x=>x.commands.length===2&&x.commands[1].kind==='merge-anatomical-bodies');
 assert.deepEqual(verifyMorphologyCandidate(provider,input,baseline,e),e);
 const bad=structuredClone(e);bad.metrics.massKg++;assert.throws(()=>verifyMorphologyCandidate(provider,input,baseline,bad),/evidence mismatch/);
 const recipe=exportMorphologyRecipe(provider,input,baseline,e),recipient=args(s,'human:2'),mapping=recipe.initialRoles.map(r=>({role:r.role,bodyId:r.sourceRegionId}));
 const trial=trialMorphologyRecipe(provider,recipient,baseline,recipe,mapping,'recipient');
 assert.equal(trial.organismId,'human:2');assert.equal(trial.metrics.massKg,e.metrics.massKg);assert.equal(trial.commands.length,2);assert.notEqual(trial.commands[0].newBodyId,e.commands[0].newBodyId);
 assert.throws(()=>trialMorphologyRecipe(provider,recipient,baseline,recipe,[], 'recipient'),/recipe input/);
 assert.deepEqual(pw.checkpoint(s),before);assert.match(RELEASE_VERSION,/^1\.2\.0-alpha\.\d+$/);
});
