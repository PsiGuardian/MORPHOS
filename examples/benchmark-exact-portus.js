import {performance} from 'node:perf_hooks';
import assert from 'node:assert/strict';
import {admitExactConvexCell,splitExactConvexCell,diagnoseExactConvexCell} from '../src/geometry/exact-convex.js';
import {splitConvexCell} from '../src/form/convex-cells.js';
const c={version:1,id:'a',materialRef:{id:'stone',revision:1},vertices:[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]],faces:[[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]]},h=admitExactConvexCell(c);
const cuts=Array.from({length:24},(_,i)=>({normal:[1,2+i%4,3],offsetM:.5+i%6*.25}));
const native=()=>cuts.map(p=>splitConvexCell(c,p)),exact=()=>cuts.map(p=>splitExactConvexCell(h,p));
const a=native(),b=exact();let admitted=0,rejected=0,maxPlanarityM=0;for(let i=0;i<cuts.length;i++){assert.deepEqual(b[i].afterM3,{n:1n,d:1n});assert.ok(Math.abs(a[i].afterM3-1)<1e-8);for(const cell of [a[i].negative,a[i].positive]){const d=diagnoseExactConvexCell(cell);if(d.admission==='admitted')admitted++;else rejected++;maxPlanarityM=Math.max(maxPlanarityM,Math.sqrt(Number(d.maxPlanaritySquaredM2.n)/Number(d.maxPlanaritySquaredM2.d)));}}
const time=fn=>{const t=performance.now();assert.equal(fn().length,cuts.length);return performance.now()-t;};for(let i=0;i<3;i++){time(native);time(exact);}const x=[],y=[];for(let i=0;i<9;i++){if(i%2){y.push(time(exact));x.push(time(native));}else{x.push(time(native));y.push(time(exact));}}const median=v=>v.sort((a,b)=>a-b)[4];console.log(JSON.stringify({cuts:cuts.length,nativeMs:median(x),exactMs:median(y),nativeCellsAdmitted:admitted,nativeCellsRejected:rejected,maxPlanarityM}));
