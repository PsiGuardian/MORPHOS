// NATURA V2 descriptor: reference animal assets remain outside the renderer-neutral core.
import {anatomicalCirculation} from './anatomia.js';
import {validateAnatomicalGraph} from './graph-validation.js';
export function animalIdentityDescriptor({species,agentId,growth=null,pose={}}){
 if(!['mammoth','wolf','bird','fish'].includes(species)||!Number.isSafeInteger(agentId)||agentId<0||(growth!==null&&(!Number.isFinite(growth)||growth<=0||growth>1)))throw Error('NATURA identity');
 let seed=2166136261;for(const c of 'natura:1:'+agentId)seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;
 const visualScale=.97+.06*seed/4294967296;
 const graph=validateAnatomicalGraph(anatomicalCirculation(species,{scale:(growth??1)*visualScale,pose:{...pose,id:agentId,species}}));
 return {version:1,species,agentId,nativeGrowth:growth,visualAlgorithm:1,visualScale,graph,assetPolicy:species==='mammoth'?'preserve-historical-asset-and-brown-coat':'preserve-species-asset',provenance:'visual-scale-not-hereditary',physicalEvaluation:'not-performed'};
}
