import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {MaterialRegistry,projectNativeStructure,projectNativeTransformationReceipt,describeCompositeAppearance,observeNativeEquipment,identity} from '../src/index.js';
const root=process.env.HYDROS_ROOT;
test('native cross-framework HYDROS MATERIALS and TRANSFORMATION v1',async t=>{
 if(!root){if(process.env.REQUIRE_HYDROS==='1')throw Error('HYDROS_ROOT required');t.skip('HYDROS_ROOT not configured');return;}
 const load=path=>import(pathToFileURL(resolve(root,path)).href);
 const {createMaterialsProtocol}=await load('materials-protocol.js'),{createTransformationProtocol}=await load('transformation-protocol.js');
 const materials=createMaterialsProtocol(),request=(port,command,args={})=>{const r=port({id:'test:'+command,version:1,command,args});assert.equal(r.ok,true,r.error);return r.value;};
 const ref=id=>({id,revision:1}),provenance={kind:'fixture',source:'cross-test'};
 for(const id of ['a','b'])request(materials,'registerSubstance',{descriptor:{...ref(id),provenance,properties:{density:{value:1000,status:'estimated',source:'test'}}}});
 request(materials,'registerComposite',{descriptor:{...ref('mix'),parts:[{ref:ref('a'),massPpm:500000},{ref:ref('b'),massPpm:500000}],arrangement:{kind:'laminate',axis:1},provenance}});
 const registry=new MaterialRegistry();for(const id of ['a','b'])registry.register({schemaVersion:1,id:'v:'+id,revision:1,physicalRef:ref(id),provenance,visual:{baseColor:id==='a'?[1,0,0]:[0,0,1],roughness:.5,metalness:0,opacity:1,structure:{kind:'uniform'},seed:0}});
 const projection=await describeCompositeAppearance({physicalRef:ref('mix'),visualRef:ref('v:mix'),components:['a','b'].map(id=>({physicalRef:ref(id),visualRef:ref('v:'+id)}))},materials,registry);assert.equal(projection.appearance,'estimated-visual');registry.register(projection.material);
 const port=createTransformationProtocol();request(port,'init',{config:{materials:request(materials,'snapshot'),owners:[{id:'actor',energyUJ:1000000,capabilities:['cut','assemble']}],items:[{id:'original',owner:'actor',kind:'piece',parts:[{ref:ref('mix'),massG:1000,shape:{kind:'cuboid',sizeMm:[100,100,100]},waste:false}]}],policy:{splitUJ:1,assembleUJ:1,disassembleUJ:1,cutUJPerMm2:1,source:'test'}}});
 const materialsMap=[{physicalRef:ref('mix'),visualRef:ref('v:mix')}],observe=itemId=>projectNativeStructure({itemId,ownerId:'actor',materials:materialsMap},port,registry);
 assert.equal((await observe('original')).parts[0].massG,1000);
 const equip=itemId=>observeNativeEquipment({itemId,ownerId:'actor',materials:materialsMap,visualPlacement:identity()},port,registry);const owned=await equip('original');assert.equal(owned.status,'projected');assert.equal(owned.parts[0].nativeMassG,1000);assert.equal(owned.worn,null);
 request(port,'commit',{command:{operationId:'cut1',actor:'actor',kind:'cut',inputIds:['original'],outputIds:['left','right'],axis:0,atMm:50}});
 assert.equal((await observe('original')).status,'unavailable');assert.equal((await equip('original')).status,'unavailable');assert.equal((await observe('left')).parts[0].massG,500);
 request(port,'commit',{command:{operationId:'group1',actor:'actor',kind:'assemble',inputIds:['left','right'],outputIds:['bundle']}});
 const historical=await projectNativeTransformationReceipt({operationId:'cut1',materials:materialsMap},port,registry);assert.equal(historical.status,'historical-committed-projection');assert.deepEqual(historical.after.map(p=>p.parts[0].shape.sizeMm),[[50,100,100],[50,100,100]]);assert.equal(historical.before[0].parts[0].massG,1000);assert.equal(historical.materialMassG[0].massG,'1000');assert.equal(historical.livePossession,null);assert.equal((await observe('left')).status,'unavailable');assert.equal((await projectNativeTransformationReceipt({operationId:'not-committed',materials:materialsMap},port,registry)).status,'unavailable');
 assert.equal((await equip('bundle')).status,'owned-unplaced');const p=await observe('bundle');assert.equal(p.parts.length,2);assert.equal(p.construction,null);assert.equal(p.parts.reduce((n,x)=>n+x.massG,0),1000);assert.equal(request(port,'assert').energy.residualUJ,'0');
});
