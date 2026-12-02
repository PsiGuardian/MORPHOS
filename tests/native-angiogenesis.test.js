import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {proposeAngiogenesis,compareAngiogenesis} from '../src/index.js';
test('ANG native HYDROS: real vascular sample retains anatomical identity and conservative stock',{skip:!process.env.ANG_HYDROS_ROOT&&!process.env.REQUIRE_ANG},async()=>{
 assert.ok(process.env.ANG_HYDROS_ROOT,'native provider path required');
 const {HydrosMaterials,cinematicaPhysicalWorldPort:pw,physicalObservationPortV5:obs,vascularisPort:vas}=await import(pathToFileURL(resolve(process.env.ANG_HYDROS_ROOT,'index.js')).href);
 const z=[0,0,0],box=x=>({kind:'box',halfM:[x,.05,.05]});
function createVascularFixture(){
 const reg=new HydrosMaterials();for(const [id,density] of [['matrix',2000],['water',1000]])reg.registerSubstance({id,revision:1,properties:{density:{value:density,status:'estimated',source:'synthetic'}},provenance:{kind:'test',source:'synthetic'}});
 const rows=[['a',[0,.5,0],100],['b',[0,.5,.1],0]];
 const compartments=rows.map(([bodyId],i)=>({bodyId,role:i?'tissue':'reservoir',referenceG:0,referencePressurePa:0,stiffnessPaPerG:10,minG:25,maxG:200}));
 return pw.create({materialModel:'condensed-rigid-v1',vascularPolicy:[{id:'blood',actorId:'agent',constituent:1,compartments,edges:[{id:'ab',a:'a',b:'b',conductanceGPerPaS:.1,maxRateGps:100}]}],matter:{registry:reg.snapshot(),materials:['matrix','water'].map(id=>({ref:{id,revision:1},latentUJPerG:null})),slots:rows.map(([id,positionM,g])=>({id,kind:'bulk',positionM,grams:[[2000,0,0],[0,g,0]],porosity:0,areaM2:1,capacityM3:1})),actors:[{id:'agent',positionM:[0,.5,0],reachM:1,forceN:100,gripN:100,gripFriction:.5,torqueNm:10,workUJ:100000}],heatUJ:1e9,gravityMps2:0,handlingUJPerG:10,excavationUJPerG:100,compactionPa:100},bodies:rows.map(([id,,g])=>({id,shape:box(.05+g*.00005),velocityMps:z,angularMomentum:z,orientation:[1,0,0,0],friction:0,restitution:0})),supports:[],actorBindings:[{actorId:'agent',bodyId:'a'}],actorSegments:[{actorId:'agent',bodyId:'b'}]});
}
const cmd=(s,id,kind,p)=>({id,kind,expectedRevision:s.revision,...p});
function vascularCommands(s,i){
 const a=pw.step(s,cmd(s,'advance-'+i,'advance',{durationS:.125,substeps:1,iterations:32,skinM:.001})).state;
 const p=vas.plan(a,'blood'),q=p.selected,view=vas.observe(a,'blood');
 const stock=id=>view.compartments.find(c=>c.bodyId===id).liquidG;
 const c=cmd(a,'circulate-'+i,'circulate-material',{networkId:'blood',...(q?{sourceShape:box(.05+(stock(q.from)-q.grams)*.00005),targetShape:box(.05+(stock(q.to)+q.grams)*.00005)}:{})});
 return {a,p,c};
}

 const state=createVascularFixture(),{a,c}=vascularCommands(state,0),r=obs.stepWorld(a,c,{includeContacts:false});
 const args=observation=>({worldId:'world',organismId:'human:1',actorId:'agent',expectedRevision:observation.revision,graph:{version:1,regions:[{id:'a',attachment:'a'},{id:'b',attachment:'b',parent:'a'}]},bindings:['a','b'].map(id=>({regionId:id,attachmentId:id,slotId:id,aspect:[1,1,1]})),observation});
 const before=proposeAngiogenesis(args(obs.world(a,{includeContacts:false}))),after=proposeAngiogenesis(args(r.observation));
 assert.deepEqual(before.roots.map(x=>x.id),after.roots.map(x=>x.id));assert.equal(after.networks[0].nodes[1].liquidG,12);assert.equal(after.unfundedEdges.length,1);
 assert.deepEqual(pw.audit(r.state).constituentG,[4000,100]);assert.equal(compareAngiogenesis(before,after).retained.length,0);
});
