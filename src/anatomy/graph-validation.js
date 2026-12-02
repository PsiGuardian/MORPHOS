// ANATOMIA v1 tree validator: structural geometry only, not physical certification.
export function validateAnatomicalGraph(g) {
  const fail = reason => { throw new Error('ANATOMIA graph: ' + reason); };
  const id = v => typeof v === 'string' && v.length > 0;
  const vec = (v, positive) => Array.isArray(v) && v.length === 3 && [0,1,2].every(i => Number.isFinite(v[i]) && (!positive || v[i] >= 0));
  if (g?.anatomia !== 1 || g.version !== 1 || !id(g.source) || !Array.isArray(g.regions) || !Array.isArray(g.edges)) fail('schema');
  const regions = new Map();
  for (const r of g.regions) {
    if (!r || !id(r.id) || regions.has(r.id) || !id(r.attachment)) fail('region identity');
    if (!vec(r.position,false) || !vec(r.size,true) || !r.size.some(v=>v>0) || !Number.isFinite(r.weight) || r.weight<=0) fail('region geometry');
    regions.set(r.id,r);
  }
  if (!regions.has(g.source) || regions.get(g.source).parent !== null) fail('source');
  const children = new Map([...regions.keys()].map(k=>[k,[]]));
  for (const r of regions.values()) {
    if (r.id===g.source) continue;
    if (!regions.has(r.parent) || r.parent===r.id) fail('parent');
    children.get(r.parent).push(r.id);
  }
  const visited = new Set([g.source]), queue=[g.source];
  for(let i=0;i<queue.length;i++) for(const child of children.get(queue[i])) {
    if(visited.has(child)) fail('cycle');
    visited.add(child);queue.push(child);
  }
  if(visited.size!==regions.size) fail('disconnected or cyclic parentage');
  const linked=new Set();
  for(const e of g.edges) {
    if(!e || !regions.has(e.from) || !regions.has(e.to) || e.to===g.source || regions.get(e.to).parent!==e.from || linked.has(e.to)) fail('edge topology');
    if(!Number.isFinite(e.length)||e.length<=0||!Number.isFinite(e.radius)||e.radius<=0) fail('edge geometry');
    linked.add(e.to);
  }
  if(linked.size!==regions.size-1) fail('missing edge');
  return g;
}
