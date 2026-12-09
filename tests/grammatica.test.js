import test from 'node:test';
import assert from 'node:assert/strict';
import {generateMorphologicalDesign} from '../src/form/grammatica.js';
import {compileShape} from '../src/geometry/compiler.js';
import {generateShell,shellGrammar,demoRegistry} from '../examples/grammatica-shell.mjs';
import {canonical} from '../src/core/validation.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(a),Math.abs(b)),`${a} != ${b}`);
const mat={id:'demo-light',revision:1};
const base={designId:'g',revision:1,seed:1,bounds:{min:[-2,0,-1],max:[4,3,2]},grammar:{version:1,entry:'start',rules:[{id:'start',kind:'split',axis:'x',parts:[{label:'solid',rule:'solid',sizeM:2},{label:'void',rule:'void',weight:1}]},{id:'solid',kind:'solid',materialRef:mat},{id:'void',kind:'void'}]}};
const leaves=r=>r.lineage.filter(n=>['solid','void'].includes(n.kind));
function checkPartition(r){
 const l=leaves(r);let sum=0;
 for(let i=0;i<l.length;i++){
  const a=l[i].bounds;sum+=a.max.reduce((s,v,k)=>s*(v-a.min[k]),1);
  for(let j=0;j<i;j++){
   const b=l[j].bounds;
   assert.ok(a.max.some((v,k)=>v<=b.min[k]||b.max[k]<=a.min[k]),'overlapping interiors');
  }
 }
 near(sum,r.partition.rootM3);
 const compiled=compileShape(r.design,demoRegistry());
 near(compiled.parts.reduce((s,p)=>s+p.volumeM3,0),r.partition.solidM3);
 assert.equal(compiled.physicalEvaluation,'not-performed');
 assert.equal(compiled.volume.occupiedM3,null);
 assert.equal(compiled.parts.length,r.partition.solidCount);
 return compiled;
}
test('fixed and weighted partitions close with shared boundaries and native compilation',()=>{
 const snapshot=canonical(base),r=generateMorphologicalDesign(base);
 near(r.partition.rootM3,54);near(r.partition.solidM3,18);near(r.partition.voidM3,36);
 assert.equal(leaves(r)[0].bounds.max[0],leaves(r)[1].bounds.min[0]);checkPartition(r);
 assert.equal(canonical(base),snapshot);
});
test('all fixed splits preserve dimensions within numeric roundoff',()=>{
 const d=structuredClone(base);d.grammar.rules[0].parts[1]={label:'void',rule:'void',sizeM:4};
 assert.deepEqual(generateMorphologicalDesign(d).partition,generateMorphologicalDesign(base).partition);
 d.grammar.rules[0].parts[1].sizeM=3;assert.throws(()=>generateMorphologicalDesign(d),/incompatible/);
});
test('weighted split refuses zero remainder, thin cells and duplicate labels',()=>{
 for(const edit of [d=>d.grammar.rules[0].parts[0].sizeM=6,d=>d.grammar.rules[0].parts[0].sizeM=5.999999,d=>d.grammar.rules[0].parts[1].label='solid']){
  const d=structuredClone(base);edit(d);assert.throws(()=>generateMorphologicalDesign(d),/GRAMMATICA/);
 }
});
test('bounded recursion and limits reject entire generation, no partial candidate',()=>{
 const d=structuredClone(base);d.grammar.rules[0].parts[0].rule='start';
 d.grammar.rules[0].parts[0]={label:'solid',rule:'start',weight:1};
 assert.throws(()=>generateMorphologicalDesign({...d,budget:{depth:4}}),/expansion budget/);
 assert.throws(()=>generateShell({widthM:50}),/repeat budget/);
 assert.throws(()=>generateMorphologicalDesign({...base,budget:{visits:2}}),/expansion budget/);
 assert.throws(()=>generateMorphologicalDesign({...base,budget:{solids:0}}),/solids/);
});
test('validates unreachable rules, schema and dangling references before evaluation',()=>{
 for(const edit of [d=>d.grammar.rules.push({id:'invalid',kind:'exec'}),d=>d.grammar.rules[0].parts[1].rule='missing',d=>d.grammar.rules.push(d.grammar.rules[0]),d=>d.seed=-1,d=>d.grammar.rules[1].extra=true]){
  const d=structuredClone(base);edit(d);assert.throws(()=>generateMorphologicalDesign(d));
 }
});
test('shell yields actual empty door, window and room scopes with no material occupying them',()=>{
 const r=generateShell();const c=checkPartition(r),l=leaves(r);
 assert.equal(l.filter(x=>x.role==='door').length,1);assert.equal(l.filter(x=>x.role==='window').length,2);
 assert.equal(l.filter(x=>x.role==='room').length,1);
 const room=l.find(x=>x.role==='room');near(room.bounds.min[0],.2);near(room.bounds.max[0],7.8);
 assert.ok(c.parts.length>1);assert.equal(r.design.status,'candidate');
 for(const n of r.lineage.filter(x=>x.parentId!==null))assert.ok(r.lineage.some(p=>p.id===n.parentId));
});
test('dimension conditions avoid impossible windows and doors in small shell',()=>{
 const r=generateShell({widthM:3,heightM:2.2});checkPartition(r);assert.equal(leaves(r).filter(x=>['window','door'].includes(x.role)).length,0);
});
test('stable path-addressed variants, repeatable output and independent rule order',()=>{
 const a=generateShell({seed:42});assert.deepEqual(a,generateShell({seed:42}));
 const designs=new Set(Array.from({length:32},(_,seed)=>canonical(generateShell({seed}).design)));
 assert.ok(designs.size>1);
 const reversed={...shellGrammar,rules:shellGrammar.rules.slice().reverse()};
 const x=generateMorphologicalDesign({designId:'demo-shell',revision:1,seed:42,bounds:{min:[0,0,0],max:[8,3.5,6]},grammar:reversed});
 assert.deepEqual(a.design,x.design);assert.deepEqual(a.lineage,x.lineage);
});
test('128 varied shell dimensions: all leaves disjoint, volume and native compiler agree',()=>{
 for(let i=0;i<128;i++){const r=generateShell({designId:'shell-'+i,seed:i,widthM:3+(i%24)*.4,heightM:2.2+(i%8)*.25,depthM:3+(i%13)*.5});checkPartition(r);}
});
test('selective plugin exposes the same grammar function',async()=>{
 const {loadCapability}=await import('../plugin.js');
 const fn=await loadCapability('form.generateMorphologicalDesign');
 assert.deepEqual(fn(base),generateMorphologicalDesign(base));
});

test('compiled box bounds preserve scope endpoints within Float64 arithmetic tolerance',()=>{
 const r=generateShell(),c=compileShape(r.design,demoRegistry());
 const byId=new Map(r.lineage.map(n=>[n.id,n]));
 for(const part of c.parts)for(const edge of ['min','max'])for(let i=0;i<3;i++)
  assert.ok(Math.abs(part.bounds[edge][i]-byId.get(part.nodeId).bounds[edge][i])<=1e-12);
});
test('all-void scope has no primitives and a full void volume',()=>{
 const d=structuredClone(base);d.grammar.entry='void';const r=generateMorphologicalDesign(d);
 assert.equal(r.partition.solidCount,0);assert.equal(r.partition.voidM3,54);
 checkPartition(r);
});
test('missing material is refused by native compiler, not invented by grammar',()=>{
 const d=structuredClone(base);d.grammar.rules[1].materialRef.id='unknown';
 const r=generateMorphologicalDesign(d);assert.throws(()=>compileShape(r.design,demoRegistry()),/Missing material/);
});
test('native compiler and grammar selective capabilities cooperate',async()=>{
 const {loadCapability}=await import('../plugin.js');
 const build=await loadCapability('form.generateMorphologicalDesign'),compile=await loadCapability('geometry.compileShape');
 assert.deepEqual(compile(build(base).design,demoRegistry()),compileShape(generateMorphologicalDesign(base).design,demoRegistry()));
});
