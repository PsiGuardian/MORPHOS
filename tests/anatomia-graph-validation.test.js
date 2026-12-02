import test from 'node:test';
import assert from 'node:assert/strict';
import {validateAnatomicalGraph} from '../src/anatomy/graph-validation.js';
const region=(id,parent)=>({id,parent,attachment:id,position:[0,0,0],size:[1,1,1],weight:1});
const graph=()=>({version:1,anatomia:1,source:"a",regions:[region("a",null),region("b","a"),region("c","b")],edges:[{from:"a",to:"b",length:1,radius:.1},{from:"b",to:"c",length:1,radius:.1}]});
const cases=[["valid",g=>{},true],
["duplicate",g=>g.regions[2].id="b",false],
["cycle",g=>g.regions[1].parent="c",false],
["missing edge",g=>g.edges.pop(),false],
["nonfinite",g=>g.regions[0].position[0]=Infinity,false],
["negative radius",g=>g.edges[0].radius=-1,false],
["wrong edge",g=>g.edges[1].from="a",false],
["second root",g=>g.regions[1].parent=null,false],
["unknown parent",g=>g.regions[1].parent="z",false],
["sparse vector",g=>delete g.regions[0].size[1],false],
["zero dimensions",g=>g.regions[0].size=[0,0,0],false],
["reordered",g=>g.regions.reverse(),true]];
for(const [name,mutate,expected] of cases) test('ANATOMIA '+name,()=>{const g=graph();mutate(g);if(expected)assert.equal(validateAnatomicalGraph(g),g);else assert.throws(()=>validateAnatomicalGraph(g),/ANATOMIA graph:/);});
