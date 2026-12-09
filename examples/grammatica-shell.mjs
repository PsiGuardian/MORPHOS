// Illustrative rectilinear shell, not a regional building or a physical certificate.
import {generateMorphologicalDesign} from '../src/form/grammatica.js';
import {compileShape} from '../src/geometry/compiler.js';
import {MaterialRegistry} from '../src/materials/registry.js';

const ref=id=>({id,revision:1});
const f=(label,rule,sizeM)=>({label,rule,sizeM});
const w=(label,rule,weight=1)=>({label,rule,weight});
const split=(id,axis,parts)=>({id,kind:'split',axis,parts});
const solid=(id,material,role)=>({id,kind:'solid',materialRef:ref(material),role});
export const shellGrammar={version:1,entry:'shell',rules:[
 split('shell','y',[f('floor','floor',.2),w('body','body'),f('roof','roof',.25)]),
 split('body','x',[f('left','wall',.2),w('center','middle'),f('right','wall',.2)]),
 split('middle','z',[f('front','facade',.2),w('room','room'),f('back','wall',.2)]),
 {id:'facade',kind:'ifExtent',axis:'x',atLeastM:4,then:'front',otherwise:'wall'},
 split('front','x',[w('left-bays','bays'),f('entrance','door',.9),w('right-bays','bays')]),
 {id:'bays',kind:'repeat',axis:'x',targetM:2,maxCount:8,rule:'bay-check'},
 {id:'bay-check',kind:'ifExtent',axis:'x',atLeastM:1.2,then:'bay-height',otherwise:'wall'},
 {id:'bay-height',kind:'ifExtent',axis:'y',atLeastM:2.4,then:'bay',otherwise:'wall'},
 split('bay','x',[w('left','wall'),f('opening','window',.8),w('right','wall')]),
 split('window','y',[f('sill','wall',.9),f('opening','window-void',1),w('lintel','wall')]),
 {id:'door',kind:'ifExtent',axis:'y',atLeastM:2.4,then:'door-height',otherwise:'wall'},
 split('door-height','y',[f('opening','door-void',2.1),w('lintel','wall')]),
 {id:'wall',kind:'choose',options:[w('light','wall-light',3),w('dark','wall-dark',1)]},
 solid('wall-light','demo-light','wall'),solid('wall-dark','demo-dark','wall'),
 solid('floor','demo-light','floor'),solid('roof','demo-dark','roof'),
 {id:'room',kind:'void',role:'room'},{id:'window-void',kind:'void',role:'window'},{id:'door-void',kind:'void',role:'door'}
]};
export function demoRegistry(){
 const r=new MaterialRegistry();
 for(const [id,baseColor] of [['demo-light',[.7,.6,.5]],['demo-dark',[.35,.3,.25]]]){
  r.register({schemaVersion:1,id,revision:1,physicalRef:null,provenance:{kind:'synthetic',source:'GRAMMATICA illustration'},visual:{baseColor,roughness:1,metalness:0,opacity:1,structure:{kind:'uniform'},seed:0}});
 }
 return r;
}
export function generateShell({designId='demo-shell',seed=42,widthM=8,heightM=3.5,depthM=6}={}){
 return generateMorphologicalDesign({designId,revision:1,seed,bounds:{min:[0,0,0],max:[widthM,heightM,depthM]},grammar:shellGrammar});
}
export function compileShell(options){const result=generateShell(options);return {...result,compiled:compileShape(result.design,demoRegistry())};}
