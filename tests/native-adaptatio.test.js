import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {exploreAdaptiveMorphologies,compareMorphologyFunction,verifyAdaptiveComparison,exportAdaptiveEvidence,exportMorphologyRecipe,trialAdaptiveRecipe,RELEASE_VERSION} from '../src/index.js';
test('ADP native: guided exploration, exact snapshot grouping, matched physical trials and local recipe evaluation',{skip:!process.env.ADP_HYDROS_ROOT&&!process.env.REQUIRE_ADP},async()=>{
 assert.ok(process.env.ADP_HYDROS_ROOT,'native provider path required');
 const provider=await import(pathToFileURL(resolve(process.env.ADP_HYDROS_ROOT,'index.js')).href);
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
 const config=structuredClone(fixture().genesis);config.matter.gravityMps2=0;
 const s=joints(pw.create(config)),input=args(s),baseline=pw.checkpoint(s),before=structuredClone(baseline);
 const options={namespace:'adaptive',maxDepth:2,maxAttempts:16,constraints:{maxBodies:4,minChildMassKg:10,axes:[0,1]}};
 const search=exploreAdaptiveMorphologies(provider,input,baseline,options);
 assert.ok(search.search.accepted.length>0&&search.search.accepted.every(e=>e.metrics.bodyCount<=4&&e.commands.every(c=>c.kind!=='split-anatomical-body'||c.axis!==2)));
 assert.ok(search.grouping.groups.some(g=>g.members.length>1&&g.equivalentToBaseline));
 assert.equal(search.selection,null);
 const evidence=search.search.accepted.find(e=>e.commands.length===1);
 const plan={namespace:'function-test',steps:4,durationS:.008,substeps:4,iterations:48,skinM:.001,forceN:[1,0,0],direction:[1,0,0]};
 const r=compareMorphologyFunction(provider,input,baseline,evidence,plan);
 assert.equal(r.reference.receipts.length,4);assert.equal(r.trial.receipts.length,4);
 assert.ok(Math.abs(r.trial.metrics.elapsedPhysicalS-.032)<1e-10&&Math.abs(r.reference.metrics.elapsedPhysicalS-.032)<1e-10);
 assert.ok(r.reference.metrics.workSpentUJ>=0&&r.trial.metrics.workSpentUJ>=0);
 assert.ok(r.reference.metrics.forwardDisplacementM>0&&r.trial.metrics.forwardDisplacementM>0);
 assert.equal(r.trial.metrics.damageDelta,null);assert.equal(r.fitness,null);
 assert.deepEqual(verifyAdaptiveComparison(provider,input,baseline,evidence,r),r);
 const bad=structuredClone(r);bad.trial.metrics.workSpentUJ++;assert.throws(()=>verifyAdaptiveComparison(provider,input,baseline,evidence,bad),/evidence mismatch/);
 const exported=exportAdaptiveEvidence(provider,input,baseline,evidence,r);assert.equal(exported.personalEvidence,false);assert.equal(exported.selection,null);
 const recipe=exportMorphologyRecipe(provider,input,baseline,evidence),recipient=args(s,'human:2'),mapping=recipe.initialRoles.map(x=>({role:x.role,bodyId:x.sourceRegionId}));
 const trial=trialAdaptiveRecipe(provider,recipient,baseline,recipe,mapping,'recipient',plan);
 assert.equal(trial.comparison.organismId,'human:2');assert.equal(trial.comparison.status,'isolated-experiment-not-admitted');
 assert.throws(()=>compareMorphologyFunction(provider,input,baseline,evidence,{...plan,steps:0}),/protocol/);
 assert.deepEqual(pw.checkpoint(s),before);assert.deepEqual(baseline,before);assert.match(RELEASE_VERSION,/^1\.2\.0-alpha\.\d+$/);
});
