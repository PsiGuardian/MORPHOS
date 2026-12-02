// Full-roster or delta synchronization, immutable cached outputs.
import {jsonData,canonical} from '../core/validation.js';
import {humanIdentityProfile} from '../anatomy/identitas.js';
import {projectPhysiognomia} from '../anatomy/physiognomia.js';
import {humanActionPose} from '../anatomy/kinesis.js';
import {human3DInstances} from './imago3d.js';
function freezeDeep(v){if(v&&typeof v==='object'&&!Object.isFrozen(v)){for(const x of Object.values(v))freezeDeep(x);Object.freeze(v);}return v;}
function validateId(id){if(!Number.isSafeInteger(id)||id<0)throw Error('IMAGO3D population identity');return id;}
export class Human3DPopulation {
 #records=new Map();#limit;
 constructor({maxAgents=10000}={}){if(!Number.isSafeInteger(maxAgents)||maxAgents<1||maxAgents>10000)throw Error('IMAGO3D population budget');this.#limit=maxAgents;}
 #prepare(entry,old,stats){
  jsonData(entry);
  const profileKey=canonical({identity:entry.identity,physiology:entry.physiology??null}),poseKey=canonical({action:entry.action??{},lod:entry.lod??'near',world:entry.world??null});
  if(old&&old.profileKey===profileKey&&old.poseKey===poseKey){stats.reusedFrames++;return old;}
  let profile=old?.profile;
  if(!old||old.profileKey!==profileKey){profile=freezeDeep(entry.physiology==null?humanIdentityProfile(entry.identity):projectPhysiognomia(entry.identity,entry.physiology));stats.profileBuilds++;}
  const pose=humanActionPose(profile,entry.action??{}),options={lod:entry.lod??'near',...(entry.world==null?{}:{world:entry.world})};
  const frame=freezeDeep(human3DInstances(profile,pose,options));stats.frameBuilds++;
  return {profileKey,poseKey,profile,frame};
 }
 sync(entries){
  if(!Array.isArray(entries)||entries.length>this.#limit)throw Error('IMAGO3D population budget');
  const next=new Map(),upsert=[],remove=[],stats={agents:0,profileBuilds:0,frameBuilds:0,reusedFrames:0};
  for(const entry of entries){
   const id=validateId(entry?.identity?.agentId);if(next.has(id))throw Error('IMAGO3D population identity');
   const old=this.#records.get(id),record=this.#prepare(entry,old,stats);next.set(id,record);
   if(record!==old)upsert.push({agentId:id,frame:record.frame});
  }
  for(const id of this.#records.keys())if(!next.has(id))remove.push(id);
  this.#records=next;stats.agents=next.size;return {version:1,upsert,remove,stats};
 }
 applyDelta({upsert:entries=[],remove:ids=[]}={}){
  if(!Array.isArray(entries)||!Array.isArray(ids)||entries.length>this.#limit||ids.length>this.#limit)throw Error('IMAGO3D population budget');
  const removals=new Set(ids.map(validateId));if(removals.size!==ids.length)throw Error('IMAGO3D duplicate removal');
  const changed=new Map(),seen=new Set(),upsert=[],remove=[],stats={agents:0,profileBuilds:0,frameBuilds:0,reusedFrames:0};
  let size=this.#records.size;
  for(const id of removals)if(this.#records.has(id)){size--;remove.push(id);}
  for(const entry of entries){
   const id=validateId(entry?.identity?.agentId);
   if(seen.has(id)||removals.has(id))throw Error('IMAGO3D conflicting delta');
   seen.add(id);const old=this.#records.get(id);if(!old)size++;
   if(size>this.#limit)throw Error('IMAGO3D population budget');
   const record=this.#prepare(entry,old,stats);
   if(record!==old){changed.set(id,record);upsert.push({agentId:id,frame:record.frame});}
  }
  // Atomic validation: no mutation occurs until every change is prepared.
  for(const id of remove)this.#records.delete(id);
  for(const [id,record] of changed)this.#records.set(id,record);
  stats.agents=this.#records.size;return {version:1,upsert,remove,stats};
 }
 frame(agentId){return this.#records.get(agentId)?.frame??null;}
 clear(){this.#records.clear();}
}
