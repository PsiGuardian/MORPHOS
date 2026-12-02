import test from 'node:test';import assert from 'node:assert/strict';
import {composeGestureSequence,sampleGestureSequence,bindGestureTargets,composeSpatialGesture,analyzeConsortium} from '../src/index.js';
test('C20: generic scalar gesture composition, continuity, native units and arbitrary spatial chain',()=>{
 const channels=[{role:'bend',unit:'rad',min:-1,max:1},{role:'slide',unit:'m',min:0,max:.2}];
 const a={bend:0,slide:0},b={bend:.5,slide:.1},c={bend:1,slide:.2};
 const seq=composeGestureSequence(channels,[{durationS:1,frames:[{timeS:0,targets:a},{timeS:1,targets:b}]},{durationS:1,frames:[{timeS:0,targets:b},{timeS:1,targets:c}]}]);
 assert.deepEqual(sampleGestureSequence(seq,1.5),{bend:.75,slide:.15000000000000002});
 assert.throws(()=>composeGestureSequence(channels,[{durationS:1,frames:[{timeS:0,targets:a},{timeS:1,targets:b}]},{durationS:1,frames:[{timeS:0,targets:a},{timeS:1,targets:c}]}]),/discontinuous/);
 const descriptor={contract:'C20-observed-composition',worldId:'world',physicalRevision:4,joints:[{sourceId:'j1',coordinate:{unit:'rad',value:0,min:-1,max:1}},{sourceId:'j2',coordinate:{unit:'m',value:0,min:0,max:.2}}]};
 assert.equal(bindGestureTargets(seq,1,descriptor,[{role:'bend',jointId:'j1'},{role:'slide',jointId:'j2'}]).status,'geometric-targets-not-commands');
 assert.throws(()=>bindGestureTargets(seq,1,descriptor,[{role:'bend',jointId:'j2'},{role:'slide',jointId:'j1'}]),/limits\/units/);
 const spatial=composeSpatialGesture([{timeS:0,root:[0,0,0],target:[0,-1,0],pole:[1,0,0],lengths:[1,1]},{timeS:1,root:[0,0,0],target:[0,-3,0],pole:[1,0,0],lengths:[1,1]}]);
 assert.equal(spatial.samples[0].solution.reachable,true);assert.equal(spatial.samples[1].solution.reachable,false);
});
test('CNS: recurrent directed graph and structural removal',()=>{
 const exchanges=[];for(const [a,b] of [['a','b'],['b','c'],['c','a']])for(let i=0;i<2;i++)exchanges.push({transactionId:a+b+i,from:a,to:b,payer:a,grams:10,handlingWorkUJ:100,materialRef:{id:'water',revision:1},phase:'liquid'});
 const r=analyzeConsortium({contract:'SYM-C19',exchanges});
 assert.deepEqual(r.strongComponents,[['a','b','c']]);assert.equal(r.edges.length,3);assert.ok(r.removal.every(x=>x.lostEdges===2&&x.physicalResilience===null));
 assert.equal(r.functionalComplementarity,null);assert.equal(analyzeConsortium({contract:'SYM-C19',exchanges},{minTransactions:3}).edges.length,0);
});
