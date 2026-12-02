import {jsonData,fields,id,integer,canonical,ref,requireThat as check} from '../core/validation.js';
import {runForm} from '../form/operations.js';
import {compileShape} from '../geometry/compiler.js';
export const FABRICA_SCHEMA=1, FABRICA_VERSION='0.5.1';
const copy=structuredClone;
export const quantity=(x,name='quantity')=>integer(x,0,Number.MAX_SAFE_INTEGER,name);
export const materialKey=r=>canonical(ref(r));
export function prepareFabrication(request,registry){
 jsonData(request);fields(request,['schemaVersion','operationId','ownerId','sourceId','sourceRevision','design','operations','energyBudgetMilliJ']);check(request.schemaVersion===1,'FABRICA version');for(const k of ['operationId','ownerId','sourceId'])id(request[k]);integer(request.sourceRevision,1,Number.MAX_SAFE_INTEGER,'source revision');quantity(request.energyBudgetMilliJ,'energy budget');
 const plan=runForm(request.design,request.operations,registry),parts=compileShape(plan.initial,registry).parts,after=compileShape(plan.design,registry).parts;
 const mappings=new Map();for(const p of [...parts,...after]){const r=registry.get(p.materialRef);mappings.set(materialKey(p.materialRef),{visualRef:p.materialRef,physicalRef:r.physicalRef});}
 return {schemaVersion:1,operationId:request.operationId,ownerId:request.ownerId,sourceId:request.sourceId,sourceRevision:request.sourceRevision,energyBudgetMilliJ:request.energyBudgetMilliJ,plan,materials:[...mappings].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([,v])=>v)};
}
export function verifyMassRows(rows){check(Array.isArray(rows)&&rows.length>0&&rows.length<=512,'Mass rows');const seen=new Set();for(const r of rows){fields(r,['physicalRef','inputMg','outputMg','wasteMg']);const k=materialKey(r.physicalRef);check(!seen.has(k),'Duplicate material');seen.add(k);for(const n of ['inputMg','outputMg','wasteMg'])quantity(r[n],n);check(BigInt(r.inputMg)===BigInt(r.outputMg)+BigInt(r.wasteMg),'Mass imbalance');}return rows;}
// Trust boundary: the caller supplies an authenticated authority transport; no caller verdict parameter.
// This client never owns or debits inventory, and never retries a mutation automatically.
export class FabricationClient {
 #port;#scope;#registry;
 constructor(registry,{port=null,scope='production'}={}){check(port===null||typeof port==='function','Authority port');check(['production','laboratory'].includes(scope),'Authority scope');this.#registry=registry;this.#port=port;this.#scope=scope;}
 prepare(request){return prepareFabrication(request,this.#registry);}
 async #call(command,args){if(!this.#port)return {schemaVersion:1,scope:this.#scope,operationId:args.operationId??args.proposal?.operationId,status:'unsupported',reason:'No physical authority connected'};const message={schemaVersion:1,command,args:copy(args)};jsonData(message);const r=await this.#port(message);jsonData(r);check(r.schemaVersion===1&&r.scope===this.#scope&&r.operationId===(args.operationId??args.proposal.operationId),'Authority response binding');check(['reserved','evaluated','committed','rejected','cancelled','unsupported','insufficient-data','not-found'].includes(r.status),'Authority status');return copy(r);}
 async reserve(request){const proposal=this.prepare(request);if(proposal.materials.some(m=>m.physicalRef===null))return {schemaVersion:1,scope:this.#scope,operationId:proposal.operationId,status:'insufficient-data',reason:'Missing physical material reference'};return this.#call('reserve',{proposal});}
 async evaluate(operationId){id(operationId);return this.#call('evaluate',{operationId});}
 async commit(operationId){id(operationId);return this.#call('commit',{operationId});}
 async cancel(operationId){id(operationId);return this.#call('cancel',{operationId});}
 async status(operationId){id(operationId);return this.#call('status',{operationId});}
 // Only project a receipt obtained again from the trusted authority. Compare full canonical proposal, not FNV.
 async resolve(request){const proposal=this.prepare(request),r=await this.status(proposal.operationId);if(r.status!=='committed')return {receipt:r,design:proposal.plan.design};check(canonical(r.proposal)===canonical(proposal),'Committed proposal mismatch');verifyMassRows(r.mass);const expected=new Set(proposal.materials.map(x=>materialKey(x.physicalRef)));check(r.mass.length===expected.size&&r.mass.every(x=>expected.has(materialKey(x.physicalRef))),'Receipt material coverage');quantity(r.energyUsedMilliJ,'energy used');check(r.energyUsedMilliJ<=proposal.energyBudgetMilliJ,'Energy budget exceeded');id(r.outputId);check(typeof r.authority==='string'&&r.authority.length>0,'Missing authority identity');const design=copy(proposal.plan.design);if(this.#scope==='production'){design.status='confirmed';compileShape(design,this.#registry);}return {receipt:r,design};}
}
