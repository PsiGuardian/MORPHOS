import {design,node,registry} from '../fixtures.js';
const plate=()=>node('plate','sheet',{contourM:[[-.5,-.4],[.5,-.4],[.5,.4],[-.5,.4]],thicknessM:.035});
const strand=(i)=>node('strand'+i,'tube',{pathM:[[i*.04,0,0],[i*.04,1.3,0]],radiusM:.005},[0,0,0],i%2?'material:lab-amber':'material:lab-27');
export const cases=()=>[
 {name:'cut',design:design([plate()]),op:{kind:'cut',nodeId:'plate',axis:'x',atM:.08,kerfM:.045},view:{azimuth:35,elevation:50,resolution:256}},
 {name:'drill',design:design([plate()]),op:{kind:'drill',nodeId:'plate',centerM:[.08,0],radiusM:.19,segments:24},view:{azimuth:35,elevation:65,resolution:256}},
 {name:'fold',design:design([plate()]),op:{kind:'fold',nodeId:'plate',atM:0,angleDeg:70},view:{azimuth:40,elevation:25,resolution:256}},
 {name:'wind',design:design([strand(0)]),op:{kind:'wind',nodeId:'strand0',radiusM:.045,turns:3},view:{azimuth:40,elevation:15,resolution:256}},
 {name:'braid',design:design([strand(0),strand(1),strand(2)]),op:{kind:'braid',nodeIds:['strand0','strand1','strand2'],radiusM:.045,turns:3},view:{azimuth:40,elevation:15,resolution:256}},
 {name:'plait',design:design([strand(0),strand(1),strand(2)]),op:{kind:'plait',nodeIds:['strand0','strand1','strand2'],spacingM:.065,clearanceM:.04,cycles:1},view:{azimuth:0,elevation:0,resolution:256}},
 {name:'stack',design:design([plate(),node('layer','box',{sizeM:[.75,.045,.6]},[.1,0,0],'material:lab-amber'),node('top','box',{sizeM:[.45,.055,.35]})]),op:{kind:'stack',nodeIds:['plate','layer','top'],baseM:[0,0,0],gapM:.045},view:{azimuth:35,elevation:25,resolution:256}},
 {name:'assemble',design:design([plate(),node('element','ellipsoid',{sizeM:[.4,.4,.4]},[0,.21,0],'material:lab-amber')]),op:{kind:'assemble',nodeIds:['plate','element'],groupId:'assembly'},view:{azimuth:35,elevation:25,resolution:256}}
];
export {registry};
