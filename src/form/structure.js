// STRUCTURA uses the existing fabrication authority boundary, never a caller-provided success flag.
import {FabricationClient} from '../fabrica/client.js';
import {compileShape} from '../geometry/compiler.js';
export async function resolveStructure(client,request,registry){
 if(!(client instanceof FabricationClient))throw Error('STRUCTURA fabrication client required');
 const {receipt,design}=await client.resolve(request);
 if(receipt?.status!=='committed'||receipt.scope!=='production'||design?.status!=='confirmed')return {version:1,status:'unavailable',reason:'No production fabrication confirmation',geometry:null};
 const shape=compileShape(design,registry);
 return {version:1,status:'confirmed-projection',outputId:receipt.outputId,authority:receipt.authority,geometry:shape,mechanicalStability:null,provenance:'trusted-fabrication-port'};
}
