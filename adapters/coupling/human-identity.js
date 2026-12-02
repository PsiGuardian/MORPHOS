// Reference adapter for COUPLING's native actor observation; no renderer or simulation authority.
import {jsonData,id,requireThat as check} from '../../src/core/validation.js';
import {createHumanProjection} from '../../src/projection/convergence.js';
import {humanMorphology} from '../../src/anatomy/morphogenesis.js';
function actorWorld(actor){
 check(Number.isSafeInteger(actor?.agentId)&&actor.agentId>0&&typeof actor.key==='string','IDENTITAS actor identity');
 let k;try{k=JSON.parse(actor.key);}catch{throw Error('IDENTITAS actor key');}
 check(Array.isArray(k)&&k.length===2&&k[1]===actor.agentId,'IDENTITAS actor key');id(k[0]);return k[0];
}
function tickOK(tick){check(Number.isSafeInteger(tick)&&tick>=0,'IDENTITAS observation tick');}
export function snapshotCoupledHuman(actor,{tick,visualAlgorithm,action,lod,world,aetas}={}){
 const worldId=actorWorld(actor);tickOK(tick);
 check([1,2].includes(visualAlgorithm),'IDENTITAS explicit visual algorithm required');
 const v=actor.vita??{},identity={agentId:actor.agentId,sex:v.sex??'unknown',stage:v.stage??'unknown',growth:v.growth??null,visualAlgorithm};
 let gestationProgress=null;
 if(Object.hasOwn(v,'gestation')){
  const g=v.gestation;
  if(g===null)gestationProgress=0;
  else{check(v.sex==='female'&&['adult','elder'].includes(v.stage),'IDENTITAS inconsistent native gestation');check(g&&Number.isSafeInteger(g.conceived)&&Number.isSafeInteger(g.due)&&g.conceived>=0&&g.due>g.conceived&&tick>=g.conceived&&tick<g.due,'IDENTITAS invalid native gestation/tick');gestationProgress=(tick-g.conceived)/(g.due-g.conceived);}
 }
 if(aetas!=null)check(aetas.tick===tick&&aetas.organismKey==='human:'+actor.agentId,'IDENTITAS inconsistent AETAS observation');
 const physiology={version:1,gestationProgress,health:v.health??null,satiety:v.satiety??null,hydration:v.hydration??null,energy:v.energy??null,rest:v.rest??null,...(aetas==null?{}:{aetas:structuredClone(aetas)})};
 const snapshot={version:1,identity,physiology,...(action===undefined?{}:{action:structuredClone(action)}),...(lod===undefined?{}:{lod}),...(world===undefined?{}:{world:structuredClone(world)})};
 const result={version:1,worldId,tick,snapshot};jsonData(result);createHumanProjection(snapshot);return result;
}
export function restoreCoupledHuman(envelope,{worldId}={}){
 jsonData(envelope);check(envelope?.version===1,'IDENTITAS envelope version');id(envelope.worldId);tickOK(envelope.tick);
 if(worldId!==undefined)check(envelope.worldId===worldId,'IDENTITAS world mismatch');
 const aetas=envelope.snapshot?.physiology?.aetas;if(aetas!=null)check(aetas.tick===envelope.tick,'IDENTITAS inconsistent snapshot tick');
 return createHumanProjection(envelope.snapshot);
}
// V1 geometry was a different algorithm. Migration is opt-in and never silently claims the old look is retained.
export function migrateLegacyCoupledHuman(actor,legacyAppearance,options={}){
 check(options.acceptVisualChange===true,'IDENTITAS explicit visual migration approval required');
 humanMorphology(legacyAppearance);
 const {acceptVisualChange,...rest}=options,envelope=snapshotCoupledHuman(actor,rest);
 return {version:1,source:'legacy-humanMorphology-v1',legacyAppearance:structuredClone(legacyAppearance),geometryPreserved:false,biologicalMutation:false,envelope};
}
