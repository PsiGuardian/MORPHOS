import {VERSION,canonical,fields,jsonData,number,integer,id,requireThat,fingerprint} from '../core/validation.js';
import {Corpus} from '../anatomy/corpus.js';
import {rasterSprite,IMAGO_STYLE} from './raster.js';
export const IMAGO_ELEVATIONS=Object.freeze([-15,15,45]);
const clone=structuredClone;
export function quantizeSprite(pose,view){jsonData({pose,view});fields(pose,['action','phase'],['overrides']);id(pose.action);number(pose.phase,0,1,'phase');fields(view,['azimuth','elevation','resolution'],['phases']);number(view.azimuth,-360,360,'azimuth');number(view.elevation,-90,90,'elevation');requireThat([128,256,512].includes(view.resolution),'Sprite resolution');const phases=integer(view.phases??8,4,12,'phases');const direction=Math.round(((view.azimuth%360+360)%360)/45)%8,elevation=IMAGO_ELEVATIONS.reduce((a,b)=>Math.abs(view.elevation-b)<Math.abs(view.elevation-a)?b:a),phaseIndex=Math.round(pose.phase*(phases-1));return {pose:{action:pose.action,phase:phaseIndex/(phases-1),...(pose.overrides!==undefined?{overrides:clone(pose.overrides)}:{})},view:{azimuth:direction*45,elevation,resolution:view.resolution},phases,phaseIndex,direction};}
/** Immutable prepared appearance. The cache uses full content, never the digest alone. */
export class PreparedSprite{
 #corpus;#equipment;#identity;
 constructor(corpus,equipment=[]){requireThat(corpus instanceof Corpus,'Prepared Corpus required');this.#corpus=corpus;jsonData(equipment);this.#equipment=clone(equipment);this.#identity=corpus.spriteIdentity(this.#equipment);requireThat(this.#identity.length<=1048576,'Sprite identity budget');}
 plan(pose,view){const q=quantizeSprite(pose,view); // Validate overrides, even on a cache hit; ordinary action/phase was checked above.
 if(q.pose.overrides!==undefined)this.#corpus.pose(q.pose);
 const content=this.#identity+'\n'+canonical({compiler:VERSION,style:IMAGO_STYLE,...q});return {content,render:()=>{const scene=this.#corpus.compose(q.pose,this.#equipment);const r=rasterSprite(scene,q.view);r.metadata.phase=q.pose.phase;r.metadata.action=q.pose.action;r.metadata.resolvedAction=scene.pose.resolvedAction;r.metadata.direction=q.direction;r.metadata.phaseIndex=q.phaseIndex;r.metadata.phases=q.phases;r.metadata.key=fingerprint(content);return r;}};}
}
/** Cache owns copies; consumers own detached copies, not pinned cache/GPU references. */
export class SpriteCache{
 #entries=new Map();#bytes=0;#hits=0;#misses=0;#evictions=0;#renders=0;#max;
 constructor(maxBytes=32*1024*1024){this.#max=integer(maxBytes,0,128*1024*1024,'sprite cache budget');}
 get stats(){return {entries:this.#entries.size,bytes:this.#bytes,maxBytes:this.#max,hits:this.#hits,misses:this.#misses,evictions:this.#evictions,renders:this.#renders};}
 get(plan){const entry=this.#entries.get(plan.content);if(entry){this.#hits++;this.#entries.delete(plan.content);this.#entries.set(plan.content,entry);return clone(entry.sprite);}this.#misses++;const sprite=plan.render();this.#renders++;const bytes=sprite.pixels.byteLength+2*(plan.content.length+JSON.stringify(sprite.metadata).length);if(bytes<=this.#max){while(this.#bytes+bytes>this.#max){const k=this.#entries.keys().next().value;this.#bytes-=this.#entries.get(k).bytes;this.#entries.delete(k);this.#evictions++;}this.#entries.set(plan.content,{sprite:clone(sprite),bytes});this.#bytes+=bytes;}return sprite;}
 render(appearance,pose,view){return this.get(appearance.plan(pose,view));}
 clear(){this.#entries.clear();this.#bytes=0;}
}
