import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {exploreMorphologies,initialMorphologicalHeritage,advanceMorphologicalHeritage,restoreMorphologicalHeritage,proposeMorphologicalTransmission,RELEASE_VERSION} from '../src/index.js';
test('HER native: two discoveries, symbolic recombination and three independent recipient trials',{skip:!process.env.HER_HYDROS_ROOT&&!process.env.REQUIRE_HER},async()=>{
 assert.ok(process.env.HER_HYDROS_ROOT,'native provider path required');
 const provider=await import(pathToFileURL(resolve(process.env.HER_HYDROS_ROOT,'index.js')).href);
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
 const source=joints(pw.create(cfg)),input=args(source),baseline=pw.checkpoint(source);
 const search=exploreMorphologies(provider,input,baseline,{namespace:'heritage',maxDepth:1,maxAttempts:6});
 const a=search.accepted.find(e=>e.commands[0].bodyId==='b'),b=search.accepted.find(e=>e.commands[0].bodyId==='c');assert.ok(a&&b);
 let s=initialMorphologicalHeritage('world'),events=[];
 const step=e=>{s=advanceMorphologicalHeritage(provider,s,e);events.push(e);};
 step({id:'discover-a',kind:'discovery',input,baseline,evidence:a});step({id:'discover-b',kind:'discovery',input,baseline,evidence:b});
 step({id:'combine',kind:'recombine',parents:['variant-1','variant-2']});
 assert.equal(s.variants.length,3);assert.equal(s.variants[2].depth,1);
 const roleBindings=s.variants[2].recipe.initialRoles.map(r=>({role:r.role,bodyId:r.sourceRegionId}));
 const protocol={namespace:'heritage-probe',steps:4,durationS:.008,substeps:4,iterations:48,skinM:.001,forceN:[1,0,0],direction:[1,0,0]};
 for(let i=1;i<=3;i++){
  const world=i===2?joints(fixture()):joints(pw.create(cfg)),local=args(world,'human:'+i),base=pw.checkpoint(world);
  step({id:'trial-'+i,kind:'local-trial',variantId:'variant-3',input:local,baseline:base,roleBindings,protocol,namespace:'local-'+i,...(i>1?{sourceTrialId:'trial-'+(i-1)}:{})});
  assert.deepEqual(pw.checkpoint(world),base);
 }
 assert.equal(s.trials.length,3);assert.ok(s.trials.every(t=>t.evidence.metrics.massKg===93.75&&t.evidence.metrics.bodyCount===5&&t.biologicalRelationship===null));
 assert.deepEqual(s.trials.map(t=>t.sourceTrialId),[null,'trial-1','trial-2']);
 assert.deepEqual(restoreMorphologicalHeritage(provider,s,'world',events),s);
 const proposal=proposeMorphologicalTransmission(provider,'world',events,'trial-3','human:4');
 assert.equal(proposal.physicalAdmission,null);assert.equal(proposal.recipientEvidence,null);
 const bad=structuredClone(s);bad.variants[2].parents=[];assert.throws(()=>restoreMorphologicalHeritage(provider,bad,'world',events),/checkpoint mismatch/);
 assert.throws(()=>advanceMorphologicalHeritage(provider,s,events[0]),/duplicate event/);
 assert.deepEqual(pw.checkpoint(source),baseline);assert.match(RELEASE_VERSION,/^1\.2\.0-alpha\.\d+$/);
});
