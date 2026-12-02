// CONVERGENCE: stable, versioned read-only representation snapshot.
import {jsonData,fields,requireThat as check} from '../core/validation.js';
import {humanIdentityProfile} from '../anatomy/identitas.js';
import {projectPhysiognomia} from '../anatomy/physiognomia.js';
import {humanActionPose} from '../anatomy/kinesis.js';
import {anatomicalIdentityGraph} from '../anatomy/anatomia.js';
import {human3DInstances} from './imago3d.js';
import {observeHumanMorphology} from './observatorium.js';
export function createHumanProjection(snapshot){
 jsonData(snapshot);fields(snapshot,['version','identity'],['physiology','action','lod','world']);
 check(snapshot.version===1&&[1,2].includes(snapshot.identity?.visualAlgorithm),'CONVERGENCE snapshot version/algorithm');
 const saved=structuredClone(snapshot);
 const profile=saved.physiology==null?humanIdentityProfile(saved.identity):projectPhysiognomia(saved.identity,saved.physiology);
 const pose=humanActionPose(profile,saved.action??{});
 const anatomy=anatomicalIdentityGraph(profile,pose);
 const frame=human3DInstances(profile,pose,{lod:saved.lod??'near',...(saved.world==null?{}:{world:saved.world}),includeJointFrames:true});
 const observation=observeHumanMorphology(profile,pose);
 return {version:1,snapshot:saved,profile,pose,anatomy,frame,observation,physicalEvaluation:'not-performed'};
}
