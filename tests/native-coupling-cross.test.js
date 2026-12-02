import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {snapshotCoupledHuman,restoreCoupledHuman} from '../adapters/coupling/human-identity.js';
test('native cross-framework ZETA VITA -> COUPLING projection -> MORPHOS snapshot',async t=>{
 if(!process.env.ZETA_ROOT||!process.env.COUPLING_ROOT){if(process.env.REQUIRE_COUPLING==='1')throw Error('Native roots required');t.skip('ZETA_ROOT/COUPLING_ROOT not configured');return;}
 const load=(root,path)=>import(pathToFileURL(resolve(root,path)).href);
 const {vitaView}=await load(process.env.ZETA_ROOT,'src/vita.js'),{project}=await load(process.env.COUPLING_ROOT,'src/projection.js');
 const native={id:27,cell:0,age:30,maxAge:null,action:'rest',parent:null,energy:70,vita:{sex:'female',health:80,hydration:60,rest:65,satiety:70,parents:[],gestation:{conceived:10,due:28,father:28,paternalTraits:{curiosity:.5,sociability:.7}}}};
 const observation={worldId:'world:test',tick:19,grid:{width:2,height:2},agents:[{id:native.id,cell:native.cell,age:native.age,action:native.action,parent:native.parent,vita:vitaView(native)}]};
 const p=project(observation),e=snapshotCoupledHuman(p.actors[0],{tick:p.tick,visualAlgorithm:2,action:{action:'idle'},lod:'far'}),f=restoreCoupledHuman(e,{worldId:p.worldId});
 assert.equal(f.profile.identity.native.growth,1);assert.equal(f.profile.physiognomia.gestationProgress,.5);assert.equal(f.profile.physiognomia.native.energy,70);assert.ok(f.frame.instances.some(i=>i.partId==='physiognomia-gestation'));assert.deepEqual(f,restoreCoupledHuman(JSON.parse(JSON.stringify(e))));
});
