import test from 'node:test';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
import {initialConsortium,advanceConsortium,restoreConsortium,compareConsortiumProtocols,verifyConsortiumProtocols,describeObservedComposition,compareObservedCompositions,compileCompositionHypothesis,MaterialRegistry,RELEASE_VERSION} from '../src/index.js';
test('CNS native: three actors, recurrent cycle, matched payers, observed forms and FORM candidate',{skip:!process.env.CNS_HYDROS_ROOT&&!process.env.CNS_ZETA_ROOT&&!process.env.REQUIRE_CNS},async()=>{
 assert.ok(process.env.CNS_HYDROS_ROOT&&process.env.CNS_ZETA_ROOT,'native providers required');
 const provider=await import(pathToFileURL(resolve(process.env.CNS_HYDROS_ROOT,'index.js')).href);
 const {HydrosMaterials,cinematicaPhysicalWorldPort:pw,physicalObservationPortV5:obs}=provider;
 const {ZetaGameBridge}=await import(pathToFileURL(resolve(process.env.CNS_ZETA_ROOT,'src/game-bridge.js')).href);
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

 
 
 
 const cfg=structuredClone(fixture().genesis);
 const move=v=>[v[0]+2,v[1],v[2]], suffix=x=>x+'2';
 cfg.matter.slots.push(...cfg.matter.slots.flatMap(x=>[2,3].map(n=>({...structuredClone(x),id:x.id+n,positionM:[x.positionM[0]+2*(n-1),x.positionM[1],x.positionM[2]]}))));
 cfg.matter.actors.push(...cfg.matter.actors.flatMap(x=>[2,3].map(n=>({...structuredClone(x),id:x.id+n,positionM:[x.positionM[0]+2*(n-1),x.positionM[1],x.positionM[2]]}))));
 cfg.bodies.push(...cfg.bodies.flatMap(x=>[2,3].map(n=>({...structuredClone(x),id:x.id+n}))));
 cfg.actorBindings.push({actorId:'agent2',bodyId:'a2'},{actorId:'agent3',bodyId:'a3'});
 cfg.actorSegments.push({actorId:'agent2',bodyId:'b2'},{actorId:'agent2',bodyId:'c2'},{actorId:'agent3',bodyId:'b3'},{actorId:'agent3',bodyId:'c3'});
 const reg=HydrosMaterials.restore(cfg.matter.registry);
 reg.registerSubstance({id:'water',revision:1,properties:{density:{value:1000,status:'estimated',source:'synthetic'}},provenance:{kind:'test',source:'synthetic'}});
 cfg.matter.registry=reg.snapshot();cfg.matter.materials.push({ref:{id:'water',revision:1},latentUJPerG:null});
 cfg.matter.slots=cfg.matter.slots.map(x=>({...x,grams:[...x.grams,[0,0,0]]}));
 cfg.matter.slots.push({id:'pond',kind:'bulk',positionM:[0,.5,.5],grams:[[0,0,0],[0,1000,0]],porosity:0,areaM2:1,capacityM3:1});
 cfg.matter.gravityMps2=0;
 cfg.matter.actors=cfg.matter.actors.map(x=>({...x,reachM:6}));
 cfg.matter.slots.push(...['reserve-a','reserve-b','reserve-c'].map((id,i)=>({id,kind:'bulk',positionM:[.5+i,.5,.5],grams:[[0,0,0],[500,0,0]],porosity:0,areaM2:1,capacityM3:1})));
 cfg.matter.slots=cfg.matter.slots.map(x=>x.id.startsWith('reserve-')?{...x,grams:[[0,0,0],[0,500,0]]}:x);
 let s=joints(pw.create(cfg));
 for(const [a,b] of [['a2','b2'],['b2','c2'],['a3','b3'],['b3','c3']])s=pw.step(s,cmd(s,'joint-'+a,'attach-joint',{actor:'agent'+a.at(-1),a,b,jointId:'joint-'+a,jointKind:'ball',contactIndex:'centroid',maxGapM:.01,maxForceN:100,maxTorqueNm:10})).state;
 
 
 
 const zeta=new ZetaGameBridge({worldId:'world',config:{biology:'vita-v1',fauna:'fauna-v1',seed:27,width:3,height:3,initialPopulation:24,maxPopulation:80,maxTicks:2048}});
 const ids=zeta.representation().organisms.filter(x=>x.kind==='human').slice(0,3).map(x=>x.id);
 const associations=ids.map((organismId,i)=>({organismId,actorId:['agent','agent2','agent3'][i]}));
 const configuration={cellSizeM:1,neighborhoodM:3,includeAnimals:true,sites:[]},attributions=ids.map((organismId,i)=>({organismId,slotId:'reserve-'+['a','b','c'][i]}));
 const thresholds={maxExtentDistanceM:0,maxTopologyDistance:0},events=[];
 const frame=barrier=>({barrier,view:zeta.representation(),lifecycle:zeta.biologicalEvents(),observation:obs.world(s,{includeContacts:false}),associations,thresholds});
 const first=frame(1),baseline=pw.checkpoint(s);
 const bindings=n=>['a','b','c'].map((role)=>({role,bodyId:role+n}));
 const a=describeObservedComposition('world',first.observation,{rootRole:'a',bindings:bindings('')}),b=describeObservedComposition('world',first.observation,{rootRole:'a',bindings:bindings('2')});
 assert.equal(compareObservedCompositions(a,b).topologyDistance,0);assert.ok(compareObservedCompositions(a,b).matched.every(x=>x.extentDistanceM===0&&x.positionDistanceM===0));
 const registry=new MaterialRegistry(),materialRef={id:'visual',revision:1};registry.register({schemaVersion:1,...materialRef,physicalRef:null,provenance:{kind:'test',source:'synthetic'}});
 const form=compileCompositionHypothesis(a,{designId:'candidate-form',materials:a.parts.map(p=>({role:p.role,materialRef})),scale:2},registry);
 assert.equal(form.geometry.parts.length,3);assert.equal(form.geometry.physicalEvaluation,'not-performed');assert.equal(form.physicalAdmission,null);
 const input={worldId:'world',configuration,attributions,frame:first,baseline,namespace:'matched',transfers:[{from:'reserve-a',to:'reserve-b',constituent:1,phase:'liquid',grams:10,referencePayer:'agent',collectivePayer:'agent2'},{from:'reserve-a',to:'reserve-c',constituent:1,phase:'liquid',grams:10,referencePayer:'agent',collectivePayer:'agent3'}]};
 const comparison=compareConsortiumProtocols(provider,input);
 assert.deepEqual(comparison.individualDeltas.map(x=>x.handlingWorkDeltaUJ),[-200,100,100]);assert.deepEqual(verifyConsortiumProtocols(provider,input,comparison),comparison);
 assert.deepEqual(pw.checkpoint(s),baseline);
 let c=initialConsortium('world',configuration,attributions);const capture=(f,transition=null)=>{c=advanceConsortium(c,f,transition);events.push({frame:f,transition});};capture(first);
 for(let i=0;i<6;i++){const j=i%3,k=(j+1)%3,command=cmd(s,'cycle-'+i,'matter',{operation:{kind:'transfer',actor:associations[j].actorId,from:attributions[j].slotId,to:attributions[k].slotId,constituent:1,phase:'liquid',grams:10}});
 const r=obs.stepWorld(s,command,{includeContacts:false});s=r.state;const {state,...result}=r;capture(frame(i+2),{command,result});}
 assert.equal(c.analysis.edges.length,3);assert.deepEqual(c.analysis.strongComponents,[[...ids].sort()]);assert.ok(c.analysis.edges.every(e=>e.grams===20&&e.transactions===2));assert.ok(c.analysis.removal.every(r=>r.lostEdges===2));
 assert.deepEqual(restoreConsortium(c,'world',configuration,attributions,events),c);
 const bad=structuredClone(c);bad.analysis.edges[0].grams++;assert.throws(()=>restoreConsortium(bad,'world',configuration,attributions,events),/checkpoint mismatch/);
 assert.deepEqual(pw.audit(s).constituentG,pw.audit(pw.restore(baseline)).constituentG);assert.match(RELEASE_VERSION,/^1\.2\.0-alpha\.\d+$/);
});
