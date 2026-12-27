// All times use the simulation clock. The buffer remembers a press during
// recovery, never a held key from before the attack or roll.
const {max,min,sin,cos,hypot}=Math
export const parryTime=.24,quickTime=.85,breakTime=.8
export function createGuard(G){
  const P=G.player,S=G.stats
  let down=false,queued,open,spent,broken,again,follow,source,receipt
  const api={
    get last(){return receipt},
    get recovery(){return max(0,broken-G.t)},
    get window(){return P.guarding&&!spent?max(0,open-G.t):0},
    clear(){
      down=false;queued=open=broken=again=follow=-Infinity
      source=receipt=null;spent=true;P.guarding=false;P.guardAt=-Infinity
    },
    lower(){
      queued=open=-Infinity;spent=true;P.guarding=false
    },
    input(held,tap,ready,bufferable){
      const now=G.t,fresh=!down&&(held||tap)
      down=held
      if(fresh&&now>=again&&now>=broken&&S.stamina>1&&(ready||bufferable))queued=now+.16
      if(!ready||now<broken||S.stamina<=1){
        if(!bufferable||now<broken||S.stamina<=1)api.lower()
        P.guarding=false
        return
      }
      if(queued>=now){
        queued=-Infinity;open=now+parryTime;P.guardAt=now
        again=now+.32;spent=false
      }
      // A short tap remains active through the parry beat. A held guard
      // can resume after a roll, but only a new press earns a fresh beat.
      P.guarding=held||(!spent&&open>now)
    },
    take(e,damage,from){
      if(!P.guarding||G.t<broken)return null
      const yaw=G.hero.root.rotation.y
      const x=(from?.x??G.p.x)-G.p.x,z=(from?.z??G.p.z)-G.p.z,d=hypot(x,z)
      const front=d<.04?1:(x*sin(yaw)+z*cos(yaw))/d
      const side=d<.04?0:(x*cos(yaw)-z*sin(yaw))/d
      const braced=front>=.5,perfect=api.window>0
      // A tight spread from one caster can be swept aside in one motion.
      // Only the first contact pays charge, stun or a counter opportunity.
      const swept=!!e&&e===source&&follow>G.t
      if(perfect){spent=true;source=e;follow=G.t+.12}
      const cost=perfect||swept?0:(8+damage*.45)*(braced?.7:1)
      S.stamina=max(0,S.stamina-cost);S.rest=.8
      const broke=S.stamina<=0
      if(broke){api.lower();broken=G.t+breakTime;P.hurt=.46;source=null}
      return receipt={perfect,swept,braced,side,cost,broke,kick:perfect||swept?0:braced?1.1:2.5}
    },
    hint(threat){
      if(!threat||threat.left>.65||P.dead||P.mount)return ''
      if(G.save.school==='bow'||api.recovery||S.stamina<=1)return 'Dodge'
      if(api.window>threat.left)return 'Parry'
      if(P.guarding)return 'Block'
      if(G.t<again||P.busy()||P.falling||G.combat.action)return ''
      return threat.left<=parryTime?(threat.reflect?'X reflect':'X parry'):''
    }
  }
  api.clear()
  return api
}

// Mutate just this hit, never the shared move, equipment or boss template.
export function riposte(school,quick,boss,q){
  if(school==='spear'){q.bare=true;q.weight=.72}
  else if(school==='brawn'){q.weight=1.18;q.stun=max(q.stun||0,1.55)}
  else q.crit=(q.crit||0)+.32
  if(quick&&boss)q.weight=1.5 // existing authoritative stagger meter
  return (quick?1.6:1.35)
}
export const counterName=id=>id==='spear'?'Pierce':id==='brawn'?'Reversal':'Riposte'

// Earliest entry into a vertical cylinder along a frame or prediction ray.
// A vertical bolt and an already overlapping origin need no special epsilon
// offsets. Returning Infinity means the intervals never overlap.
export function contactTime(o,v,p,r,low,high,limit){
  const x=o.x-p.x,z=o.z-p.z,y=o.y-p.y
  const a=v.x*v.x+v.z*v.z,b=x*v.x+z*v.z,c=x*x+z*z-r*r
  let lo=0,hi=limit
  if(a<1e-10){if(c>0)return Infinity}
  else{
    const det=b*b-a*c
    if(det<0)return Infinity
    const root=Math.sqrt(det)
    lo=max(lo,(-b-root)/a);hi=min(hi,(-b+root)/a)
  }
  if(Math.abs(v.y)<1e-6){if(y<low||y>high)return Infinity}
  else{
    const t=(low-y)/v.y,u=(high-y)/v.y
    lo=max(lo,min(t,u));hi=min(hi,max(t,u))
  }
  return lo<=hi?lo:Infinity
}
export function turnBolt(q,precise){
  const v=q.vel,p=q.g.position,e=q.m
  q.home=0;q.back=1;q.t=0
  if(precise&&!e.dead&&!e.gone){
    const speed=max(1,v.length()*1.4)
    v.set(e.pos.x-p.x,e.pos.y+.58*e.h-p.y,e.pos.z-p.z)
    if(v.lengthSq()<1e-6)v.set(0,1,0)
    v.setLength(speed)
  }else v.multiplyScalar(-1.4)
}
