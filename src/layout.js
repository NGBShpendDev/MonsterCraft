// The map. North is -z. One metre per unit, water at y = 0.
import {onWharf} from './boroughs.js'
import {extent,passes} from './frontier.js'
export const size=extent,half=size/2
export const city={id:'city',name:'Lanternrest',x:0,z:0,r:122,y:1.7,blurb:'The market city'}
export const villages=[
  {id:'mossmere',name:'Mossmere',x:-392,z:214,r:44,y:1.5,trade:'herbs',blurb:'Herb gatherers of the Lantern Swamp'},
  {id:'reedhollow',name:'Reedhollow',x:404,z:286,r:46,y:1.4,trade:'fish',blurb:'Fishers on the reed flats'},
  {id:'canopy',name:"Canopy's Rest",x:-344,z:-330,r:44,y:15,trade:'wood',blurb:'Woodcutters under the great trees'},
  {id:'saltroot',name:'Saltroot',x:548,z:-96,r:42,y:1.6,trade:'salt',blurb:'A dock among the mangroves'},
  {id:'highstone',name:'Highstone',x:112,z:-470,r:44,y:33,trade:'ore',blurb:'Miners below the old temple'}
]
export const settlements=[city,...villages]
export const start={x:26,z:262,yaw:0}
export const dens=[
  {id:'toad',x:-150,z:392,r:26,name:'Bloatback Hollow'},
  {id:'gatorking',x:-292,z:520,r:34,name:"The Gator King's Wallow"},
  {id:'spider',x:-560,z:-116,r:30,name:'Silkfall Hollow'},
  {id:'serpent',x:600,z:128,r:34,name:'Serpent Shallows'},
  {id:'turtle',x:276,z:566,r:34,name:'Snapper Flats'},
  {id:'heron',x:300,z:-236,r:32,name:'Stormwing Mere'},
  {id:'witch',x:-590,z:470,r:32,name:'Gloom Fen'},
  {id:'colossus',x:322,z:-560,r:38,name:'The Broken Court'}
]
export const temple={x:-40,z:-618,r:44,y:46}
// Roads are polylines through control points. The baker smooths them.
export const roads=[
  [[0,122],[14,190],[26,262],[70,330],[190,340],[300,310],[366,292]],
  [[26,262],[-70,300],[-190,270],[-300,236],[-350,220]],
  [[-122,0],[-190,-40],[-250,-150],[-300,-240],[-330,-292]],
  [[122,0],[210,-20],[330,-70],[450,-80],[508,-94]],
  [[0,-122],[14,-210],[60,-300],[40,-390],[96,-428]],
  [[112,-512],[60,-560],[-6,-590]],
  [[404,330],[360,430],[300,520]],
  [[508,-60],[560,30],[590,90]],
  [[-190,270],[-160,330],[-150,370]],
  [[-392,256],[-360,380],[-300,470]],
  [[-430,220],[-520,330],[-575,440]],
  [[-388,-330],[-480,-250],[-540,-150]],
  [[210,-20],[250,-120],[290,-206]],
  [[150,-480],[230,-520],[290,-540]]
]
// The river leaves the highlands, feeds the city lagoon and ends at sea.
export const rivers=[
  {w:9,p:[[210,-640],[190,-540],[214,-420],[150,-330],[120,-230],[150,-150],[92,-108]]},
  {w:13,p:[[-88,108],[-120,190],[-60,350],[-90,460],[-40,580],[-70,768]]},
  {w:11,p:[[116,60],[210,110],[330,150],[460,170],[600,140],[768,170]]},
  {w:8,p:[[-108,-50],[-230,-20],[-360,40],[-470,90],[-600,60],[-768,90]]}
]
export const biomes=['Lantern Swamp','Deep Jungle','Mangrove Coast','Ruin Highlands','Gloom Fen']
const bump=(x,z,a,b,r)=>Math.exp(-((x-a)**2+(z-b)**2)/(r*r))
export function weights(x,z){
  const w=[.34+bump(x,z,-200,330,330)+.7*bump(x,z,160,260,240),1.25*bump(x,z,-430,-260,330)+.8*bump(x,z,230,-200,210),
    1.25*bump(x,z,600,60,300)+.9*bump(x,z,330,560,260),1.5*bump(x,z,120,-590,290)+.5*bump(x,z,420,-520,220),1.35*bump(x,z,-610,500,240)]
  const edge=Math.max(Math.abs(x),Math.abs(z))
  if(edge>668){
    const t=Math.min(1,(edge-668)/258)
    for(let i=0;i<5;i++)w[i]*=1-.91*t
    for(const p of passes)w[p.biome]+=1.24*t*bump(x,z,p.x,p.z,643)
    w[0]+=.085*t
  }
  let sum=0;for(let i=0;i<5;i++){w[i]=w[i]**3;sum+=w[i]}
  for(let i=0;i<5;i++)w[i]/=sum
  return w
}
export function biomeAt(x,z){const w=weights(x,z);let k=0;for(let i=1;i<5;i++)if(w[i]>w[k])k=i;return k}
export const oldSettlementAt=(x,z,pad=0)=>settlements.find(s=>Math.hypot(x-s.x,z-s.z)<s.r+pad)
export const settlementAt=(x,z,pad=0)=>oldSettlementAt(x,z,pad)||(onWharf(x,z,pad)?city:undefined)
export const denAt=(x,z,pad=0)=>dens.find(s=>Math.hypot(x-s.x,z-s.z)<s.r+pad)
// Inside the city walls. Canal, bridges and streets share these numbers.
export const plan={plaza:36,inner:[41,57],canal:[64,75],outer:[80,108],wall:116,spokes:6,gates:[Math.PI/2,0,-Math.PI/2,Math.PI]}
