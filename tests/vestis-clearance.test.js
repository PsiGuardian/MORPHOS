import test from 'node:test';
import assert from 'node:assert/strict';
import {clearEquipmentVertices,identity,matrix,transform} from '../src/index.js';
const body={instances:[{partId:'torso',meshKey:'ellipsoid:near',matrix:matrix(transform([0,0,0],[0,0,0,1],[1,1,1]))}]};
const equipment={status:'projected',parts:[{nodeId:'cloth',positions:[.48,0,0,.7,.1,0,.7,0,.1],indices:[0,1,2],matrix:identity()}]};
test('clearance resolves shallow vertex penetration without mutating input',()=>{const before=JSON.stringify(equipment),r=clearEquipmentVertices(equipment,body,{bodyPartIds:['torso'],clearanceM:.01,maxDisplacementM:.08});assert.equal(r.clearance.correctedVertices,1);assert.equal(r.clearance.unresolvedVertices,0);assert.ok(Math.abs(r.parts[0].positions[0]-.51)<1e-12);assert.equal(JSON.stringify(equipment),before);assert.equal(r.collisionEvaluation,'not-certified');});
test('clearance reports displacement-budget failures instead of claiming success',()=>{const r=clearEquipmentVertices(equipment,body,{bodyPartIds:['torso'],maxDisplacementM:.001});assert.equal(r.clearance.unresolvedVertices,1);assert.equal(r.clearance.correctedVertices,0);assert.throws(()=>clearEquipmentVertices({...equipment,status:'unavailable'},body,{bodyPartIds:['torso']}));});
