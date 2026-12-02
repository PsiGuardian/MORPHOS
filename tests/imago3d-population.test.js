import test from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {humanIdentityProfile,humanActionPose,human3DInstances,humanUnitMesh} from '../src/index.js';
test('IMAGO3D population CPU smoke benchmark',t=>{for(const count of [100,1000,5000]){const start=performance.now(),keys=new Set();let instances=0;for(let i=0;i<count;i++){const p=humanIdentityProfile({agentId:i,sex:i%2?'male':'female',stage:'adult',growth:1,visualAlgorithm:2});const scene=human3DInstances(p,humanActionPose(p,{action:'walk',distance:i*.01}),{lod:'far'});instances+=scene.instances.length;for(const x of scene.instances){keys.add(x.meshKey);assert.ok(x.matrix.every(Number.isFinite));}}assert.ok(keys.size<=3);assert.ok(instances>count);t.diagnostic(JSON.stringify({population:count,instances,meshKeys:keys.size,elapsedMs:Math.round((performance.now()-start)*100)/100,scope:'CPU geometry descriptors only'}));}});
