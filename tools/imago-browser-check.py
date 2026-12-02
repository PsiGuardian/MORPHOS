"""Optional Playwright audit. Does not install browser dependencies."""
import os, pathlib, subprocess, time, urllib.request, json
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]; out=root/'results/imago';port=18743
server=subprocess.Popen(['node','tools/server.js'],cwd=root,env={**os.environ,'PORT':str(port)},stdout=subprocess.DEVNULL)
try:
    for _ in range(50):
        try: urllib.request.urlopen(f'http://127.0.0.1:{port}/examples/imago/index.html',timeout=.3).close();break
        except OSError: time.sleep(.1)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
        page=browser.new_page(viewport={'width':1100,'height':900});errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{port}/examples/imago/index.html',timeout=8000)
        page.wait_for_function("document.querySelector('#status').textContent.includes('Sprite prêt')",timeout=8000)
        pixels=page.evaluate("()=>{const c=document.querySelector('canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let opaque=0,clear=0;for(let i=3;i<d.length;i+=4){if(d[i])opaque++;else clear++;}return {opaque,clear}}")
        assert pixels['opaque']>0 and pixels['clear']>0
        before=page.locator('#sprite').evaluate('(c)=>c.toDataURL()');page.locator('#az').fill('90');page.wait_for_function("document.querySelector('#status').textContent.includes('Sprite prêt')",timeout=8000);assert before!=page.locator('#sprite').evaluate('(c)=>c.toDataURL()')
        page.locator('#reset').click();page.wait_for_function("document.querySelector('#status').textContent.includes('Sprite prêt')",timeout=8000)
        page.screenshot(path=str(out/'browser-desktop.png'),full_page=True);page.set_viewport_size({'width':390,'height':844});assert page.evaluate('document.documentElement.scrollWidth <= innerWidth');assert not errors,errors
        (out/'browser.json').write_text(json.dumps({'status':'passed','pixels':pixels,'browser':browser.version},indent=2)+'\n');browser.close()
finally:
    server.terminate();server.wait(timeout=5)
