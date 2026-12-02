import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {exploreMorphologies,replayMorphologicalHeritage,evaluateLineageDivergence,restoreLineageDivergence,RELEASE_VERSION} from '../src/index.js';
test('DIV native: mutation lineage, two environments, native comparisons and exact replay',{skip:!process.env.DIV_HYDROS_ROOT&&!process.env.REQUIRE_DIV},async()=>{
 assert.ok(process.env.DIV_HYDROS_ROOT,'native provider path required');
 const provider=await import(pathToFileURL(resolve(process.env.DIV_HYDROS_ROOT,'index.js')).href);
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
 const search=exploreMorphologies(provider,input,baseline,{namespace:'div',maxDepth:1,maxAttempts:6});
 const e=search.accepted.find(x=>x.commands[0].bodyId==='b'&&x.commands[0].axis===0);assert.ok(e);
 const events=[{id:'founder',kind:'discovery',input,baseline,evidence:e},{id:'mut-1',kind:'mutate',parent:'variant-1',mutation:{kind:'axis',index:0,axis:1}},{id:'mut-2',kind:'mutate',parent:'variant-2',mutation:{kind:'append-split',body:'r2',axis:0}}];
 const s=replayMorphologicalHeritage(provider,'world',events);
 assert.deepEqual(s.variants.map(x=>x.depth),[0,1,2]);assert.equal(s.trials.length,0);
 const roleBindings=s.variants[0].recipe.initialRoles.map(r=>({role:r.role,bodyId:r.sourceRegionId}));
 const protocol={namespace:'div-probe',steps:4,durationS:.008,substeps:4,iterations:48,skinM:.001,forceN:[1,0,0],direction:[1,0,0]};
 const tasks=[{id:'force',protocol,objectives:[{metric:'forwardDisplacementM',direction:'max'},{metric:'workSpentUJ',direction:'min'}]}];
 const options={variantIds:s.variants.map(v=>v.id),threshold:1,environments:[{id:'zero',input,baseline,roleBindings,tasks},{id:'gravity',input:args(b,'human:2'),baseline:beforeB,roleBindings,tasks}]};
 const r=evaluateLineageDivergence(provider,'world',events,options);
 assert.equal(r.suite.budget.trials,6);assert.equal(r.classification.groups.length,1);assert.equal(r.contrasts.length,2);
 assert.ok(r.suite.contexts.every(c=>c.trials.every(t=>t.evidence.metrics.massKg===93.75)));
 assert.equal(r.populationFrequencies,null);assert.equal(r.biologicalLineages,null);
 assert.deepEqual(restoreLineageDivergence(provider,'world',events,options,r),r);
 const bad=structuredClone(r);bad.classification.groups=[];assert.throws(()=>restoreLineageDivergence(provider,'world',events,options,bad),/checkpoint mismatch/);
 assert.deepEqual(pw.checkpoint(a),baseline);assert.deepEqual(pw.checkpoint(b),beforeB);assert.match(RELEASE_VERSION,/^1\.2\.0-alpha\.\d+$/);
});
