// CIRCULATIO v1: coarse anatomical graphs, metres; design presets, not measured vasculature.
const shapes={human:[1.7,.32,.18],mammoth:[3.4,1.15,.85],wolf:[.8,.65,.22],bird:[.32,.22,.28],fish:[.24,.42,.12]};
export function circulationAnatomy(species){
 if(!Object.hasOwn(shapes,species))throw Error('MORPHOS unknown circulation anatomy');
 const [h,l,w]=shapes[species],upright=species==='human';
 const regions=[{id:'core',position:[0,h*.55,0],weight:40},{id:'head',position:upright?[0,h*.9,0]:[0,h*.72,l],weight:20},{id:'left',position:[-w,h*.35,upright?0:-l*.35],weight:20},{id:'right',position:[w,h*.35,upright?0:-l*.35],weight:20}];
 const edges=regions.slice(1).map((r,i)=>({from:'core',to:r.id,length:Math.hypot(...r.position.map((x,j)=>x-regions[0].position[j])),radius:h*(i===0?.025:.02)}));
 return {version:1,species,source:'core',regions,edges};
}
