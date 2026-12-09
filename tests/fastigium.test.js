import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generatePitchedRoof as roof} from '../src/form/tectum.js';
import {triangulateSimpleLowerEnvelope} from '../src/geometry/exact-planar.js';
const rect=[[0,0],[8,0],[8,6],[0,6]],concave=[[0,0],[8,0],[8,4],[4,4],[4,8],[0,8]],hole=[[1,1],[2,1],[2,2],[1,2]];
const spec={eaveY:10,ridgeY:13};
function equivalent(args){const a=roof(args),b=roof({...args,partition:'arrangement'});for(const k of ['exactAreaM2','roofSpaceM3','planeCount','kind'])assert.deepEqual(a[k],b[k],k);assert.deepEqual(a,roof(args));return [a,b];}
test('convex local partition preserves exact integral, fewer triangles and ridge',()=>{for(const kind of ['hip','gable','flat']){const [a,b]=equivalent({...spec,rings:[rect],kind,ridgeY:kind==='flat'?10:13});assert(a.roof.length<b.roof.length);if(kind!=='flat')assert(a.creases.length>0);}});
test('simple concave, oblique and reverse winding preserve exact integral',()=>{for(const r of [concave,concave.slice().reverse(),[[0,0],[5,2],[4,7],[-2,5]],[[0,0],[4,0],[8,0],[8,6],[0,6]]])equivalent({...spec,rings:[r],kind:'gable'});});
test('courtyards use general arrangement without changing output',()=>{const [a,b]=equivalent({...spec,rings:[concave,hole],kind:'gable'});assert.deepEqual(a,b);});
test('invalid topology is never accepted by local partition',()=>{for(const r of [[[0,0],[4,4],[0,4],[4,0]],[[0,0],[4,0],[4,4],[0,4],[4,0]],[[0,0],[4,0],[2,0],[4,4],[0,4]]])assert.equal(triangulateSimpleLowerEnvelope(r,[{n:[0,0],c:0}]),null);assert.throws(()=>roof({...spec,rings:[rect],partition:'unknown'}));});
test('coincident fields do not double cover the footprint',()=>{assert.equal(triangulateSimpleLowerEnvelope(rect,[{n:[0,0],c:0},{n:[0,0],c:0}]),null);});
test('near-coincident surveyed vertices keep exact native geometry',()=>{for(const rings of [[[[520.4000000000233,-338.70000000018626],[531,-342.20000000018626],[532.1999999999534,-338.79999999981374],[533.4000000000233,-335.40000000037253],[522.8000000000466,-332.29999999981374]]],[[[848.9000000000233,-776.2999999998137],[844.1999999999534,-771.0999999996275],[849.4000000000233,-766.4000000003725],[854.0999999999767,-771.5999999996275]]]])equivalent({...spec,rings,kind:'auto'});});
