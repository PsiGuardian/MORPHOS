"""Optional audit; requires system Chromium and Python Playwright, not runtime dependencies."""
import os,pathlib,subprocess,time,urllib.request
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1];port=18743
server=subprocess.Popen(['node','tools/server.js'],cwd=root,env={**os.environ,'PORT':str(port)},stdout=subprocess.DEVNULL)
try:
    for i in range(40):
        try: urllib.request.urlopen(f'http://127.0.0.1:{port}/examples/corpus/index.html',timeout=.3).close();break
        except OSError: time.sleep(.1)
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
        page=browser.new_page();page.goto(f'http://127.0.0.1:{port}/examples/corpus/index.html',timeout=8000);page.wait_for_function("document.querySelector('#status').textContent==='Pose valide'",timeout=5000)
        a=page.locator('#canvas').evaluate('(c)=>c.toDataURL()');page.locator('#phase').fill('75');assert a!=page.locator('#canvas').evaluate('(c)=>c.toDataURL()');page.locator('#profile').select_option('quad');assert '"joints": 6' in page.locator('#stats').inner_text();page.locator('#socket').select_option('none');assert '"attachments": 0' in page.locator('#stats').inner_text();print('CORPUS browser smoke: PASS');browser.close()
finally:
    server.terminate();server.wait(timeout=5)
