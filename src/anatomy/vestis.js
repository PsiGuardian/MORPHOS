// VESTIS V1: read-only projection of an acquisition returned by a trusted host port.
import {jsonData,id,requireThat as check} from '../core/validation.js';
import {compileShape} from '../geometry/compiler.js';
import {attachRigid} from './attachment.js';
import {mm} from '../core/math.js';
export async function resolveWornEquipment({ownerId,itemId,bodySocket,objectSocket,bodyMatrix},authorityPort,registry){
 id(ownerId);id(itemId);id(bodySocket);id(objectSocket);
 check(typeof authorityPort==='function','VESTIS trusted authority port required');
 const r=await authorityPort({version:1,command:'observe-acquired',ownerId,itemId});
 if(r==null)return {version:1,status:'unavailable',parts:[]};
 jsonData(r);
 check(r.version===1&&r.ownerId===ownerId&&r.itemId===itemId,'VESTIS acquisition identity');
 if(r.status!=='acquired')return {version:1,status:'unavailable',parts:[]};
 check(r.design?.status==='confirmed'&&typeof r.authority==='string'&&r.authority.length>0,'VESTIS confirmed design required');
 const shape=compileShape(r.design,registry),m=attachRigid(shape,objectSocket,bodyMatrix);
 return {version:1,status:'projected',ownerId,itemId,bodySocket,authority:r.authority,parts:shape.parts.map(p=>({...p,matrix:mm(m,p.matrix)})),collisionEvaluation:'not-performed'};
}
