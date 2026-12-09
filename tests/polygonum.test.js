import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generatePolygonalEnvelope as build} from '../src/form/polygonum.js';
const outer=[[0,0],[8,0],[8,6],[0,6]],hole=[[2,2],[4,2],[4,4],[2,4]];
const make=(rings,constraints=[])=>build({rings,baseY:2,topY:5,constraints});
function closed(r){const edges=new Map();for(const list of [r.floor,r.roof,r.walls])for(let i=0;i<list.length;i+=3){const [a,b,c]=list.slice(i,i+3);for(const [u,v] of [[a,b],[b,c],[c,a]]){const k=[u,v].sort((a,b)=>a-b).join(':');const e=edges.get(k)??[0,0];e[0]++;e[1]+=u<v?1:-1;edges.set(k,e);}}assert.ok([...edges.values()].every(([n,s])=>n===2&&s===0));}
test('courtyard and oriented closed shell',()=>{const r=make([outer,hole]);assert.deepEqual(r.exactAreaM2,{n:'44',d:'1'});assert.deepEqual(r.exactEnvelopeM3,{n:'132',d:'1'});closed(r);assert.equal(r.facades.length,8);});
test('concavity and orientation independent area',()=>{const p=[[0,0],[5,0],[5,2],[2,2],[2,5],[0,5]];for(const ring of [p,p.slice().reverse()]){const r=make([ring]);assert.deepEqual(r.exactAreaM2,{n:'16',d:'1'});closed(r);}});
test('constraint preserves area and conforming closed boundary',()=>{const a=make([outer]),b=make([outer],[{id:'cut',a:[3,0],b:[3,6]}]);assert.deepEqual(a.exactAreaM2,b.exactAreaM2);assert.ok(b.planarTriangles>a.planarTriangles);closed(b);});
test('reject outside hole, touching hole, crossing ring and duplicate points',()=>{for(const r of [[outer,[[9,1],[10,1],[10,2],[9,2]]],[outer,[[0,1],[2,1],[2,2],[0,2]]],[[[0,0],[4,4],[0,4],[4,0]]],[[[0,0],[4,0],[4,0],[0,4]]]])assert.throws(()=>make(r));});
test('determinism and nonphysical contract',()=>{const a=make([outer,hole]),b=make([outer,hole]);assert.deepEqual(a,b);assert.equal(a.physicalEvaluation,'not-performed');});
