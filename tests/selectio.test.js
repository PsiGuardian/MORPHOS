import test from 'node:test';
import assert from 'node:assert/strict';
import {paretoMorphologies} from '../src/index.js';
const objectives=[{metric:'forwardDisplacementM',direction:'max'},{metric:'workSpentUJ',direction:'min'}];
const row=(id,d,w)=>({id,differences:{forwardDisplacementM:d,workSpentUJ:w}});
test('SEL: exact Pareto tradeoffs, ties, missing measurements and baseline',()=>{
 const r=paretoMorphologies([row('baseline',0,0),row('a',1,5),row('b',2,5),row('tie',2,5),row('c',1,10),row('missing',3,null)],objectives);
 assert.deepEqual(r.front,['b','baseline','tie']);
 assert.deepEqual(r.excluded,[{id:'missing',missing:['workSpentUJ']}]);
 assert.deepEqual(r.relations.find(x=>x.id==='a').dominatedBy,['b','tie']);assert.equal(r.selection,null);
 assert.throws(()=>paretoMorphologies([row('a',1,0),row('a',0,0)],objectives),/duplicate/);
 assert.throws(()=>paretoMorphologies([row('a',1,0)],[{metric:'fitness',direction:'max'}]),/objective/);
});
