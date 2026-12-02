import {parentPort} from 'node:worker_threads';
import {MorphosSession} from '../../src/index.js';
const s=new MorphosSession();parentPort.on('message',m=>{const r=s.handle(m);parentPort.postMessage(r,r.result?.pixels instanceof Uint8Array?[r.result.pixels.buffer]:[]);});
