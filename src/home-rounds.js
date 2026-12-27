// Practice has its own clock and stamina. No world damage or inventory writes.
const {min,max,abs}=Math
const clamp=(x,a,b)=>max(a,min(x,b))
const punches={
  jab:{cost:12,hit:.146,life:.35,reach:1.33,damage:8},
  cross:{cost:24,hit:.285,life:.63,reach:1.45,damage:18}
}
function fighter(x){
  return {x,v:0,hp:100,energy:100,move:null,guard:false,slip:0,stun:0,window:0,rest:0,hits:0}
}
function wind(f,kind,cpu=false){
  const p=punches[kind]
  if(f.move||f.stun||f.guard||f.slip||f.energy<p.cost)return false
  f.energy-=p.cost;f.rest=.45
  const lead=cpu?(kind==='cross'?.48:.34):0
  f.move={kind,...p,t:0,hit:p.hit+lead,life:p.life+lead,counter:f.window>0}
  f.window=0
  return true
}
export function boxingRound(random=Math.random){
  const me=fighter(-.77),cpu=fighter(.77)
  const r={me,cpu,left:60,next:1.3,result:'',call:'',flash:0}
  function impact(f,other){
    const m=f.move
    if(!m||m.struck||m.t<m.hit)return
    m.struck=true
    const defend=other===me
    if(other.slip||abs(f.x-other.x)>m.reach){
      other.window=.53;r.call=other.slip?'Slip · Counter!':defend?'Missed you':'Step closer'
    }else if(other.guard&&other.energy>=10){
      other.energy-=10;other.window=.38
      r.call=defend?'Blocked · Counter!':'Guarded'
    }else{
      const points=m.damage+(m.counter?6:0)
      other.hp=max(0,other.hp-points)
      other.stun=m.kind==='jab'?.13:.246
      if(m.kind==='cross'||m.counter)other.move=null
      other.x=clamp(other.x+(defend?-1:1)*(m.kind==='jab'?.08:.19),-1.59,1.59)
      f.hits++
      r.call=(defend?'Hit':m.counter?'Counter':m.kind==='jab'?'Jab':'Cross')+' · '+points
    }
    r.flash=.4
  }
  r.step=(dt,input={})=>{
    if(r.result)return
    r.left=max(0,r.left-dt);r.next-=dt;r.flash=max(0,r.flash-dt)
    for(const f of [me,cpu]){
      for(const k of ['stun','rest','slip','window'])f[k]=max(0,f[k]-dt)
      if(f.move)f.move.t+=dt
      if(f.move&&f.move.t>=f.move.life)f.move=null
      if(!f.rest)f.energy=min(100,f.energy+(f.guard?6:23)*dt)
      f.guard=false
    }
    const gap=cpu.x-me.x
    if(input.slip&&!me.move&&!me.stun&&!me.slip&&me.energy>=17){
      me.slip=.304;me.energy-=17;me.rest=.43
    }
    if(input.jab||input.cross)wind(me,input.jab?'jab':'cross')
    else me.guard=!!input.guard&&!me.stun&&!me.move&&!me.slip
    if(r.next<=0&&!cpu.move&&!cpu.stun&&gap<=1.5){
      if(wind(cpu,random()<.5?'jab':'cross',true))r.next=1.41+random()*.62+r.left*.005
    }
    cpu.guard=!cpu.move&&!cpu.stun&&r.next>.26&&r.next<.61
    me.v=me.stun?0:me.slip?-.94:clamp(input.axis||0,-1,1)*(me.guard?.6:me.move?.85:1.95)
    cpu.v=cpu.stun?0:clamp((1.18-gap)*4,-1.42,.77)*(cpu.move?.26:1)
    me.x=clamp(me.x+me.v*dt,-1.59,cpu.x-.89)
    cpu.x=clamp(cpu.x+cpu.v*dt,me.x+.89,1.59)
    impact(me,cpu)
    if(cpu.hp)impact(cpu,me)
    if(!me.hp||!cpu.hp||!r.left)r.result=me.hp===cpu.hp?'Draw':me.hp>cpu.hp?'You win':'Blue wins'
  }
  return r
}
export function frogRound(random=Math.random){
  const r={score:0,left:30,combo:0,next:0,index:-1,gold:false,result:'',flash:0,call:''}
  r.step=(dt,{tap}={})=>{
    if(r.result)return
    r.left=max(0,r.left-dt);r.next-=dt;r.flash=max(0,r.flash-dt)
    if(!r.left){r.result=r.score+' points';return}
    if(r.next<=0){
      if(r.index>=0)r.combo=0
      r.index=(r.last==null?Math.floor(random()*5):(r.last+1+Math.floor(random()*4))%5)
      r.last=r.index;r.gold=random()<.2
      r.next=.54+r.left*.022;r.life=r.next
    }
    if(tap!=null&&r.index!==-1){
      if(r.index===tap){
        const points=(r.gold?3:1)*(1+Math.floor(min(r.combo,12)/4))
        r.combo++;r.score+=points;r.call='+'+points+'  ·  '+r.combo+' streak'
      }else{r.combo=0;r.call='Miss'}
      r.flash=.33;r.next=.17;r.index=-1
    }
  }
  return r
}
