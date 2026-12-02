/** Exclusive ownership of a Worker; one request at a time, no automatic retry. */
export function workerTransport(worker,{timeoutMs=30000}={}){
 if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>300000)throw TypeError('Invalid timeout');
 let pending=null,closed=false;
 const fail=e=>{if(closed)return;closed=true;const p=pending;pending=null;if(p){clearTimeout(p.timer);p.reject(e instanceof Error?e:new Error('Worker failed'));}worker.terminate();};
 const message=r=>{if(!pending){fail(new Error('Unsolicited response'));return;}if(r?.id!==pending.id){fail(new Error('Worker response mismatch'));return;}const p=pending;pending=null;clearTimeout(p.timer);p.resolve(r);};
 if(typeof worker.on==='function'){worker.on('message',message);worker.on('error',fail);worker.on('messageerror',fail);worker.on('exit',()=>fail(new Error('Worker exited')));}
 else{worker.addEventListener('message',e=>message(e.data));worker.addEventListener('error',fail);worker.addEventListener('messageerror',fail);}
 return {send(request){if(closed||pending)return Promise.reject(new Error('Worker closed or busy'));return new Promise((resolve,reject)=>{pending={id:request.id,resolve,reject,timer:setTimeout(()=>fail(new Error('Worker timeout; outcome uncertain')),timeoutMs)};try{worker.postMessage(request);}catch(e){fail(e);}});},close(){fail(new Error('Worker closed'));}};
}
