import {MorphosSession} from '../../src/index.js';
const s=new MorphosSession();self.addEventListener('message',e=>{const r=s.handle(e.data);self.postMessage(r,r.result?.pixels instanceof Uint8Array?[r.result.pixels.buffer]:[]);});
