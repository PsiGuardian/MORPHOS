import {performance} from 'node:perf_hooks';
import {humanIdentityProfile,humanActionPose,human3DInstances,createHuman3DBatch} from '../../src/index.js';
const median=a=>[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)];
for(const population of [100,1000,5000]){
 const profiles=Array.from({length:population},(_,agentId)=>humanIdentityProfile({agentId,sex:agentId%2?'female':'male',stage:'adult',growth:1,visualAlgorithm:2}));
 const frames=Array.from({length:4},(_,j)=>profiles.map((p,agentId)=>({agentId,pose:humanActionPose(p,{action:'walk',distance:j*.13+(agentId%11)*.03})})));
 const start=performance.now(),batch=createHuman3DBatch(profiles.map((profile,agentId)=>({profile,agentId,lod:'far'}))),compileMs=performance.now()-start;
 let checksum=0;const reference=s=>{const out=profiles.map((p,i)=>human3DInstances(p,s[i].pose,{lod:'far'}));checksum+=out.at(-1).instances[0].matrix[7];return out;},packed=s=>{const out=batch.write(s);checksum+=out.buffer[out.descriptors.at(-1).offset+7];return out;};
 reference(frames[0]);packed(frames[0]);reference(frames[1]);packed(frames[1]);
 const old=[],fast=[];for(let i=0;i<8;i++){const s=frames[i%4];for(const [fn,arr] of (i%2?[[packed,fast],[reference,old]]:[[reference,old],[packed,fast]])){const t=performance.now();fn(s);arr.push(performance.now()-t);}}
 const referenceMs=median(old),packedMs=median(fast);
 console.log(JSON.stringify({scenario:'all actors reposed, precomputed poses, matrices and sockets, far 3D',population,compileMs,referenceMs,packedMs,speedup:referenceMs/packedMs,matrixCount:batch.matrixCount,outputDoubleBufferBytes:batch.bufferBytes,referenceSamplesMs:old,packedSamplesMs:fast,checksum,node:process.version}));
}
