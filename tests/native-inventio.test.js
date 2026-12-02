import test from 'node:test';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
import {MaterialRegistry,extractInventiveRelations,matchInventiveStructures,transposeInventiveGesture,composeInventiveAssembly,generateInventiveAssemblies,verifyInventiveAssembly,RELEASE_VERSION} from '../src/index.js';
test('INV native: scaled distinct anatomy, automatic correspondence, observed gesture and recombined form',{skip:!process.env.INV_HYDROS_ROOT&&!process.env.REQUIRE_INV},async()=>{
 assert.ok(process.env.INV_HYDROS_ROOT,'native provider path required');
 const provider=await import(pathToFileURL(resolve(process.env.INV_HYDROS_ROOT,'index.js')).href);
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
 let s=joints(pw.create(cfg));const sourceBase=pw.checkpoint(s);
 const source={worldId:'source',observation:obs.world(s,{includeContacts:false}),rootRole:'root',bindings:[{role:'root',bodyId:'a'},{role:'middle',bodyId:'b'},{role:'tip',bodyId:'c'}]};
 const larger=structuredClone(cfg);larger.matter.slots=larger.matter.slots.map(x=>({...x,positionM:x.positionM.map(v=>v*2),grams:x.grams.map(row=>row.map(g=>g*8))}));
 larger.matter.actors=larger.matter.actors.map(x=>({...x,positionM:x.positionM.map(v=>v*2),reachM:x.reachM*2}));
 larger.bodies=larger.bodies.map(b=>({...b,shape:{kind:'box',halfM:b.shape.halfM.map(v=>v*2)}}));
 const targetState=joints(pw.create(larger)),targetBase=pw.checkpoint(targetState);
 const target={worldId:'target',observation:obs.world(targetState,{includeContacts:false}),rootRole:'base',bindings:[{role:'base',bodyId:'a'},{role:'link',bodyId:'b'},{role:'end',bodyId:'c'}]};
 const relations=extractInventiveRelations(source);assert.deepEqual(relations.hierarchy.map(x=>x.depth),[0,1,2]);assert.equal(relations.relations.length,2);
 const match=matchInventiveStructures(source,target);assert.equal(match.status,'unique-model-match');assert.equal(match.roleMapping.find(x=>x.sourceRole==='tip').targetRole,'end');assert.ok(match.bestCost<1e-9);
 const transitions=[];
 for(let i=0;i<4;i++){const r=obs.stepWorld(s,cmd(s,'inv-move-'+i,'advance',{durationS:.008,substeps:4,iterations:48,skinM:.001,contractions:[{actor:'agent',jointId:'joint-a',positive:.25,negative:0,activationCostW:.01},{actor:'agent',jointId:'joint-b',positive:0,negative:.25,activationCostW:.01}]}),{includeContacts:false});s=r.state;const {state,...result}=r;transitions.push(result);}
 const gesture=transposeInventiveGesture(source,transitions,[{role:'alpha',jointId:'joint-a'},{role:'beta',jointId:'joint-b'}],target,[{role:'alpha',direction:1},{role:'beta',direction:-1}]);
 assert.equal(gesture.transposition.sequence.frames.length,5);assert.equal(gesture.physicalExecution,null);
 const registry=new MaterialRegistry(),materialRef={id:'visual',revision:1};registry.register({schemaVersion:1,...materialRef,physicalRef:null,provenance:{kind:'test',source:'synthetic'}});
 const q=[0,0,0,1],p=(id,sourceIndex,role,rotation=q)=>({id,sourceIndex,role,materialRef,scale:1,rotation});
 const connections=[{parent:'main',child:'side',parentAnchorM:[.125,0,0],childAnchorM:[-.25,0,0]}];
 const plan={designId:'invented',pieces:[p('main',0,'root'),p('side',1,'end')],connections};
 const assembled=composeInventiveAssembly([source,target],plan,registry);
 assert.equal(assembled.components.length,2);assert.deepEqual(assembled.components[1].positionM,[.375,0,0]);assert.equal(assembled.possibleOverlapPairs.length,0);
 assert.ok(Math.abs(assembled.materialRequirements[0].sumPartVolumeM3-.140625)<1e-10);assert.equal(assembled.physicalAdmission,null);
 assert.deepEqual(verifyInventiveAssembly([source,target],plan,registry,assembled),assembled);
 const bad=structuredClone(assembled);bad.components[0].volumeM3++;assert.throws(()=>verifyInventiveAssembly([source,target],plan,registry,bad),/evidence mismatch/);
 const {id:ignore,...a}=plan.pieces[0],{id:ignore2,...b}=plan.pieces[1];
 const search=generateInventiveAssemblies([source,target],{designId:'invented',slots:[{id:'main',choices:[a]},{id:'side',choices:[b,{...b,rotation:[0,1,0,0]}]}],connections,limit:2},registry);
 assert.equal(search.candidates.length,2);assert.notDeepEqual(search.candidates[0].components[1].positionM,search.candidates[1].components[1].positionM);
 assert.deepEqual(pw.checkpoint(targetState),targetBase);assert.deepEqual(pw.checkpoint(pw.restore(sourceBase)),sourceBase);assert.match(RELEASE_VERSION,/^1\.2\.0-alpha\.\d+$/);
});
