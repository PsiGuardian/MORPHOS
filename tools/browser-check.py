"""Optional audit; requires Python playwright and system chromium. Core has no dependencies."""
import json, os, pathlib, subprocess, time, urllib.request
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]; out=root/'results'; port=18742
server=subprocess.Popen(['node','tools/server.js'],cwd=root,env={**os.environ,'PORT':str(port)},stdout=subprocess.DEVNULL)
try:
    for i in range(50):
        try: urllib.request.urlopen(f'http://127.0.0.1:{port}/',timeout=.3).close();break
        except OSError: time.sleep(.1)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
        page=browser.new_page(viewport={'width':1360,'height':1000});errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{port}/');page.wait_for_function("document.querySelector('#stats').textContent.includes('candidate')",timeout=15000)
        assert page.locator('#error').inner_text()==''
        pixels=page.evaluate('''()=>{const c=document.querySelector('canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let opaque=0,clear=0;for(let i=3;i<d.length;i+=4){if(d[i])opaque++;else clear++;}return {opaque,clear}}''');assert pixels['opaque']>1000 and pixels['clear']>1000
        initial=page.locator('#canvas').evaluate('(c)=>c.toDataURL()');page.locator('#pose').fill('65');assert initial!=page.locator('#canvas').evaluate('(c)=>c.toDataURL()');page.locator('#az').fill('-95');assert page.locator('#error').inner_text()==''
        page.locator('#body').uncheck();assert page.locator('#error').inner_text()=='';page.locator('#body').check();page.locator('#lang').select_option('en');assert 'Procedural' in page.locator('#subtitle').inner_text();page.locator('#lang').select_option('fr')
        original=page.locator('#design').input_value();page.locator('#design').fill('{');page.locator('#compile').click();assert page.locator('#error').inner_text();page.locator('#design').fill(original);page.locator('#compile').click();assert page.locator('#error').inner_text()==''
        page.locator('#color').fill('#2277aa');assert page.locator('#error').inner_text()=='';assert json.loads(page.locator('#design').input_value())['revision']==2
        with page.expect_download() as download: page.locator('#export').click()
        obj=json.loads(pathlib.Path(download.value.path()).read_text());assert obj['design']['revision']==2
        with page.expect_download() as download: page.locator('#png').click()
        assert pathlib.Path(download.value.path()).read_bytes()[:8]==b'\x89PNG\r\n\x1a\n'
        page.locator('#reset').click();page.locator('#az').fill('28');page.locator('#pose').fill('15');page.screenshot(path=str(out/'lab-desktop.png'),full_page=True)
        page.set_viewport_size({'width':390,'height':844});page.screenshot(path=str(out/'lab-mobile.png'),full_page=True);assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        timings=page.evaluate('''async()=>{const {registry,novel}=await import('/examples/fixtures.js'),{compileShape}=await import('/src/index.js'),{renderFrame}=await import('/adapters/canvas/preview.js');const scene=compileShape(novel(),registry()),canvas=document.createElement('canvas');canvas.width=canvas.height=128;const view={azimuth:.4,elevation:.2};let results=[];for(const count of [12,100,500]){let times=[],start=performance.now();for(let i=0;i<count;i++){let t=performance.now();renderFrame(scene,view,canvas);canvas.getContext('2d').getImageData(0,0,1,1);times.push(performance.now()-t);}let elapsed=performance.now()-start;times.sort((a,b)=>a-b);results.push({count,elapsedMs:elapsed,p50Ms:times[Math.ceil(count*.5)-1],p95Ms:times[Math.ceil(count*.95)-1],resolution:128});}return results;}''')
        assert not errors,errors
        (out/'browser.json').write_text(json.dumps({'status':'passed','browser':browser.version,'pixels':pixels,'checks':['initialization','alpha','pose','azimuth','body toggle','FR/EN','invalid JSON','runtime material revision','JSON export','PNG export','mobile viewport'],'projection':timings,'limitations':'CPU sequential preview of one object, 128px, readback of one pixel; not ARKHÉ agents or GPU benchmark'},indent=2)+'\n');browser.close()
finally:
    server.terminate();server.wait(timeout=5)
