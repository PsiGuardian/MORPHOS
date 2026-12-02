import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createServer} from 'node:http';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const run=promisify(execFile),root=fileURLToPath(new URL('../',import.meta.url));
const browser=[process.env.CHROME_BIN,'/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium','/usr/bin/chromium-browser'].find(x=>x&&existsSync(x));
test('IMAGO3D browser WebGL2 desktop and narrow viewport smoke',{timeout:90000},async t=>{
 if(!browser){if(process.env.REQUIRE_BROWSER==='1')throw Error('Required browser unavailable');t.skip('Chromium/Chrome unavailable');return;}
 const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css'};
 const server=createServer(async(req,res)=>{try{const p=new URL(req.url,'http://localhost').pathname;assert.match(p,/^\/(src|examples)\/[A-Za-z0-9_./-]+$/);const file=resolve(root,'.'+p);assert.ok(file.startsWith(root));const data=await readFile(file);res.writeHead(200,{'Content-Type':types[extname(file)]??'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end();}});
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
 const dir=await mkdtemp(join(tmpdir(),'morphos-chrome-'));
 try{for(const [size,lod] of [['1280,800','near'],['390,844','far']]){
  const url='http://127.0.0.1:'+server.address().port+'/examples/imago3d/index.html?smoke=1&lod='+lod;
  const {stdout}=await run(browser,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-first-run','--no-default-browser-check','--user-data-dir='+join(dir,lod),'--window-size='+size,'--virtual-time-budget=3000','--dump-dom',url],{timeout:40000,maxBuffer:2*1024*1024});
  const marker=stdout.match(/<p id="status"[^>]*>/)?.[0]??'';t.diagnostic(JSON.stringify({requestedWindow:size,lod,marker}));assert.match(marker,/data-smoke="pass"/);assert.ok(marker.includes('data-lod="'+lod+'"'),marker);
 }}finally{await new Promise(ok=>server.close(ok));await rm(dir,{recursive:true,force:true});}
});
