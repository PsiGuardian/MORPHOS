import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createServer} from 'node:http';
import {readFile,mkdtemp,rm,mkdir,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
const root=fileURLToPath(new URL('../',import.meta.url));
const browser=[process.env.CHROME_BIN,'/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium','/usr/bin/chromium-browser'].find(x=>x&&existsSync(x));
async function eventually(fn,label){for(let i=0;i<300;i++){try{const v=await fn();if(v)return v;}catch{}await delay(100);}throw Error('Browser timeout: '+label);}
function connect(url){
 return new Promise((ok,fail)=>{
  const ws=new WebSocket(url),pending=new Map();let seq=0;
  ws.addEventListener('open',()=>ok({close:()=>ws.close(),call(method,params={}){return new Promise((resolve,reject)=>{const id=++seq,timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method));},10000);pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}));});}}),{once:true});
  ws.addEventListener('error',()=>fail(Error('CDP connection failed')),{once:true});
  ws.addEventListener('message',e=>{const m=JSON.parse(e.data),p=pending.get(m.id);if(!p)return;pending.delete(m.id);clearTimeout(p.timer);if(m.error)p.reject(Error(m.error.message));else p.resolve(m.result);});
 });
}
test('IMAGO3D real browser desktop and emulated mobile screenshots',{timeout:150000},async t=>{
 if(!browser){if(process.env.REQUIRE_BROWSER==='1')throw Error('Required browser unavailable');t.skip('Chromium/Chrome unavailable');return;}
 const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.glb':'model/gltf-binary'};
 const server=createServer(async(req,res)=>{try{const p=new URL(req.url,'http://localhost').pathname;let file;
 if(p.startsWith('/arkhe/')&&process.env.ARKHE_ROOT){assert.match(p,/^\/arkhe\/(vendor\/three|assets\/models)\/[A-Za-z0-9_./-]+$/);const base=resolve(process.env.ARKHE_ROOT,'web');file=resolve(base,p.slice(7));assert.ok(file.startsWith(base+'/'));}
 else{assert.match(p,/^\/(src|examples)\/[A-Za-z0-9_./-]+$/);file=resolve(root,'.'+p);assert.ok(file.startsWith(root));}const data=await readFile(file);res.writeHead(200,{'Content-Type':types[extname(file)]??'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end();}});
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
 const dir=await mkdtemp(join(tmpdir(),'morphos-cdp-'));let child,cdp,stderr='',spawnError=null;
 try{
  child=spawn(browser,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--user-data-dir='+dir,'about:blank'],{stdio:['ignore','ignore','pipe']});
  child.on('error',e=>{spawnError=e;});child.stderr.on('data',d=>{stderr=(stderr+d.toString()).slice(-8000);});
  const port=await eventually(async()=>{const n=Number((await readFile(join(dir,'DevToolsActivePort'),'utf8')).split('\n')[0]);return n>0?n:null;},'debug port');
  const target=await eventually(async()=>{const a=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();return a.find(x=>x.type==='page'&&x.webSocketDebuggerUrl);},'page target');
  cdp=await connect(target.webSocketDebuggerUrl);await cdp.call('Page.enable');
  const evalJs=async expression=>(await cdp.call('Runtime.evaluate',{expression,returnByValue:true})).result.value;
  for(const [name,width,height,mobile,lod,transition,vestis] of [['desktop',1280,800,false,'near'],['mobile',390,844,true,'far'],['mobile-mid',390,844,true,'mid'],['mobile-lod-blend',390,844,true,'near','far'],['vestis-desktop',1280,800,false,'near',null,true],['vestis-mobile',390,844,true,'near',null,true]]){
   await cdp.call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile,screenWidth:width,screenHeight:height});
   const url='http://127.0.0.1:'+server.address().port+'/examples/imago3d/index.html?smoke=1&lod='+lod+(transition?'&transition='+transition+'&mix=0.5':'')+(vestis?'&vestis=1':'');
   await cdp.call('Page.navigate',{url});
   const marker=await eventually(async()=>await evalJs("location.search.includes('lod="+lod+"')&&location.search.includes('vestis=1')==="+Boolean(vestis)+"&&document.querySelector('#status')?.dataset.lod==='"+lod+"'&&document.querySelector('#status')?.dataset.viewport==='"+width+"'&&document.querySelector('#status')?.dataset.smoke?({...document.querySelector('#status').dataset}):null"),'render '+name);
   t.diagnostic(JSON.stringify({name,width,height,mobile,lod,marker}));assert.equal(marker.smoke,'pass');assert.equal(marker.lod,lod);assert.equal(Number(marker.viewport),width);assert.equal(marker.error,'0');assert.equal(marker.fits,'true');assert.equal(marker.projection,'packed');if(transition){assert.equal(marker.transition,lod+':'+transition);assert.equal(marker.fraction,'0.5');assert.equal(marker.meshLevels,'far,near');}else assert.equal(marker.meshLevels,lod);if(vestis){assert.equal(marker.vestis,'candidate');assert.equal(Number(marker.seamVertices),64);assert.ok(Number(marker.textilePixels)>100);}else assert.equal(marker.vestis,'off');
   if(process.env.MORPHOS_SCREENSHOTS){await mkdir(process.env.MORPHOS_SCREENSHOTS,{recursive:true});const shot=await cdp.call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await writeFile(join(process.env.MORPHOS_SCREENSHOTS,name+'.png'),Buffer.from(shot.data,'base64'));}
  }
  if(process.env.ARKHE_ROOT){
   for(const [name,width,height,mobile,pose,morphology] of [['animals-desktop',1280,800,false,'active'],['animals-mobile',390,844,true,'rest'],['animals-morphology-desktop',1280,800,false,'active',true],['animals-morphology-mobile',390,844,true,'rest',true]]){
    await cdp.call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile,screenWidth:width,screenHeight:height});
    await cdp.call('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/examples/natura3d/index.html?pose='+pose+(morphology?'&morphology=2':'')});
    const marker=await eventually(async()=>await evalJs("location.pathname.includes('natura3d')&&location.search.includes('morphology=2')==="+Boolean(morphology)+"&&document.querySelector('#status')?.dataset.pose==='"+pose+"'&&document.querySelector('#status')?.dataset.smoke?({...document.querySelector('#status').dataset}):null"),'render '+name);
    t.diagnostic(JSON.stringify({name,width,height,marker}));assert.equal(marker.smoke,'pass',JSON.stringify(marker));assert.equal(Number(marker.viewport),width);assert.equal(marker.error,'0');assert.equal(marker.fits,'true');
    const metrics=JSON.parse(marker.metrics);assert.equal(metrics.length,4);assert.ok(metrics.every(m=>m.foreground>500));assert.ok(metrics[0].brown>200);assert.equal(marker.morphology,morphology?'2':'1');if(morphology){assert.ok(metrics.every(m=>m.changedVertices>0&&m.bodyMeshes>0));assert.equal(metrics[0].gestationModel,'stylized-mammal-envelope');assert.equal(metrics[2].gestationModel,'metadata-only');assert.ok(metrics[1].rootScale<.7);}
    if(process.env.MORPHOS_SCREENSHOTS){const shot=await cdp.call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await writeFile(join(process.env.MORPHOS_SCREENSHOTS,name+'.png'),Buffer.from(shot.data,'base64'));}
   }
  }
 }catch(e){t.diagnostic('Chromium exit='+child?.exitCode+' spawnError='+String(spawnError)+' stderr='+stderr);throw e;}finally{cdp?.close();if(child&&child.exitCode===null){child.kill('SIGTERM');await Promise.race([new Promise(ok=>child.once('exit',ok)),delay(2000)]);if(child.exitCode===null)child.kill('SIGKILL');}server.closeAllConnections();await new Promise(ok=>server.close(ok));await rm(dir,{recursive:true,force:true,maxRetries:3});}
});
