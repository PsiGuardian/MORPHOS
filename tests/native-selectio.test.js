import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {exploreMorphologies,exportMorphologyRecipe,evaluateMorphologyContexts,verifyMorphologyContexts,exportContextEvidence,RELEASE_VERSION} from '../src/index.js';
test('SEL native: two physical environments, two tasks, contextual fronts and replay',{skip:!process.env.SEL_HYDROS_ROOT&&!process.env.REQUIRE_SEL},async()=>{
 assert.ok(process.env.SEL_HYDROS_ROOT,'native provider path required');
 const provider=await import(pathToFileURL(resolve(process.env.SEL_HYDROS_ROOT,'index.js')).href);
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
 
 const cfg=structuredClone(fixture().genesis);cfg.matter.gravityMps2=0;
 const a=joints(pw.create(cfg)),b=joints(fixture()),input=args(a),baseline=pw.checkpoint(a),beforeB=pw.checkpoint(b);
 const search=exploreMorphologies(provider,input,baseline,{namespace:'recipe',maxDepth:1,maxAttempts:6});
 const selected=search.accepted.filter(x=>x.commands[0].bodyId==='b').slice(0,2);
 assert.equal(selected.length,2);
 const recipes=selected.map((e,i)=>({id:'m'+i,recipe:exportMorphologyRecipe(provider,input,baseline,e)}));
 const roleBindings=recipes[0].recipe.initialRoles.map(x=>({role:x.role,bodyId:x.sourceRegionId}));
 const objectives=[{metric:'forwardDisplacementM',direction:'max'},{metric:'workSpentUJ',direction:'min'},{metric:'peakJointGapM',direction:'min'}];
 const plan={namespace:'select-probe',steps:4,durationS:.008,substeps:4,iterations:48,skinM:.001,forceN:[1,0,0],direction:[1,0,0]};
 const tasks=[{id:'force',protocol:plan,objectives},{id:'rest',protocol:{...plan,steps:16,forceN:[0,0,0]},objectives:[{metric:'workSpentUJ',direction:'min'},{metric:'peakJointGapM',direction:'min'}]}];
 const environments=[{id:'zero-gravity',input,baseline,roleBindings,tasks},{id:'gravity',input:{...args(b),worldId:'world-gravity'},baseline:beforeB,roleBindings,tasks}];
 const r=evaluateMorphologyContexts(provider,environments,recipes);
 assert.equal(r.contexts.length,4);assert.equal(r.budget.trials,8);assert.equal(r.budget.steps,160);assert.equal(r.selection,null);
 assert.ok(r.contexts.every(c=>c.trials.length===2&&c.pareto.front.length>0&&c.trials.every(t=>t.comparison.trial.metrics.damageDelta===null)));
 assert.notDeepEqual(r.contexts[0].gravityMps2,r.contexts[2].gravityMps2);
 assert.deepEqual(verifyMorphologyContexts(provider,environments,recipes,r),r);
 const bad=structuredClone(r);bad.contexts[0].pareto.front=[];assert.throws(()=>verifyMorphologyContexts(provider,environments,recipes,bad),/suite evidence mismatch/);
 const exported=exportContextEvidence(provider,environments,recipes,r);assert.equal(exported.personalEvidence,false);assert.equal(exported.selection,null);
 assert.deepEqual(pw.checkpoint(a),baseline);assert.deepEqual(pw.checkpoint(b),beforeB);assert.match(RELEASE_VERSION,/^1\.2\.0-alpha\.\d+$/);
});
