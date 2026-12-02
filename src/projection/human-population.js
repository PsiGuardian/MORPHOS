// Full-roster synchronization, immutable cached outputs, no renderer state or gameplay decisions.
import {jsonData,canonical} from '../core/validation.js';
import {humanIdentityProfile} from '../anatomy/identitas.js';
import {projectPhysiognomia} from '../anatomy/physiognomia.js';
import {humanActionPose} from '../anatomy/kinesis.js';
import {human3DInstances} from './imago3d.js';
function freezeDeep(v){if(v&&typeof v==='object'&&!Object.isFrozen(v)){for(const x of Object.values(v))freezeDeep(x);Object.freeze(v);}return v;}
export class Human3DPopulation {
 #records=new Map();#limit;
 constructor({maxAgents=10000}={}){if(!Number.isSafeInteger(maxAgents)||maxAgents<1||maxAgents>10000)throw Error('IMAGO3D population budget');this.#limit=maxAgents;}
 sync(entries){
  if(!Array.isArray(entries)||entries.length>this.#limit)throw Error('IMAGO3D population budget');
  const next=new Map(),upsert=[],remove=[];let profileBuilds=0,frameBuilds=0,reusedFrames=0;
  // Stage all changes before committing the roster.
  for(const entry of entries){
   jsonData(entry);const id=entry?.identity?.agentId;
   if(!Number.isSafeInteger(id)||id<0||next.has(id))throw Error('IMAGO3D population identity');
   const old=this.#records.get(id),profileKey=canonical({identity:entry.identity,physiology:entry.physiology??null}),poseKey=canonical({action:entry.action??{},lod:entry.lod??'near',world:entry.world??null});
   if(old&&old.profileKey===profileKey&&old.poseKey===poseKey){next.set(id,old);reusedFrames++;continue;}
   let profile=old?.profile;
   if(!old||old.profileKey!==profileKey){profile=freezeDeep(entry.physiology==null?humanIdentityProfile(entry.identity):projectPhysiognomia(entry.identity,entry.physiology));profileBuilds++;}
   const pose=humanActionPose(profile,entry.action??{});
   const options={lod:entry.lod??'near',...(entry.world==null?{}:{world:entry.world})};
   const frame=freezeDeep(human3DInstances(profile,pose,options));frameBuilds++;
   const record={profileKey,poseKey,profile,frame};next.set(id,record);upsert.push({agentId:id,frame});
  }
  for(const id of this.#records.keys())if(!next.has(id))remove.push(id);
  this.#records=next;
  return {version:1,upsert,remove,stats:{agents:next.size,profileBuilds,frameBuilds,reusedFrames}};
 }
 frame(agentId){return this.#records.get(agentId)?.frame??null;}
 clear(){this.#records.clear();}
}
