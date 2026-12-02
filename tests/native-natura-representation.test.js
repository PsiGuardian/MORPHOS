import test from 'node:test';import assert from 'node:assert/strict';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import {RepresentationPopulation} from '../src/index.js';
test('NATURA morphology v2 consumes native ZETA/COUPLING growth, gestation, lifecycle and restore',async t=>{
 const z=process.env.NATURA_ZETA_ROOT,c=process.env.NATURA_COUPLING_ROOT;if(!z||!c){if(process.env.REQUIRE_NATURA==='1')throw Error('native roots required');t.skip('native roots absent');return;}
 const load=(root,file)=>import(pathToFileURL(resolve(root,file)).href);
 const {ZetaClient,createSessionProtocol}=await load(z,'src/sdk.js'),{RepresentationFeed}=await load(c,'src/representation-feed.mjs');
 const protocol=createSessionProtocol(),client=new ZetaClient(async x=>protocol(x),{prefix:'natura-cross'});
 await client.call('init',{worldId:'interop',config:{biology:'vita-v1',fauna:'fauna-v1',seed:27,width:3,height:3,initialPopulation:24,maxPopulation:80,maxTicks:2048}});
 const population=new RepresentationPopulation({worldId:'interop',visualAlgorithm:2,animalVisualAlgorithm:2,lod:'far'}),feed=new RepresentationFeed(client,{projection:population});
 let packet=await feed.observe(),pregnancy=false,juvenile=false;assert.equal(packet.view.organisms.filter(r=>r.kind==='animal').length,21);
 for(let i=0;i<200;i++){
  for(const r of packet.view.organisms.filter(r=>r.kind==='animal')){
   const p=population.get(r.id);assert.equal(p.geometry.nativeGrowth,r.growth);assert.equal(p.geometry.visual.gestation.progress,r.gestation===null?null:r.gestation.active?r.gestation.progress:0);assert.equal(p.native.body.action,r.body.action);assert.equal(p.poseStatus,'neutral-visual-reference-not-execution');
   if(r.gestation?.active&&r.gestation.progress>0)pregnancy=true;
   if(r.growth<1){juvenile=true;assert.ok(p.geometry.rootScale<1.03);}
  }
  if(pregnancy&&juvenile)break;await client.call('step',{n:1});packet=await feed.observe();
 }
 assert.ok(pregnancy&&juvenile,'native pregnancy and birth not reached');
 const saved=await client.call('exportSave'),before=packet.view.organisms.map(r=>population.get(r.id));await client.call('step',{n:1});await feed.observe();await client.call('replaySave',{save:saved});await feed.reset();const replay=await feed.observe();assert.deepEqual(replay.geometry.upsert,before);
});
