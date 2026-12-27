// Durations are relative seconds on the wire. Only the monster host resolves
// reactions, so two hunters cannot spend the same setup on different clients.
export const elements=['','fire','water','ice','lightning','poison','gloom']
export const schools=['','blade','spear','brawn','bow','magic']
export const reactions=['','Steam','Rime','Fracture','Flashover','Conduit','Blight',
  'Sunwheel','Undertow','Thunderhead','Briar Volley','Eclipse']
export const hues=[0,0xff763d,0x30e2cd,0x85cfff,0xffdf55,0xa9f84f,0xcc8bff]
export const signs=['burnUntil','soaked','frozen','charged','venom','blight','brittle','slow','stunned','conducted']
const {min,max,round}=Math

// Credit distinct elements from confirmed hits only. A repeated element
// neither advances the sequence nor keeps the window open indefinitely.
export function resonance(){
  let until=0
  const keys=[]
  function clear(){keys.length=0;until=0}
  function expire(t){if(t>=until)clear()}
  function add(key,t){
    expire(t)
    if(keys.length===3||!elements[key]||keys.includes(key))return false
    keys.push(key);until=t+(keys.length===3?24:12)
    return true
  }
  function spend(t){
    expire(t)
    if(keys.length!==3)return false
    clear();return true
  }
  return {keys,add,spend,clear,expire,get until(){return until}}
}

export function poison(e,t,seconds,by){
  if(!(e.venom>t)){e.stacks=0;e.nextVenom=t+.55}
  e.stacks=min(3,e.stacks+1)
  e.venom=max(e.venom||0,t+min(6,seconds));e.poisoner=by
}
export function toxinTick(e,t){
  if(!(e.venom>t&&e.nextVenom<=t))return 0
  e.nextVenom=t+.75
  return 2+3*e.stacks
}

// A single contact spends at most one setup. Existing spell and Ember
// detonations take priority. Each secondary hit is flat, never recursive.
export function resolve(e,s,t){
  const el=elements[s.el],wet=e.soaked>t,toxic=e.venom>t
  const r={id:0,bonus:0,count:0,radius:0,scale:0}
  if(Number.isInteger(s.prime)&&s.prime>0&&schools[s.prime]){
    r.id=6+s.prime
    if(s.prime===1)Object.assign(r,{bonus:.28,count:4,radius:3.9,scale:.36,burn:4})
    if(s.prime===2)Object.assign(r,{bonus:.4,count:3,radius:5.5,scale:.25,soak:6,slow:3})
    if(s.prime===3)Object.assign(r,{bonus:.35,count:3,radius:3.6,scale:.32,stun:1.5,slow:2})
    if(s.prime===4)Object.assign(r,{bonus:.22,count:4,radius:6,scale:.32,poison:5})
    if(s.prime===5)Object.assign(r,{bonus:.26,count:3,radius:4.5,scale:.3,mark:6,freeze:2})
  }else if(!s.consume){
    if(s.kinetic&&e.brittle>t){
      r.id=3;r.bonus=.45;r.stun=1;e.brittle=e.frozen=0
    }else if(el==='fire'&&toxic){
      Object.assign(r,{id:4,bonus:.12*e.stacks,count:3,radius:3.6,scale:.12*e.stacks,burn:3})
      e.venom=e.stacks=0
    }else if(el==='water'&&e.burnUntil>t||el==='fire'&&wet){
      Object.assign(r,{id:1,bonus:.2,slow:3,stun:.72})
      e.soaked=e.burn=e.burnUntil=0
      delete s.soak;delete s.burn
    }else if(el==='ice'&&wet){
      Object.assign(r,{id:2,freeze:3.8,slow:3})
      e.soaked=0;e.brittle=t+5
    }else if(el==='lightning'&&wet&&!(e.conducted>t)){
      Object.assign(r,{id:5,count:2,radius:6,scale:.36,slow:1.4})
      e.conducted=t+1.8
    }else if((el==='gloom'&&toxic||el==='poison'&&e.charged>t)&&!(e.blight>t)){
      r.id=6;e.blight=t+6
    }
  }
  if(e.blight>t&&r.id!==6&&(el||s.kinetic))r.bonus+=.18
  return r
}

export function spreadTargets(e,list,r,t,blocked){
  if(!r.count)return []
  return list.filter(m=>m!==e&&m.id!==e.id&&!m.dead&&!m.gone&&!m.pvp&&!m.pet&&
    (r.id!==5||m.soaked>t&&!(m.conducted>t))&&
    e.pos.distanceToSquared(m.pos)<=r.radius*r.radius&&!blocked(e,m))
    .sort((a,b)=>e.pos.distanceToSquared(a.pos)-e.pos.distanceToSquared(b.pos)).slice(0,r.count)
}

export function snapshot(e,t){
  return [...signs.map(k=>min(150,max(0,round(((e[k]||0)-t)*10)))),e.venom>t?e.stacks:0]
}
export function readStatus(e,t,data){
  if(!Array.isArray(data)||data.length!==signs.length+1||
     !data.every(v=>Number.isInteger(v)&&v>=0&&v<=150)||data.at(-1)>3)return false
  signs.forEach((key,i)=>{e[key]=data[i]?t+data[i]*.1:0})
  e.burn=e.burnUntil;e.burnD=6;e.stacks=data.at(-1)
  if(e.venom>t&&!(e.nextVenom>t))e.nextVenom=t+.55
  return true
}
