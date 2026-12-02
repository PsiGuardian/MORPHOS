// RHYTHMOS: derive contractile attachments from the existing anatomical graph.
// This is an abstract regional tissue descriptor, not a muscle/vascular segmentation.
export function contractileAnatomy(g){
 if(g?.anatomia!==1||!Array.isArray(g.regions)||!Array.isArray(g.edges))throw Error('RHYTHMOS anatomy');
 const depth=new Map([[g.source,0]]);for(let n=0;n<g.regions.length;n++)for(const r of g.regions)if(depth.has(r.parent))depth.set(r.id,depth.get(r.parent)+1);
 if(depth.size!==g.regions.length)throw Error('RHYTHMOS disconnected anatomy');
 return {...g,contractile:{version:1,regions:g.regions.map(r=>({id:r.id,attachment:r.attachment,offset:(depth.get(r.id)*16)%256,weight:r.weight})),links:g.edges.map(e=>({from:e.from,to:e.to}))}};
}
