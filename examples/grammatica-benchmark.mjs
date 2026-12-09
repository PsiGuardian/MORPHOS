import {performance} from 'node:perf_hooks';
import {generateShell,demoRegistry} from './grammatica-shell.mjs';
import {compileShape} from '../src/geometry/compiler.js';
const registry=demoRegistry(),N=866,rows=[];
const options=i=>({designId:'synthetic-'+i,seed:i,widthM:3+(i%24)*.4,heightM:2.2+(i%8)*.25,depthM:3+(i%13)*.5});
for(let i=0;i<32;i++)compileShape(generateShell(options(i)).design,registry);
const before=process.memoryUsage();
let triangles=0,solids=0,visits=0,volumes=0;
for(let i=0;i<N;i++){
 const a=performance.now(),g=generateShell(options(i)),b=performance.now(),c=compileShape(g.design,registry),d=performance.now();
 rows.push([b-a,d-b]);triangles+=c.triangles;solids+=g.partition.solidCount;visits+=g.lineage.length;volumes+=g.partition.residualM3;
}
const stats=i=>{const a=rows.map(r=>r[i]).sort((a,b)=>a-b);return {totalMs:a.reduce((s,v)=>s+v,0),medianMs:a[Math.floor(N*.5)],p95Ms:a[Math.floor(N*.95)]};};
console.log(JSON.stringify({scenario:'866 synthetic rectilinear shells, sequential; not Passa',node:process.version,N,grammar:stats(0),nativeCompiler:stats(1),triangles,solids,visits,volumeResidualSumM3:volumes,memoryBefore:before,memoryAfter:process.memoryUsage()},null,2));
