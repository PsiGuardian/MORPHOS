#!/usr/bin/env python3
"""Compile anatomical anchors from the exact historical GLB meshes, offline only."""
import argparse, hashlib, json, struct
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('models',type=Path);p.add_argument('output',type=Path);args=p.parse_args()
profiles={}
for species,filename,names in [('mammoth','ANI-001',['body','head','trunk','leg0','leg1','leg2','leg3','tail']),('bird','ANI-002',['body','head','wing0','wing1']),('fish','ANI-003',['body','eye right','tail']),('wolf','ANI-004',['body','head','leg0','leg1','leg2','leg3','tail'])]:
 data=(args.models/(filename+'.glb')).read_bytes();doc=json.loads(data[20:20+struct.unpack_from('<I',data,12)[0]]);nodes=doc['nodes'];idx={n['name']:i for i,n in enumerate(nodes)};selected={idx[n] for n in names};parents={c:i for i,n in enumerate(nodes) for c in n.get('children',[])}
 def translation(i):
  n=nodes[i];assert not any(k in n for k in ('rotation','scale','matrix'));return n.get('translation',[0,0,0])
 def add(a,b):return [x+y for x,y in zip(a,b)]
 def world(i):return add(world(parents[i]),translation(i)) if i in parents else translation(i)
 def bounds(i,off=(0,0,0)):
  n=nodes[i];out=[]
  if 'mesh' in n:
   for prim in doc['meshes'][n['mesh']]['primitives']:
    a=doc['accessors'][prim['attributes']['POSITION']];out.append((add(off,a['min']),add(off,a['max'])))
  for c in n.get('children',[]):
   if c not in selected:out+=bounds(c,add(off,translation(c)))
  return out
 regions=[]
 for name in names:
  i=idx[name];parent=parents.get(i)
  while parent is not None and parent not in selected:parent=parents.get(parent)
  origin=world(i);parent_name=nodes[parent]['name'] if parent is not None else (None if name=='body' else 'body');parent_origin=world(idx[parent_name]) if parent_name else [0,0,0]
  bb=bounds(i);lo=[min(b[0][k] for b in bb) for k in range(3)];hi=[max(b[1][k] for b in bb) for k in range(3)];center=[(x+y)/2 for x,y in zip(lo,hi)];size=[y-x for x,y in zip(lo,hi)]
  if name=='eye right':center[0]=0 # paired eyes define a single anterior landmark, not an eyeball tissue model
  regions.append(dict(id='head' if name=='eye right' else name,parent=parent_name,origin=[a-b for a,b in zip(origin,parent_origin)],center=center,size=size))
 profiles[species]={'asset':filename+'.glb','sha256':hashlib.sha256(data).hexdigest(),'regions':regions}
args.output.write_text('// Generated offline from historical GLB anchors; geometry, not vascular measurements.\nexport const ANIMAL_ANATOMY = '+json.dumps(profiles,separators=(',',':'))+';\n')
