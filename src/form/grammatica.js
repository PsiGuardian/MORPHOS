// GRAMMATICA v1: bounded declarative partition of local orthogonal scopes.
// Pure candidate design; no physical authority, renderer, or scheduler.
import {LIMITS,fields,jsonData,id,integer,number,vec,ref,requireThat as check,canonical,fingerprint} from '../core/validation.js';
import {transform} from '../core/math.js';

export const GRAMMAR_LIMITS=Object.freeze({rules:128,visits:1024,depth:24,parts:64,solids:LIMITS.nodes-1,minExtentM:1e-5});
const axisIndex=a=>{const i=['x','y','z'].indexOf(a);check(i>=0,'GRAMMATICA axis');return i;};
const positive=x=>number(x,1e-5,100,'GRAMMATICA length');
const weight=x=>number(x,1e-6,1e6,'GRAMMATICA weight');
const volume=b=>b.max.reduce((v,x,i)=>v*(x-b.min[i]),1);
const sameNames=rows=>check(new Set(rows.map(r=>r.label)).size===rows.length,'GRAMMATICA duplicate labels');
const list=rows=>check(Array.isArray(rows)&&rows.length>=1&&rows.length<=GRAMMAR_LIMITS.parts,'GRAMMATICA part budget');

function validateGrammar(g){
 fields(g,['version','entry','rules']);check(g.version===1,'GRAMMATICA version');
 id(g.entry);check(Array.isArray(g.rules)&&g.rules.length>=1&&g.rules.length<=GRAMMAR_LIMITS.rules,'GRAMMATICA rule budget');
 const rules=new Map();
 for(const r of g.rules){id(r.id);check(!rules.has(r.id),'GRAMMATICA duplicate rule');rules.set(r.id,r);}
 const target=x=>{id(x);check(rules.has(x),'GRAMMATICA unknown rule '+x);};
 target(g.entry);
 for(const r of rules.values()){
  switch(r.kind){
   case 'solid':fields(r,['id','kind','materialRef'],['role']);ref(r.materialRef);if(r.role!==undefined)id(r.role);break;
   case 'void':fields(r,['id','kind'],['role']);if(r.role!==undefined)id(r.role);break;
   case 'split':
    fields(r,['id','kind','axis','parts']);axisIndex(r.axis);list(r.parts);sameNames(r.parts);
    for(const s of r.parts){fields(s,['label','rule'],['sizeM','weight']);id(s.label);target(s.rule);
     check(Object.hasOwn(s,'sizeM')!==Object.hasOwn(s,'weight'),'GRAMMATICA split part needs exactly one sizing mode');
     if(s.sizeM!==undefined)positive(s.sizeM);else weight(s.weight);}
    break;
   case 'repeat':
    fields(r,['id','kind','axis','targetM','maxCount','rule']);axisIndex(r.axis);positive(r.targetM);
    integer(r.maxCount,1,GRAMMAR_LIMITS.parts,'GRAMMATICA repeat count');target(r.rule);break;
   case 'ifExtent':
    fields(r,['id','kind','axis','atLeastM','then','otherwise']);axisIndex(r.axis);positive(r.atLeastM);target(r.then);target(r.otherwise);break;
   case 'choose':
    fields(r,['id','kind','options']);list(r.options);sameNames(r.options);
    for(const s of r.options){fields(s,['label','rule','weight']);id(s.label);target(s.rule);weight(s.weight);}
    break;
   default:throw new TypeError('GRAMMATICA unknown operator '+r.kind);
  }
 }
 return rules;
}
function partition(b,i,parts){
 const extent=b.max[i]-b.min[i],fixed=parts.reduce((s,p)=>s+(p.sizeM??0),0),flex=parts.reduce((s,p)=>s+(p.weight??0),0),remaining=extent-fixed;
 // No rescaling of fixed dimensions. Only round-off at the final shared edge.
 const tol=32*Number.EPSILON*Math.max(1,Math.abs(b.min[i]),Math.abs(b.max[i]),fixed,extent);
 check(flex>0?remaining>0:Math.abs(remaining)<=tol,'GRAMMATICA incompatible split lengths');
 let offset=0,lo=b.min[i];
 return parts.map((p,j)=>{
  offset+=p.sizeM??remaining*p.weight/flex;
  const hi=j===parts.length-1?b.max[i]:b.min[i]+offset;
  check(hi-lo>=GRAMMAR_LIMITS.minExtentM&&hi<=b.max[i],'GRAMMATICA degenerate partition');
  const child={min:b.min.slice(),max:b.max.slice()};child.min[i]=lo;child.max[i]=hi;lo=hi;
  return child;
 });
}
function scopedChoice(options,seed,designId,path,ruleId){
 // Existing canonical FNV fingerprint, upper 53 bits mapped to [0,1).
 // Path-addressed choice: no mutable PRNG stream and no execution-order coupling.
 const h=BigInt('0x'+fingerprint(canonical([seed,designId,path,ruleId])));
 const u=Number(h>>11n)/2**53;
 let total=options.reduce((s,o)=>s+o.weight,0),x=u*total;
 for(const o of options){x-=o.weight;if(x<0)return o;}
 return options.at(-1);
}

export function generateMorphologicalDesign(input){
 jsonData(input);fields(input,['designId','revision','seed','bounds','grammar'],['budget']);
 const {designId,revision,seed,bounds,grammar}=input;
 id(designId);integer(revision,1,Number.MAX_SAFE_INTEGER,'revision');integer(seed,0,4294967295,'seed');
 fields(bounds,['min','max']);const root={min:vec(bounds.min,3,-100,100,'GRAMMATICA bounds'),max:vec(bounds.max,3,-100,100,'GRAMMATICA bounds')};
 check(root.max.every((v,i)=>v-root.min[i]>=GRAMMAR_LIMITS.minExtentM&&v-root.min[i]<=LIMITS.dimension),'GRAMMATICA root extent');
 const budget={visits:GRAMMAR_LIMITS.visits,depth:GRAMMAR_LIMITS.depth,solids:GRAMMAR_LIMITS.solids,...input.budget};
 if(input.budget!==undefined)fields(input.budget,[],['visits','depth','solids']);
 for(const k of ['visits','depth','solids'])integer(budget[k],1,GRAMMAR_LIMITS[k],'GRAMMATICA '+k);
 const rules=validateGrammar(grammar),nodes=[{id:'root',kind:'group',transform:transform()}],lineage=[],used=new Set();
 let solidM3=0,voidM3=0,solidCount=0,voidCount=0;
 function visit(ruleId,b,path,parent,depth){
  check(depth<=budget.depth&&lineage.length<budget.visits,'GRAMMATICA expansion budget');
  const r=rules.get(ruleId),key='g:'+fingerprint(canonical([designId,path]));
  check(!used.has(key),'GRAMMATICA lineage ID collision');used.add(key);
  const rec={id:key,parentId:parent,ruleId,kind:r.kind,bounds:b};lineage.push(rec);
  const descend=(target,c,label)=>visit(target,c,[...path,label],key,depth+1);
  switch(r.kind){
   case 'solid':
    check(solidCount<budget.solids,'GRAMMATICA solid budget');
    solidCount++;solidM3+=volume(b);
    rec.role=r.role??null;
    nodes.push({id:key,parentId:'root',kind:'box',sizeM:b.max.map((v,i)=>v-b.min[i]),transform:transform(b.min.map((v,i)=>v+(b.max[i]-v)/2)),materialRef:{...r.materialRef}});
    break;
   case 'void':voidCount++;voidM3+=volume(b);rec.role=r.role??null;break;
   case 'split':{
    const children=partition(b,axisIndex(r.axis),r.parts);
    r.parts.forEach((s,j)=>descend(s.rule,children[j],s.label));break;
   }
   case 'repeat':{
    const i=axisIndex(r.axis),count=Math.max(1,Math.floor((b.max[i]-b.min[i])/r.targetM));
    check(count<=r.maxCount,'GRAMMATICA repeat budget');
    const parts=Array.from({length:count},(_,j)=>({label:'repeat:'+j,weight:1,rule:r.rule}));
    const children=partition(b,i,parts);rec.count=count;
    parts.forEach((s,j)=>descend(s.rule,children[j],s.label));break;
   }
   case 'ifExtent':{
    const i=axisIndex(r.axis),pass=b.max[i]-b.min[i]>=r.atLeastM;
    rec.branch=pass?'then':'otherwise';descend(pass?r.then:r.otherwise,b,rec.branch);break;
   }
   case 'choose':{
    const o=scopedChoice(r.options,seed,designId,path,ruleId);
    rec.branch=o.label;descend(o.rule,b,o.label);break;
   }
  }
 }
 visit(grammar.entry,root,['root'],null,1);
 const rootM3=volume(root),residualM3=solidM3+voidM3-rootM3;
 check(Math.abs(residualM3)<=1e-11*Math.max(rootM3,1e-12),'GRAMMATICA volume closure');
 const design={schemaVersion:1,designId,revision,status:'candidate',rootNodeId:'root',nodes,joints:[],sockets:[]};
 // Ensure the result respects the existing compiler's JSON contract.
 jsonData(design);
 return {version:1,contract:'GRAMMATICA-v1',design,lineage,seed,grammarFingerprint:fingerprint(canonical(grammar)),partition:{rootM3,solidM3,voidM3,residualM3,solidCount,voidCount},physicalEvaluation:'not-performed'};
}
