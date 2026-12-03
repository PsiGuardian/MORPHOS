import test from 'node:test';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
import {describeAutomaticStructure,trialAutomaticStructure,compareAutomaticStructures,observePhaseTransitions,trialConditionalComposition,verifyAutomaticStructure,verifyConditionalComposition,exportAutomaticEvidence,RELEASE_VERSION} from '../src/index.js';
test('AUT native: mirrored equilibria, perturbations, native fracture, phase thresholds and conditional program',{skip:!process.env.AUT_HYDROS_ROOT&&!process.env.REQUIRE_AUT},async()=>{
 assert.ok(process.env.AUT_HYDROS_ROOT,'native provider path required');
 const p=await import(pathToFileURL(resolve(process.env.AUT_HYDROS_ROOT,'index.js')).href);
 const node=(position,extra={})=>({position,mass:1,...extra});
 const config={nodes:[...[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0]].map(x=>node(x,{fixed:true})),node([0,0,.5])],bars:Array.from({length:4},(_,i)=>({a:i,b:4,young:100,area:1})),damping:2,maxStep:.001};
 const w=new p.HydrosStructure(config),base=w.snapshot(),saved=structuredClone(base);
 const sensor={nodeIndex:4,axisXYZ:[0,0,1],regions:[{id:'lower',minM:-.55,maxM:-.45},{id:'upper',minM:.45,maxM:.55}],forceToleranceN:1e-8,speedToleranceMps:1e-8};
 const stage={durationS:.2,maxStep:.001,maxSubsteps:512},plan={id:'rest',stages:[stage],residualToleranceJ:1e-6};
 assert.equal(describeAutomaticStructure(p,base,sensor).observation.nearRest,true);
 const initialCondition=z=>[{nodeIndex:4,displacementM:[0,0,z],velocityMps:[0,0,0]}];
 const alternatives=[{id:'upper',initialConditions:initialCondition(0)},{id:'lower',initialConditions:initialCondition(-1)},{id:'upper-perturbed',initialConditions:initialCondition(.01)},{id:'lower-perturbed',initialConditions:initialCondition(-1.01)}];
 const comp=compareAutomaticStructures(p,base,sensor,plan,alternatives);
 assert.equal(comp.multipleNearRestRegions,true);assert.equal(comp.multistabilityProven,false);
 assert.equal(comp.rows[0].result.final.coordinateM,.5);assert.equal(comp.rows[1].result.final.coordinateM,-.5);
 assert.ok(comp.rows.every(r=>r.result.status==='completed-native-experiment'));
 for(const [i,target] of [[2,.5],[3,-.5]]){const r=comp.rows[i].result;assert.ok(Math.abs(r.final.coordinateM-target)<Math.abs(r.initial.coordinateM-target));assert.ok(r.metrics.dampingLossJ>0);}
 const frac=new p.HydrosStructure({nodes:[node([0,0,0],{fixed:true}),node([1,0,0],{velocity:[1,0,0]})],bars:[{a:0,b:1,young:100,area:1,tensileLimit:5}],maxStep:.001});
 const fb=frac.snapshot(),fs={nodeIndex:1,axisXYZ:[1,0,0],regions:[{id:'initial',minM:.95,maxM:1.04},{id:'extended',minM:1.05,maxM:1.5}],forceToleranceN:1e-8,speedToleranceMps:1e-8},fp={id:'fracture',stages:[{durationS:.1,maxStep:.001,maxSubsteps:512},{durationS:.01,maxStep:.001,maxSubsteps:64}],residualToleranceJ:1e-4};
 const f=trialAutomaticStructure(p,fb,fs,fp);assert.equal(f.status,'completed-native-experiment');assert.equal(f.fractures.length,1);assert.ok(f.fractures[0].brokenAtS>0);assert.ok(f.metrics.fractureLossJ>0);assert.equal(f.final.massKg,2);assert.equal(f.final.bars[0].broken,true);assert.ok(f.transitions.some(t=>t.to==='extended'));
 assert.deepEqual(verifyAutomaticStructure(p,fb,fs,fp,f),f);
 const altered=structuredClone(f);altered.fractures[0].brokenAtS++;assert.throws(()=>verifyAutomaticStructure(p,fb,fs,fp,altered),/evidence mismatch/);
 const fail=trialAutomaticStructure(p,fb,fs,{...fp,stages:[fp.stages[0],{durationS:.1,maxStep:.001,maxSubsteps:1}]});assert.equal(fail.status,'native-refused-partial-sandbox');assert.equal(fail.journal.length,1);
 const material={meltingK:200,boilingK:400,cpSolidJKgK:1000,cpLiquidJKgK:2000,cpVapourJKgK:1500,fusionJkg:100000,vaporizationJkg:500000};
 const phase={kind:'phase-storage',initial:{massG:1000,enthalpyJ:200000,material},heatStepsJ:[50000,250000,450000,-750000],residualToleranceJ:1e-8};
 const ph=observePhaseTransitions(p,phase);assert.deepEqual(ph.states.map(s=>s.phase),['solid','solid+liquid','liquid','liquid+vapour','solid']);assert.equal(ph.transitions.length,4);assert.equal(ph.cycleStateRestored,true);assert.equal(ph.autonomousCycle,false);
 const {HydrosMaterials,cinematicaPhysicalWorldPort:v}=p;
 const reg=new HydrosMaterials();for(const [id,density] of [['soil',2000],['water',1000],['rock',2000]])reg.registerSubstance({id,revision:1,properties:{density:{value:density,status:'estimated',source:'synthetic'}},provenance:{kind:'test',source:'synthetic'}});
const z=[0,0,0],q=[1,0,0,0],b=id=>({id,velocityMps:z,angularMomentum:z,orientation:q,shape:{kind:'box',halfM:[.05,.05,.05]},friction:.5,restitution:0});
const s=(id,kind,positionM,grams,porosity=0)=>({id,kind,positionM,grams,porosity,areaM2:1,capacityM3:1});
const cfg=g=>({matter:{registry:reg.snapshot(),materials:['soil','water','rock'].map(id=>({ref:{id,revision:1},latentUJPerG:id==='water'?2000000000:null})),slots:[s('soil','bed',[-1,0,0],[[10000,0,0],z,z],.5),s('water','vessel',[-1,0,0],[z,[0,10000,0],z]),s('mix','bulk',[0,0,0],[z,z,z],.3),s('joint','bulk',[0,.1,0],[z,z,z],.3),s('a','bulk',[-.5,.05,0],[z,z,[2000,0,0]]),s('b','bulk',[.5,.05,0],[z,z,[2000,0,0]])],actors:[{id:'agent',positionM:[0,0,0],reachM:2,forceN:1000,gripN:2000,gripFriction:.5,torqueNm:100,workUJ:1e10}],heatUJ:1e13,gravityMps2:g,handlingUJPerG:10,excavationUJPerG:100,compactionPa:100},bodies:[b('a'),b('b')],supports:[{...b('floor'),positionM:[0,-.05,0],massKg:1,shape:{kind:'box',halfM:[2,.05,2]}}]});

 const c=cfg(0);c.supports=[];c.matter.slots.find(x=>x.id==='a').positionM=[0,.1,0];c.matter.slots.find(x=>x.id==='b').positionM=[0,0,0];c.matter.actors[0].positionM=[0,.1,0];c.actorBindings=[{actorId:'agent',bodyId:'a'}];
 const world=v.create(c),baseline=v.checkpoint(world),goal={kind:'body-at',bodyId:'b',positionM:[0,.0001,0],toleranceM:.00005};
 const program={version:1,id:'aut-grip',expectedRevision:0,maxDurationS:.1,maxCommands:16,maxTransitions:40,budgets:[{actorId:'agent',maxWorkUJ:100000}],entry:'contact',nodes:[
 {id:'contact',kind:'branch',condition:{kind:'contact',a:'a',b:'b',minPoints:3,maxDepthM:.0001},yes:'grip',no:'fail'},
 {id:'grip',kind:'primitive',primitive:{kind:'contact-grip',actor:'agent',manipulatorBody:'a',body:'b',group:'aut-hold',points:4,preloadN:100,maxForceN:100,maxTorqueNm:10,releaseDistanceM:.02},witnesses:[{kind:'grip-active',group:'aut-hold'}],next:'check'},
 {id:'check',kind:'branch',condition:goal,yes:'release',no:'correct'},
 {id:'correct',kind:'primitive',primitive:{kind:'correct-position',actor:'agent',bodyId:'b',positionM:goal.positionM,kpNPerM:100000,kdNsPerM:0,maxForceN:10,durationS:.005,substeps:4,iterations:48,skinM:.001},witnesses:[{kind:'grip-active',group:'aut-hold'}],next:'check'},
 {id:'release',kind:'native',command:{kind:'release-constraint',actor:'agent',group:'aut-hold'},next:'done'},
 {id:'done',kind:'finish',conditions:[goal,{kind:'grip-released',group:'aut-hold'}]},
 {id:'fail',kind:'finish',conditions:[{kind:'body-present',bodyId:'never'}]}]};
 const r=trialConditionalComposition(p,'world',baseline,program);assert.equal(r.status,'native-prepared');assert.ok(r.branchVisits.filter(x=>x.nodeId==='check').length>=3);assert.ok(r.branchVisits.some(x=>x.nodeId==='check'&&!x.observed.passed));assert.ok(r.branchVisits.some(x=>x.nodeId==='check'&&x.observed.passed));assert.ok(r.workUJ>0);
 const refused=trialConditionalComposition(p,'world',baseline,{...program,maxCommands:1});assert.equal(refused.status,'native-refused');assert.equal(refused.workUJ,null);assert.deepEqual(refused.checkpoint,baseline);
 assert.deepEqual(verifyConditionalComposition(p,'world',baseline,program,r),r);assert.equal(exportAutomaticEvidence(p,{kind:'conditional',worldId:'world',baseline,plan:program},r).personalEvidence,false);
 assert.deepEqual(v.checkpoint(world),baseline);assert.deepEqual(w.snapshot(),saved);assert.match(RELEASE_VERSION,/^1\.2\.0-alpha\.\d+$/);
});
