import {height,nearby} from './world.js'
import {distanceTo} from '../ape/parkour.js'
import {distance} from './helper-orders.js'

const solids=[]
export function walkable(x,z,from,r=.39){
  const y=height(x,z)
  if(y<-.6||from!=null&&Math.abs(y-from)>.82)return false
  for(const a of nearby(x,z,2,solids)){
    if(a.plant||a.tree?.gone||a.bottom>y+1.82||a.top<y+.34||a.deck)continue
    if(distanceTo(a,x,z)<r)return false
  }
  return true
}
function segment(start,end,canStep){
  const steps=Math.ceil(distance(start,end)*1.8)
  let h=height(start.x,start.z)
  for(let j=1;j<=steps;j++){
    const x=start.x+(end.x-start.x)*j/steps,z=start.z+(end.z-start.z)*j/steps
    if(!canStep(x,z,h))return false
    h=height(x,z)
  }
  return true
}
// Bounded local A* with a best-effort exit for distant, moving or blocked goals.
export function route(start,end,reach=1,canStep=walkable){
  const d=distance(start,end),stride=.93
  if(d<reach)return []
  const goal={x:end.x+(start.x-end.x)*reach/d,z:end.z+(start.z-end.z)*reach/d}
  if(segment(start,goal,canStep))return [goal]
  const first={x:start.x,z:start.z,i:0,j:0,g:0,h:d,f:d}
  const open=[first],best=new Map([[0,0]])
  let nearest=first
  for(let n=0;n<850&&open.length;n++){
    let pick=0
    for(let k=1;k<open.length;k++)if(open[k].f<open[pick].f)pick=k
    const a=open[pick],last=open.pop()
    if(pick<open.length)open[pick]=last
    if(a.h<nearest.h)nearest=a
    if(a.h<=Math.max(reach,.84))break
    const ground=height(a.x,a.z)
    for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
      if(!dx&&!dz)continue
      const i=a.i+dx,j=a.j+dz,key=i*4096+j,g=a.g+(dx&&dz?1.414:1)*stride
      if(best.has(key)&&best.get(key)<=g)continue
      const x=start.x+i*stride,z=start.z+j*stride
      if(!canStep(x,z,ground)||dx&&dz&&!canStep((x+a.x)/2,(z+a.z)/2,ground))continue
      const h=Math.hypot(x-end.x,z-end.z)
      best.set(key,g);open.push({x,z,i,j,h,g,f:g+h*1.19,parent:a})
    }
  }
  const result=[]
  for(let a=nearest;a.parent;a=a.parent)result.push({x:a.x,z:a.z})
  return result.reverse()
}
export function steering(G){
  const p=G.p,P=G.player,I=G.input
  let last,way=[],stamp=0,slow=0,px=p.x,pz=p.z,bypass=0,side=1
  return function go(to,reach,dt,combat=false){
    const gap=distance(p,to)
    if(gap<=reach){last=null;slow=0;return 'arrived'}
    if(last!==to){
      slow=0;px=p.x;pz=p.z;last=to;stamp=0
    }
    if(Math.hypot(px-p.x,pz-p.z)>.47){px=p.x;pz=p.z;slow=0}
    else slow+=dt
    if(bypass>G.t){
      I.x=side;I.z=-.27
      if(!P.falling)I.pressed.add('jump')
      return 'walking'
    }
    if(slow>2.25){
      last=null;side*=-1;bypass=G.t+.64
      return 'blocked'
    }
    if(stamp<=G.t){
      way=combat&&gap<5?[]:route(p,to,reach*.8);stamp=G.t+1.45
    }
    while(way.length&&distance(way[0],p)<.62)way.shift()
    const q=way[0]||to
    const yaw=Math.atan2(q.x-p.x,p.z-q.z),diff=yaw-P.yaw
    const turn=Math.atan2(Math.sin(diff),Math.cos(diff))
    P.yaw+=turn*(1-Math.exp(-dt*10))
    const effort=Math.min(1,.3+(gap-reach)*.5)
    I.z=Math.cos(yaw-P.yaw)*effort;I.x=Math.sin(yaw-P.yaw)*effort
    if(slow>1.25&&!P.falling&&slow<1.55)I.pressed.add('jump')
    return 'walking'
  }
}
