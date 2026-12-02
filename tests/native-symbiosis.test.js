import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {initialSymbiosis,advanceSymbiosis,restoreSymbiosis,RELEASE_VERSION} from '../src/index.js';
test('SYM native: repeated bilateral resource transfers, exact work debits, cochange and replay',{skip:!process.env.SYM_HYDROS_ROOT&&!process.env.SYM_ZETA_ROOT&&!process.env.REQUIRE_SYM},async()=>{
 assert.ok(process.env.SYM_HYDROS_ROOT&&process.env.SYM_ZETA_ROOT,'native providers required');
 const {HydrosMaterials,cinematicaPhysicalWorldPort:pw,physicalObservationPortV5:obs}=await import(pathToFileURL(resolve(process.env.SYM_HYDROS_ROOT,'index.js')).href);
 const {ZetaGameBridge}=await import(pathToFileURL(resolve(process.env.SYM_ZETA_ROOT,'src/game-bridge.js')).href);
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
 cfg.matter.slots.push(...cfg.matter.slots.map(x=>({...structuredClone(x),id:suffix(x.id),positionM:move(x.positionM)})));
 cfg.matter.actors.push(...cfg.matter.actors.map(x=>({...structuredClone(x),id:suffix(x.id),positionM:move(x.positionM)})));
 cfg.bodies.push(...cfg.bodies.map(x=>({...structuredClone(x),id:suffix(x.id)})));
 cfg.actorBindings.push({actorId:'agent2',bodyId:'a2'});
 cfg.actorSegments.push({actorId:'agent2',bodyId:'b2'},{actorId:'agent2',bodyId:'c2'});
 const reg=HydrosMaterials.restore(cfg.matter.registry);
 reg.registerSubstance({id:'water',revision:1,properties:{density:{value:1000,status:'estimated',source:'synthetic'}},provenance:{kind:'test',source:'synthetic'}});
 cfg.matter.registry=reg.snapshot();cfg.matter.materials.push({ref:{id:'water',revision:1},latentUJPerG:null});
 cfg.matter.slots=cfg.matter.slots.map(x=>({...x,grams:[...x.grams,[0,0,0]]}));
 cfg.matter.slots.push({id:'pond',kind:'bulk',positionM:[0,.5,.5],grams:[[0,0,0],[0,1000,0]],porosity:0,areaM2:1,capacityM3:1});
 cfg.matter.gravityMps2=0;
 cfg.matter.actors=cfg.matter.actors.map(x=>({...x,reachM:3}));
 cfg.matter.slots.push(...['reserve-a','reserve-b'].map((id,i)=>({id,kind:'bulk',positionM:[.5+i,.5,.5],grams:[[0,0,0],[500,0,0]],porosity:0,areaM2:1,capacityM3:1})));
 cfg.matter.slots=cfg.matter.slots.map(x=>x.id.startsWith('reserve-')?{...x,grams:[[0,0,0],[0,500,0]]}:x);
 let s=joints(pw.create(cfg));
 for(const [a,b] of [['a2','b2'],['b2','c2']])s=pw.step(s,cmd(s,'joint-'+a,'attach-joint',{actor:'agent2',a,b,jointId:'joint-'+a,jointKind:'ball',contactIndex:'centroid',maxGapM:.01,maxForceN:100,maxTorqueNm:10})).state;
 
 
 const zeta=new ZetaGameBridge({worldId:'world',config:{biology:'vita-v1',fauna:'fauna-v1',seed:27,width:3,height:3,initialPopulation:24,maxPopulation:80,maxTicks:2048}});
 const [a,b]=zeta.representation().organisms.filter(x=>x.kind==='human').slice(0,2).map(x=>x.id);
 const associations=[{organismId:a,actorId:'agent'},{organismId:b,actorId:'agent2'}];
 const configuration={cellSizeM:1,neighborhoodM:3,includeAnimals:true,sites:[]},attributions=[{slotId:'reserve-a',organismId:a},{slotId:'reserve-b',organismId:b}];
 const thresholds={maxExtentDistanceM:0,maxTopologyDistance:0},events=[];
 let c=initialSymbiosis('world',configuration,attributions);
 const capture=(barrier,transition=null)=>{const frame={barrier,view:zeta.representation(),lifecycle:zeta.biologicalEvents(),observation:obs.world(s,{includeContacts:false}),associations,thresholds};c=advanceSymbiosis(c,frame,transition);events.push({frame,transition});};
 const initial=pw.audit(s).constituentG;
 capture(1);
 for(let i=0;i<8;i++){
  const command=cmd(s,'exchange-'+i,'matter',{operation:{kind:'transfer',actor:i%2?'agent2':'agent',from:i%2?'reserve-b':'reserve-a',to:i%2?'reserve-a':'reserve-b',constituent:1,phase:'liquid',grams:10}});
  const r=obs.stepWorld(s,command,{includeContacts:false});s=r.state;const {state,...result}=r;capture(i+2,{command,result});
 }
 assert.equal(c.exchanges.length,8);assert.equal(c.network.edges.length,2);
 assert.ok(c.network.edges.every(e=>e.grams===40&&e.transactions===4));assert.equal(c.network.pairs[0].bidirectionalExchange,true);
 assert.equal(c.network.pairs[0].dependence,null);assert.ok(c.network.payerDebits.every(p=>p.handlingWorkUJ===400));
 assert.deepEqual(pw.audit(s).constituentG,initial);
 const command=split(s),r=obs.stepWorld(s,command,{includeContacts:false});s=r.state;const {state,...result}=r;capture(10,{command,result});
 assert.ok(c.cochanges.some(t=>t.aMorphologyDelta.extentDistanceM>0||t.bMorphologyDelta.extentDistanceM>0));
 assert.deepEqual(restoreSymbiosis(c,'world',configuration,attributions,events),c);
 const bad=structuredClone(c);bad.network.edges[0].grams++;assert.throws(()=>restoreSymbiosis(bad,'world',configuration,attributions,events),/checkpoint mismatch/);
 const first=structuredClone(events[1]);first.transition.command.operation.grams++;
 assert.throws(()=>advanceSymbiosis(advanceSymbiosis(initialSymbiosis('world',configuration,attributions),events[0].frame),first.frame,first.transition),/exchange receipt/);
 assert.match(RELEASE_VERSION,/^1\.2\.0-alpha\.\d+$/);
});
