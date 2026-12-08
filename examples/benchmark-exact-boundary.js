import {performance} from 'node:perf_hooks';
import assert from 'node:assert/strict';
import {admitExactConvexCell as admit,buildExactBoundary as boundary,projectExactBoundary as project} from '../src/geometry/exact-convex.js';
const cube=(id,o)=>({version:1,id,materialRef:{id:'stone',revision:1},vertices:[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]].map(v=>v.map((x,i)=>o[i]+x)),faces:[[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]]});
const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)];
for(const n of [16,32,64]){
 const hs=Array.from({length:n},(_,i)=>admit(cube('c'+i,[i,0,0]))),prior=boundary(hs),next=hs.map((h,i)=>i===n-1?admit(cube('c'+i,[i,.25,0])):h),local=()=>boundary(next,prior),full=()=>boundary(next),reference=()=>boundary(next,null,{reference:true});
 const a=local(),b=full(),c=reference();assert.deepEqual(a.faces,b.faces);assert.deepEqual(a.faces,c.faces);assert.deepEqual(a.exactVolumeM3,{n:BigInt(n),d:1n});assert.deepEqual(a.topology,b.topology);const m=project(a,{maxErrorM:1e-6});assert.deepEqual(m,project(b,{maxErrorM:1e-6}));
 const projection=()=>project(a,{maxErrorM:1e-6}),runs=[local,full,reference,projection],samples=runs.map(()=>[]);for(let i=0;i<2;i++)for(const f of runs)f();for(let i=0;i<7;i++)for(let j=0;j<runs.length;j++){const k=(i+j)%runs.length,t=performance.now();runs[k]();samples[k].push(performance.now()-t);}
 console.log(JSON.stringify({n,localMs:median(samples[0]),fullMs:median(samples[1]),referenceMs:median(samples[2]),projectionMs:median(samples[3]),recomputed:a.work.recomputed,stitched:a.work.stitched,pairs:a.work.candidatePairs,bvhVisited:a.work.comparisons,bvhRebuilt:a.work.bvhRebuilt,deltaOwners:a.delta.owners.length,deltaBytes:Buffer.byteLength(JSON.stringify(a.delta)),fullBytes:Buffer.byteLength(JSON.stringify(b.delta)),triangles:m.indices.length/3,volume:n}));
}
