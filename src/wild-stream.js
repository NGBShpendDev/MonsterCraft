// The server keeps accepting full, validated 14-field monster rows.
// Opted-in guests get changes against one fixed keyframe. A dropped patch
// never corrupts the next one, even when several monsters change at once.
const same=(a,b)=>a===b||(Array.isArray(a)&&Array.isArray(b)&&
  a.length===b.length&&a.every((v,i)=>v===b[i]))
export function wildEncoder(){
  let base=null,seq=0,age=0,source
  function encode({l,from,effects,frame}){
    const head={t:'mon',from,effects,frame}
    const full=()=>{
      age=0;source=from;base=l
      return {...head,l,anchor:++seq}
    }
    if(!base||source!==from||base.length!==l.length||++age>=10||l.length<3)return full()
    const change=[]
    for(let i=0;i<l.length;i++){
      const row=l[i],prev=base[i]
      if(row[0]!==prev[0]||row[1]!==prev[1])return full()
      let mask=0
      for(let j=2;j<14;j++)if(!same(row[j],prev[j]))mask|=1<<j
      if(!mask)continue
      change.push(i,mask)
      for(let j=2;j<14;j++)if(mask&(1<<j))change.push(row[j])
    }
    return {...head,ref:seq,change}
  }
  return {encode,reset(){base=null}}
}
export function wildDecoder(){
  let base=null,seq,source
  function decode(m){
    if(Array.isArray(m.l)){
      base=Number.isSafeInteger(m.anchor)?m.l:null
      seq=m.anchor;source=m.from
      return m.l
    }
    const patch=m.change
    if(!base||source!==m.from||seq!==m.ref||!Array.isArray(patch))return null
    const rows=base.slice()
    let last=-1
    for(let i=0;i<patch.length;){
      const k=patch[i++],mask=patch[i++]
      if(!Number.isInteger(k)||k<=last||k>=rows.length||!Number.isInteger(mask)||
        mask<4||mask>=16384||(mask&3))return null
      last=k
      const r=rows[k]=base[k].slice()
      for(let j=2;j<14;j++)if(mask&(1<<j)){
        if(i===patch.length)return null
        r[j]=patch[i++]
      }
    }
    return rows
  }
  return {decode,reset(){base=null}}
}

// Play the most recent path at the host's actual sample spacing. Target
// position remains authoritative. Combat and blinks immediately own the rig.
const {min,max,abs,sin,cos,atan2,hypot}=Math
export function wildTarget(m,x,z,yaw,v,stamp){
  const n=m.net??={x,z,yaw,v,t:0}
  const span=(stamp-n.stamp)*.001
  const snap=!(span>0&&span<=.34)||m.act||hypot(x-m.pos.x,z-m.pos.z)>max(4.2,span*29)
  n.stamp=stamp;n.x=x;n.z=z;n.yaw=yaw;n.v=v;n.t=0
  n.sx=m.pos.x;n.sz=m.pos.z;n.head=m.yaw;n.start=m.speed||0
  n.turn=atan2(sin(yaw-m.yaw),cos(yaw-m.yaw))
  n.duration=snap?0:min(.16,max(.052,span))
}
export function followWild(m,dt){
  const n=m.net
  n.t+=dt
  if(m.act){n.duration=0;return}
  const k=n.duration?min(1,n.t/n.duration):1
  m.pos.x=n.sx+(n.x-n.sx)*k;m.pos.z=n.sz+(n.z-n.sz)*k
  m.yaw=n.head+n.turn*k
  m.speed=(n.start+(n.v-n.start)*k)*min(1,max(0,(.4-n.t)*6))
}
