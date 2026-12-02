import {browserMorphos} from '../../adapters/worker/browser.js';
import {novel,registry} from '../fixtures.js';
const status=document.getElementById('status'),button=document.getElementById('render'),canvas=document.getElementById('canvas'),meta=document.getElementById('meta');
button.disabled=true;let w;
async function render(){button.disabled=true;try{const sprite=await w.client.call('renderShape',{design:novel(),view:{azimuth:Number(document.getElementById('angle').value),elevation:15,resolution:256}});canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(sprite.pixels),256,256),0,0);meta.textContent=JSON.stringify(sprite.metadata,null,2);status.textContent='OK — candidate only';}catch(e){status.textContent=e.message;}finally{button.disabled=false;}}
try{w=browserMorphos();for(const record of registry().snapshot())await w.client.call('registerMaterial',{record});await render();button.addEventListener('click',render);}catch(e){status.textContent=e.message;}window.addEventListener('pagehide',()=>w?.close());
