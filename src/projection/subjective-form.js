// A perceptual representation descriptor, never a body, a collider or an item.
export function subjectiveForm(stimulus){
 if(stimulus?.kind!=='visual'||stimulus.source!=='fictional-wave'||!Number.isFinite(stimulus.strength)||stimulus.strength<=0||stimulus.strength>1)return null;
 return {version:1,primitive:'sphere',radiusM:.25+.2*stimulus.strength,offsetM:.8,color:0xe9bf7c,opacity:.2+.55*stimulus.strength};
}
