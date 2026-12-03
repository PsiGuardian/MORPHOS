import test from 'node:test';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
import {describeEnergyConfiguration,trialEnergyConversion,compareEnergyPrograms,verifyEnergyConversion,exportEnergyEvidence,RELEASE_VERSION} from '../src/index.js';
test('ENE native: finite lot, sequential conversion, reserve expenditure, refusal and exact replay',{skip:!process.env.ENE_HYDROS_ROOT&&!process.env.REQUIRE_ENE},async()=>{
 assert.ok(process.env.ENE_HYDROS_ROOT,'native provider path required');
 const provider=await import(pathToFileURL(resolve(process.env.ENE_HYDROS_ROOT,'index.js')).href);
 const {HydrosMaterials,cinematicaPhysicalWorldPort:pw}=provider;
 const z=[0,0,0],box=x=>({kind:'box',halfM:[x,.05,.05]});
function fixture({policy=true,gravity=0,fuel=false}={}){
 const reg=new HydrosMaterials();for(const [id,density] of [['matrix',2000],['water',1000]])reg.registerSubstance({id,revision:1,properties:{density:{value:density,status:'estimated',source:'synthetic'}},provenance:{kind:'test',source:'synthetic'}});
 const rows=[['body',[0,.5,0],[[2000,0,0],[0,0,0]]],['reservoir',[.1,.5,0],[[1000,0,0],[0,500,0]]],['segment',[0,.5,.1],[[2000,0,0],[0,0,0]]]];
 const cfg={materialModel:'condensed-rigid-v1',...(fuel?{fuelPolicy:[{sourceBodyId:'reservoir',constituent:1,phase:'liquid',potentialUJPerG:1000,recoverableUJPerG:600}]}:{}),...(policy?{metabolicPolicy:[{actorId:'agent',vitalRateUJPerS:1000000}]}:{}),matter:{registry:reg.snapshot(),materials:['matrix','water'].map(id=>({ref:{id,revision:1},latentUJPerG:null})),slots:rows.map(([id,positionM,grams])=>({id,kind:'bulk',positionM,grams,porosity:0,areaM2:1,capacityM3:1})),actors:[{id:'agent',positionM:[0,.5,0],reachM:1,forceN:100,gripN:100,gripFriction:.5,torqueNm:10,workUJ:100000}],heatUJ:1e9,gravityMps2:gravity,handlingUJPerG:10,excavationUJPerG:100,compactionPa:100},bodies:rows.map(([id])=>({id,shape:box(.05),velocityMps:z,angularMomentum:z,orientation:[1,0,0,0],friction:0,restitution:0})),supports:[],actorBindings:[{actorId:'agent',bodyId:'body'}],actorSegments:[{actorId:'agent',bodyId:'segment'}]};
 return pw.create(cfg);
}

 const world=fixture({fuel:true}),baseline=pw.checkpoint(world),config={actorIds:['agent'],sourceBodyIds:['reservoir']};
 const desc=describeEnergyConfiguration(provider,'world',baseline,config);assert.equal(desc.worldLedger.remainingPotentialUJ,500000);assert.equal(desc.worldLedger.workRemainingUJ,100000);
 const intake=(grams,src,dst)=>({kind:'intake',actor:'agent',from:'reservoir',to:'body',constituent:1,phase:'liquid',grams,sourceShape:box(src),targetShape:box(dst)});
 const advance={kind:'advance',durationS:.004,substeps:1,iterations:32,skinM:.001,wrenches:[{actor:'agent',forceN:[1,0,0],torqueNm:z}],contractions:[]};
 const goal={actorId:'agent',minFinalReserveUJ:150000,minActuationWorkUJ:1};
 const one={id:'one',goal,stages:[intake(100,.045,.055),advance]},two={id:'two',goal,stages:[intake(100,.045,.055),intake(100,.04,.06),advance]},idle={id:'idle',goal,stages:[advance]},fail={id:'fail',goal,stages:[intake(100,.045,.055),intake(500,.02,.08)]};
 const r=trialEnergyConversion(provider,'world',baseline,config,two);
 assert.equal(r.status,'goal-met-in-sandbox');assert.equal(r.metrics.potentialDebitedUJ,200000);assert.equal(r.metrics.workCreditedUJ,120000);assert.equal(r.metrics.unrecoveredUJ,80000);assert.equal(r.metrics.handlingWorkUJ,2000);assert.equal(r.metrics.vitalWorkUJ,4000);assert.ok(r.metrics.actuationWorkUJ>0);assert.equal(r.metrics.conversionRecoveryFraction,.6);
 assert.equal(r.final.worldLedger.remainingPotentialUJ,300000);assert.equal(r.final.worldLedger.workRemainingUJ,214000-r.metrics.actuationWorkUJ);assert.equal(r.final.worldLedger.heatUJ,r.initial.worldLedger.heatUJ);assert.equal(r.metrics.usefulOutputWorkJ,null);assert.equal(r.metrics.thermodynamicEfficiency,null);
 assert.deepEqual(pw.audit(pw.restore(r.checkpoint)).constituentG,pw.audit(world).constituentG);
 const comp=compareEnergyPrograms(provider,'world',baseline,config,[one,two,idle,fail]);
 assert.deepEqual(comp.trials[1],r);assert.equal(comp.trials[0].status,'goal-met-in-sandbox');assert.equal(comp.trials[2].status,'goal-unmet');assert.equal(comp.trials[3].status,'native-refused-partial-sandbox');assert.equal(comp.trials[3].journal.length,1);assert.equal(comp.trials[3].final.worldLedger.remainingPotentialUJ,400000);assert.equal(comp.selection,null);
 assert.deepEqual(verifyEnergyConversion(provider,'world',baseline,config,two,r),r);
 const bad=structuredClone(r);bad.metrics.unrecoveredUJ++;assert.throws(()=>verifyEnergyConversion(provider,'world',baseline,config,two,bad),/evidence mismatch/);
 assert.equal(exportEnergyEvidence(provider,'world',baseline,config,two,r).personalEvidence,false);
 assert.deepEqual(pw.checkpoint(world),baseline);assert.match(RELEASE_VERSION,/^1\.2\.0-alpha\.\d+$/);
});
