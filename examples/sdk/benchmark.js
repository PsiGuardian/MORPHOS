import {performance} from 'node:perf_hooks';
import {writeFileSync,mkdirSync} from 'node:fs';
import {cpus} from 'node:os';
import {localMorphos} from '../../src/index.js';
import {nodeMorphos} from '../../adapters/worker/node.js';
import {human,equipment} from '../corpus/fixtures.js';
const f=human(),c=localMorphos(),w=nodeMorphos(),rows=[];for(const record of f.registry.snapshot())await c.call('registerMaterial',{record});await w.client.call('restore',{snapshot:await c.call('snapshot')});
const args=i=>({profile:f.profile,designs:f.designs,equipment:equipment(),pose:{action:'walk',phase:(i%4)/4},view:{azimuth:45*(i%4),elevation:15,resolution:128}});
try{for(const [transport,client] of [['local',c],['worker',w.client]])for(const count of [12,100,500]){await client.call('clearCache');const start=performance.now(),times=[];for(let i=0;i<count;i++){const t=performance.now();await client.call('renderAppearance',args(i));times.push(performance.now()-t);}const cold=performance.now()-start,stats=await client.call('cacheStats');const warmStart=performance.now();for(let i=0;i<count;i++)await client.call('renderAppearance',args(i));rows.push({transport,count,coldMs:cold,warmMs:performance.now()-warmStart,medianMs:times.sort((a,b)=>a-b)[Math.floor(count/2)],cacheBytes:stats.bytes,entries:stats.entries});}}finally{w.close();}
const result={node:process.version,cpu:cpus()[0].model,resolution:128,distinctViews:4,scope:'sequential calls, one repeated appearance; worker started before measurement; not game FPS',rows};mkdirSync(new URL('../../results/integration/',import.meta.url),{recursive:true});writeFileSync(new URL('../../results/integration/benchmark.json',import.meta.url),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
