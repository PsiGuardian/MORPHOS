import {VERSION,LIMITS,canonical,fields,jsonData,id,requireThat as check} from '../core/validation.js';
import {MaterialRegistry,validateMaterial} from '../materials/registry.js';
import {compileShape,validateDesign} from '../geometry/compiler.js';
import {Corpus,validateBodyProfile} from '../anatomy/corpus.js';
import {applyForm,runForm,replayForm} from '../form/operations.js';
import {rasterSprite} from '../projection/raster.js';
import {PreparedSprite,SpriteCache} from '../projection/imago.js';
import {prepareFabrication} from '../fabrica/client.js';
export const SDK_VERSION='1.0.0', PROTOCOL_VERSION=1;
export const SDK_COMMANDS=Object.freeze(['capabilities','registerMaterial','material','snapshot','restore','validateMaterial','validateDesign','validateBodyProfile','compile','applyForm','runForm','replayForm','pose','compose','renderShape','renderAppearance','prepareFabrication','cacheStats','clearCache']);
const snapshot=r=>({schemaVersion:1,compiler:VERSION,materials:r.snapshot()});
function portable(s){jsonData(s);check(new TextEncoder().encode(canonical(s)).length<=240*1024,"Portable snapshot budget");return s;}
function restore(s){portable(s);fields(s,['schemaVersion','compiler','materials']);check(s.schemaVersion===1&&s.compiler===VERSION,'Unsupported snapshot version');check(Array.isArray(s.materials)&&s.materials.length<=LIMITS.materials,'Material budget');const r=new MaterialRegistry();for(const m of s.materials)r.register(m);check(r.snapshot().length===s.materials.length,'Duplicate material revision in snapshot');return r;}
/** Local representation authority only. No physical mutation or identity ownership. */
export class MorphosSession {
 #registry=new MaterialRegistry();#cache;#prepared=null;
 constructor({cacheBytes=32*1024*1024}={}){this.#cache=new SpriteCache(cacheBytes);}
 handle(message){let requestId=null;try{jsonData(message);fields(message,['protocolVersion','id','command','args']);requestId=id(message.id);check(message.protocolVersion===PROTOCOL_VERSION,'Unsupported protocol version');check(SDK_COMMANDS.includes(message.command),'Unsupported command');const result=this.#run(message.command,message.args);return {protocolVersion:1,id:requestId,ok:true,result};}catch(e){return {protocolVersion:1,id:requestId,ok:false,error:{code:'MORPHOS_REJECTED',message:String(e.message??e).slice(0,512)}};}}
 #run(c,a){const r=this.#registry;switch(c){
 case 'capabilities':fields(a,[]);return {sdkVersion:SDK_VERSION,protocolVersion:1,compiler:VERSION,commands:[...SDK_COMMANDS],limits:{...LIMITS},authority:'representation-only',pixelFormat:'RGBA8',fabrication:'proposal-only'};
 case 'registerMaterial':{fields(a,['record']);const next=restore(snapshot(r));const v=next.register(a.record);portable(snapshot(next));this.#registry=next;this.#prepared=null;return v;}
 case 'material':fields(a,['ref']);return r.get(a.ref);
 case 'snapshot':fields(a,[]);return snapshot(r);
 case 'restore':{fields(a,['snapshot']);const next=restore(a.snapshot);this.#registry=next;this.#cache.clear();this.#prepared=null;return snapshot(next);}
 case 'validateMaterial':fields(a,['record']);return validateMaterial(a.record);
 case 'validateDesign':fields(a,['design']);return validateDesign(a.design,r);
 case 'validateBodyProfile':fields(a,['profile']);return validateBodyProfile(a.profile);
 case 'compile':fields(a,['design']);return compileShape(a.design,r);
 case 'applyForm':fields(a,['design','operation']);return applyForm(a.design,a.operation,r);
 case 'runForm':fields(a,['design','operations']);return runForm(a.design,a.operations,r);
 case 'replayForm':fields(a,['journal']);return replayForm(a.journal,r);
 case 'pose':fields(a,['profile','designs','pose'],['world']);return new Corpus(a.profile,a.designs,r).pose(a.pose,a.world);
 case 'compose':fields(a,['profile','designs','pose'],['equipment','world']);return new Corpus(a.profile,a.designs,r).compose(a.pose,a.equipment,a.world);
 case 'renderShape':fields(a,['design','view']);return rasterSprite(compileShape(a.design,r),a.view);
 case 'renderAppearance':{fields(a,['profile','designs','pose','view'],['equipment']);const key=canonical({profile:a.profile,designs:a.designs,equipment:a.equipment??[]});const prepared=this.#prepared?.key===key?this.#prepared.appearance:new PreparedSprite(new Corpus(a.profile,a.designs,r),a.equipment);const result=this.#cache.render(prepared,a.pose,a.view);this.#prepared={key,appearance:prepared};return result;}
 case 'prepareFabrication':fields(a,['request']);return prepareFabrication(a.request,r);
 case 'cacheStats':fields(a,[]);return this.#cache.stats;
 case 'clearCache':fields(a,[]);this.#cache.clear();this.#prepared=null;return this.#cache.stats;
 default:throw Error('Unsupported command');}}
}
/** Same client works in-process or over an injected request/response transport. */
export class MorphosClient {
 #send;#next=0;#busy=false;
 constructor(send){check(typeof send==='function','Transport function required');this.#send=send;}
 async call(command,args={}){check(!this.#busy,'Client busy');check(this.#next<Number.MAX_SAFE_INTEGER,'Request sequence exhausted');const message={protocolVersion:1,id:`m:${++this.#next}`,command,args};jsonData(message);const input=structuredClone(message);this.#busy=true;try{const r=await this.#send(input);check(r&&r.protocolVersion===1&&r.id===input.id&&typeof r.ok==='boolean','Response binding mismatch');if(!r.ok){const e=new Error(r.error?.message??'MORPHOS rejected');e.code=r.error?.code??'MORPHOS_REJECTED';throw e;}check(Object.hasOwn(r,'result'),'Missing response result');return r.result;}finally{this.#busy=false;}}
}
export function localMorphos(options){const session=new MorphosSession(options);return new MorphosClient(m=>session.handle(m));}
