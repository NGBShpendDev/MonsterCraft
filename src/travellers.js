// Place travellers on dry ground without blocking road centres or chest lids.
import {passes} from './frontier.js'
import {roads,settlements,settlementAt,denAt,start} from './layout.js'
import {height,slopeAt,nearby} from './world.js'
import {treesNear} from './flora.js'
import {hash} from './noise.js'

const {cos,sin,atan2,hypot,PI}=Math
const wares=['wood','fruit','herbs','fish','arms','egg','pots','cloth']
const advice=[
  'The market smith works south of the great tree. Look for Koda by the stalls.',
  'Every pier in Lanternrest has a guild seal. Eight seals earn a purse of gold.',
  'A moss stag will come close for the right bait. Approach while it’s calm.',
  'Find a village fire before dusk. A cooked supper will carry you much farther.',
  'The captain waits at the south canal crossing. Fifteen coins buys passage.',
  'Blue smoke on the inner quay marks a bench or a fire. Both are free to use.'
]
export function travellers(town){
  const spots=[]
  function clear(x,z){
    if(height(x,z)<.65||slopeAt(x,z)>.21||denAt(x,z,14)||treesNear(x,z,2.1).length)return false
    if(nearby(x,z,1).some(s=>hypot(s.x-x,s.z-z)<(s.r||.4)+.65))return false
    if(town.chests.some(q=>hypot(q.x-x,q.z-z)<2.25))return false
    return !spots.some(s=>hypot(s.x-x,s.z-z)<3.6)
  }
  function lodge(x,z,r,a,region,merchant){
    for(let j=0;j<16;j++){
      const angle=a+j*2.4,dist=r+.38*(j%4),px=x+cos(angle)*dist,pz=z+sin(angle)*dist
      if(!clear(px,pz))continue
      const n=spots.length
      const to=settlements.reduce((u,v)=>hypot(u.x-px,u.z-pz)<hypot(v.x-px,v.z-pz)?u:v)
      spots.push({town:'wild',x:px,z:pz,yaw:atan2(x-px,z-pz),role:merchant?'vendor':'guide',
        title:merchant?'Travelling merchant':region,kind:wares[n%wares.length],destination:to,
        lines:[advice[n%advice.length],to.name+' is the closest settlement. I can mark the way on your map.']})
      return true
    }
  }
  lodge(start.x,start.z,4.5,PI*.09,'Trail guide',false)
  lodge(start.x,start.z,5.3,2.83,'Camp trader',true)
  for(const [i,p] of town.pois.entries()){
    lodge(p.x,p.z,p.kind==='tower'?6.8:5,hash(i,88,4)*6.28,
      ({ruin:'Relic hunter',camp:'Camp scout',tower:'Lookout',grove:'Herbalist',hermit:'Marsh keeper'})[p.kind],i%3===1)
  }
  for(const road of roads){
    for(let k=1;k<road.length;k++){
      const [x,z]=road[k-1],dx=road[k][0]-x,dz=road[k][1]-z,count=Math.max(1,Math.round(hypot(dx,dz)/72))
      for(let j=0;j<count;j++){
        const t=(j+.5)/count,px=x+t*dx,pz=z+t*dz
        if(settlementAt(px,pz,10)||denAt(px,pz,12))continue
        lodge(px,pz,2.45,atan2(dz,dx)+(j%2?1:-1)*PI/2,'Trail guide',spots.length%4===0)
      }
    }
  }
  return spots
}

// Keep the original road and village resident roster in its old order.
export function wayfinders(){
  return passes.map((p,i)=>{
    const next=passes[(i+1)%passes.length]
    return {town:'wild',role:'guide',title:p.name+' guide',destination:next,
      x:p.x-5.5,z:p.z-3.6,yaw:1.15,
      lines:['Follow the high trail to '+next.name+'. I can mark the next waypost.',
        'Use the cooking fire beside the shelter before heading back out.']}
  })
}
