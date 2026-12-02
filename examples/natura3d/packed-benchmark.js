import {performance} from 'node:perf_hooks';
import {animalNodeRotations,createAnimalPoseBatch} from '../../src/index.js';
const species=['mammoth','wolf','bird','fish'],median=x=>[...x].sort((a,b)=>a-b)[Math.floor(x.length/2)];
for(const population of [100,1000,5000]){
 const entries=Array.from({length:population},(_,i)=>({id:'w:animal:'+(i+1),agentId:i+1,species:species[i%4]})),samples=entries.map((e,i)=>({id:e.id,pose:{action:'move',moving:true,meters:i*.03,time:.7,localized:true,airborne:true}}));
 const t=performance.now(),batch=createAnimalPoseBatch(entries),compileMs=performance.now()-t;
 let witness=0;const legacy=()=>{const out=entries.map((e,i)=>animalNodeRotations({...samples[i].pose,id:e.agentId,species:e.species}));witness+=Object.values(out[0])[0][0];return out;},packed=()=>{const out=batch.write(samples);witness+=out.buffer[0];return out;};
 for(let i=0;i<5;i++){legacy();packed();}
 const old=[],fast=[];for(let i=0;i<20;i++)for(const [fn,arr] of (i%2?[[packed,fast],[legacy,old]]:[[legacy,old],[packed,fast]])){const t=performance.now();fn();arr.push(performance.now()-t);}
 const referenceMs=median(old),packedMs=median(fast);console.log(JSON.stringify({scenario:'animal Euler rotations only, fixed roster',population,compileMs,referenceMs,packedMs,speedup:referenceMs/packedMs,outputDoubleBufferBytes:batch.bufferBytes,node:process.version,witness}));
}
