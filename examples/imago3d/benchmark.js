import {performance} from 'node:perf_hooks';
import {humanIdentityProfile,humanActionPose,human3DInstances,humanUnitMesh} from '../../src/index.js';
for(const count of [100,1000,5000]){
 const start=performance.now();let instances=0;const keys=new Set();
 for(let i=0;i<count;i++){const p=humanIdentityProfile({agentId:i,sex:i%2?'male':'female',stage:'adult',growth:1,visualAlgorithm:2});const b=human3DInstances(p,humanActionPose(p,{action:'walk',distance:i*.01}),{lod:'far'});instances+=b.instances.length;for(const x of b.instances)keys.add(x.meshKey);}
 console.log(JSON.stringify({count,instances,sharedMeshKeys:keys.size,elapsedMs:performance.now()-start,scope:'CPU descriptor generation; not GPU FPS'}));
}
