// Placement uses the actual board heights, including the upper storeys of
// a house. A plan is checked as a whole before anything leaves the pack.
import {height,nearby} from './world.js'
import {half,settlementAt,denAt} from './layout.js'
import {pieces} from './items.js'
import {expand} from './blueprints.js'
import {distanceTo} from '../ape/parkour.js'
const {abs,min,max,round,hypot,sin,cos,PI}=Math
export const parts=new Map(pieces.map(p=>[p.id,p]))
export const edgeKind=new Set(['wall','window','leaded','door','half','stonewall','fence','spikes','gable','pediment','parapet','gate'])
export const tall=new Set(['wall','window','leaded','door','stonewall','gate'])
export const deck=p=>p.k==='floor'||p.k==='foundation'
const mat=k=>k==='runner'||k==='sunrug'
export const zone=(x,z)=>abs(x)>half-2||abs(z)>half-2?'Beyond the mire':
  settlementAt(x,z,3)?'This ground belongs to '+settlementAt(x,z,3).name:denAt(x,z,-4)?'Nothing stands long in a den':null
export function bounds(b,made){
  const yaw=b.r*PI/2+(b.a||0),c=cos(yaw),s=sin(yaw)
  const box=made.get(b.k).g.boundingBox
  const x=(box.min.x+box.max.x)/2,z=(box.min.z+box.max.z)/2
  return {x:b.x+c*x+s*z,z:b.z+c*z-s*x,c,s,w:(box.max.x-box.min.x)/2,d:(box.max.z-box.min.z)/2}
}
export function overlaps(a,b){
  const dx=a.x-b.x,dz=a.z-b.z,c=abs(a.c*b.c+a.s*b.s),s=abs(a.c*b.s-a.s*b.c)
  const apart=(p,q)=>abs(dx*p.c-dz*p.s)>=p.w+q.w*c+q.d*s-.045||abs(dx*p.s+dz*p.c)>=p.d+q.d*c+q.w*s-.045
  return !apart(a,b)&&!apart(b,a)
}
export function placement(G,B){
  const solids=[],local=[]
  function planSpot(plan,hit,r){
    const x=round(hit.x/1.5)*1.5,z=round(hit.z/1.5)*1.5
    const tiles=expand(plan,{x,z,y:0,r,id:'ghost'}).filter(deck)
    let low=Infinity,high=-Infinity,why
    const actors=G.players()
    for(const t of tiles){
      for(const dx of [-1.48,0,1.48])for(const dz of [-1.48,0,1.48]){
        const h=height(t.x+dx,t.z+dz)
        low=min(low,h);high=max(high,h)
        why||=zone(t.x+dx,t.z+dz)
      }
      for(const actor of actors)if(abs(actor.pos.x-t.x)<1.92&&abs(actor.pos.z-t.z)<1.92)why||='Step clear of the footprint'
      for(const s of nearby(t.x,t.z,3,solids)){
        if(!s.built&&distanceTo(s,t.x,t.z)<1.5)why||=s.tree?'Clear the trees first':'Choose open ground'
      }
      for(const p of B.nearby(t.x,t.z,3,local))if(abs(t.x-p.x)<(deck(p)?2.96:1.66)&&abs(t.z-p.z)<(deck(p)?2.96:1.66))why||='Clear the footprint first'
    }
    if(low<-.25||high-low>1.45)why||='Find flatter, drier ground'
    if(hypot(x-G.p.x,z-G.p.z)>11)why||='Move closer'
    return {x,z,y:max(high,0)+.22,r,ok:!why,why}
  }
  function freeSpot(p,hit,rot){
    const step=v=>B.grid?round(v*4)/4:v
    const x=step(hit.x),z=step(hit.z),a=rot*PI/4-(B.grid?0:G.player.yaw)
    let y=height(x,z),why
    B.nearby(x,z,4,local)
    for(const q of local)if(deck(q)&&abs(x-q.x)<=1.5&&abs(z-q.z)<=1.5&&q.y<=hit.y+.6&&q.y>y)y=q.y
    const spot={k:p.id,x,y,z,r:0,a},rect=bounds(spot,B.made)
    if(hypot(x-G.p.x,z-G.p.z)>9||abs(y-G.p.y)>8)why='Move closer'
    else if(y<-.25)why='Place above the water'
    else if(!mat(p.id)&&distanceTo(rect,G.p.x,G.p.z)<.3&&abs(y-G.p.y)<1.6)why='Step clear of the furniture'
    for(const q of local){
      if(why||q===B.moving||abs(q.y-y)>1.6||abs(x-q.x)>4||abs(z-q.z)>4)continue
      if((parts.get(q.k).free||edgeKind.has(q.k)||q.k==='stairs')&&mat(q.k)===mat(p.id)&&overlaps(rect,bounds(q,B.made)))why='Already occupied'
    }
    if(!why&&y>height(x,z)+.1){
      for(const u of [-1,1])for(const v of [-1,1]){
        const X=rect.x+u*rect.c*rect.w+v*rect.s*rect.d,Z=rect.z-u*rect.s*rect.w+v*rect.c*rect.d
        if(!B.nearby(X,Z,1.52,local).some(q=>deck(q)&&abs(q.y-y)<.1&&abs(X-q.x)<=1.52&&abs(Z-q.z)<=1.52))why='Keep the whole piece on the floor'
      }
    }
    return {...spot,ok:!why,why}
  }
  return {planSpot,freeSpot}
}
