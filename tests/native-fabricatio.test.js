import test from 'node:test';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
import {MaterialRegistry,prepareFabricationProcess,composeFabricationGestures,trialFabricationProcess,verifyFabricationProcess,RELEASE_VERSION} from '../src/index.js';
test('FAB native: observation to stock matching, cut and grouping, offcuts, refusal and replay',{skip:!process.env.FAB_HYDROS_ROOT&&!process.env.REQUIRE_FAB},async()=>{
 assert.ok(process.env.FAB_HYDROS_ROOT,'native provider path required');
 const provider=await import(pathToFileURL(resolve(process.env.FAB_HYDROS_ROOT,'index.js')).href);
 const obsProvider=await import(pathToFileURL(resolve(process.env.FAB_OBS_ROOT??process.env.FAB_HYDROS_ROOT,'index.js')).href);
 const {HydrosMaterials,cinematicaPhysicalWorldPort:pw,physicalObservationPortV5:obs}=obsProvider;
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
 const sourceState=joints(pw.create(cfg)),sourceBase=pw.checkpoint(sourceState);
 const source={worldId:'source',observation:obs.world(sourceState,{includeContacts:false}),rootRole:'root',bindings:[{role:'root',bodyId:'a'},{role:'middle',bodyId:'b'},{role:'tip',bodyId:'c'}]};
 const registry=new MaterialRegistry(),materialRef={id:'visual',revision:1},physicalRef={id:'matrix',revision:1};registry.register({schemaVersion:1,...materialRef,physicalRef,provenance:{kind:'test',source:'synthetic'}});
 const pieces=['main','side'].map((id,i)=>({id,sourceIndex:0,role:i?'tip':'root',materialRef,scale:1,rotation:[0,0,0,1]}));
 const design={designId:'invented',pieces,connections:[{parent:'main',child:'side',parentAnchorM:[.125,0,0],childAnchorM:[-.125,0,0]}]};
 const item=(id,sizeMm,massG)=>({id,owner:'maker',kind:'piece',parts:[{ref:physicalRef,massG,shape:{kind:'cuboid',sizeMm},waste:false}]});
 const config={materials:cfg.matter.registry,owners:[{id:'maker',energyUJ:1000000,capabilities:['cut','assemble']}],items:[item('block',[500,250,250],62500),item('exact',[250,250,250],31250)],policy:{splitUJ:100,assembleUJ:200,disassembleUJ:100,cutUJPerMm2:5,source:'test cost model'}};
 const inventory=new provider.HydrosTransformation(config),baseline=inventory.snapshot(),options={actor:'maker',namespace:'fab',stockIds:['block','exact']};
 const plan=prepareFabricationProcess(provider,baseline,[source],design,registry,options);
 assert.deepEqual(plan.operations.map(o=>o.command.kind),['cut','assemble']);assert.equal(plan.operations[1].dependsOn[0],plan.operations[0].id);
 assert.equal(plan.surfaces[0].opposedFaceNormals,true);
 const gestures=composeFabricationGestures(plan,[{operationId:plan.operations[0].id,channels:[{role:'move',unit:'m',min:0,max:1}],clips:[{durationS:1,frames:[{timeS:0,targets:{move:0}},{timeS:1,targets:{move:.1}}]}]}]);
 assert.equal(gestures.physicalExecution,null);
 const r=trialFabricationProcess(provider,baseline,[source],design,registry,options);
 assert.equal(r.status,'native-inventory-realized-in-sandbox');assert.equal(r.workSpentUJ,'312700');
 assert.ok(r.realization.every(x=>x.massG===31250&&x.dimensionDeltaMm.every(v=>v===0)));
 assert.equal(r.finalSnapshot.state.items.length,2);assert.equal(r.finalSnapshot.state.items.find(x=>x.kind==='assembly').parts.length,2);
 assert.deepEqual(r.initialReport.massG,r.finalReport.massG);assert.equal(r.mechanicalCohesion,null);
 assert.deepEqual(verifyFabricationProcess(provider,baseline,[source],design,registry,options,r),r);
 const bad=structuredClone(r);bad.realization[0].massG++;assert.throws(()=>verifyFabricationProcess(provider,baseline,[source],design,registry,options,bad),/evidence mismatch/);
 const short=trialFabricationProcess(provider,baseline,[source],design,registry,{...options,stockIds:['block']});assert.equal(short.status,'insufficient-compatible-stock');assert.equal(short.journal.length,0);
 const low=structuredClone(config);low.owners[0].energyUJ=312500;
 const lowBase=new provider.HydrosTransformation(low).snapshot(),failed=trialFabricationProcess(provider,lowBase,[source],design,registry,options);
 assert.equal(failed.status,'native-refused-partial-sandbox');assert.equal(failed.journal.length,1);assert.match(failed.refusal.reason,/insufficient-energy/);
 assert.equal(failed.workSpentUJ,'312500');assert.deepEqual(failed.initialReport.massG,failed.finalReport.massG);
 assert.deepEqual(verifyFabricationProcess(provider,lowBase,[source],design,registry,options,failed),failed);
 assert.deepEqual(inventory.snapshot(),baseline);assert.deepEqual(pw.checkpoint(sourceState),sourceBase);assert.match(RELEASE_VERSION,/^1\.2\.0-alpha\.\d+$/);
});
