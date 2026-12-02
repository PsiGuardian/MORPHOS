import {MorphosClient} from '../../src/index.js';
import {workerTransport} from './transport.js';
export function browserMorphos(options={}){const worker=new Worker(new URL('./browser-entry.js',import.meta.url),{type:'module'});const transport=workerTransport(worker,options);return {client:new MorphosClient(transport.send),close:transport.close};}
