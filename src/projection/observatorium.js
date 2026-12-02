import {anatomicalIdentityGraph} from '../anatomy/anatomia.js';
import {tissueDescriptors} from '../anatomy/textura.js';
export function observeHumanMorphology(profile,pose){
 const anatomy=tissueDescriptors(anatomicalIdentityGraph(profile,pose));
 const damage=profile.physiognomia?.damage??null;
 const byId=new Map((damage??[]).map(r=>[r.id,r.damagePpm]));
 return {version:1,agentId:profile.identity.agentId,visualAlgorithm:profile.identity.visualAlgorithm,units:{centerM:'m',extentM:'m',envelopeBoxM3:'m3',damagePpm:'normalized-index-ppm'},native:structuredClone(profile.physiognomia?.native??null),gestationProgress:profile.physiognomia?.gestationProgress??null,damageTick:profile.physiognomia?.damageTick??null,regions:anatomy.regions.map(r=>({...r,damagePpm:byId.get(r.id)??null})),provenance:'read-only-observation'};
}
