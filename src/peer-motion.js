// A small playback window in sender time. Game clocks have unrelated origins.
// Only intervals are compared. Old clients also work without a frame stamp.
const {abs,min,max,hypot,atan2,sin,cos,exp}=Math
const clamp=(n,l,h)=>max(l,min(h,n))
const angle=a=>atan2(sin(a),cos(a))
const blend=[6,8,9,12,13,20,21,22,23,24,25,32,35]
const period=1/15
export function peerMotion(){
  const frames=[],pose=[],arrivals=[]
  let stamp,last=0,cursor=0,jitter=0,latest=0,inside=false,warp=true
  function receive(d,ms,time,interior,wall=performance.now()){
    const prev=frames.at(-1),a=prev?.d
    const gap=time-last
    const stamped=Number.isSafeInteger(ms)&&Number.isSafeInteger(stamp)
    const interval=stamped?(ms-stamp)/1000:clamp(gap,.035,.14)
    const jump=!a||wall-latest>1200||gap>.42||gap<0||interval<0||interval>.42||
      inside!==!!interior||!!d[5]!==!!a[5]||!!d[24]!==!!a[24]||
      hypot(d[0]-a[0],d[1]-a[1],d[2]-a[2])>max(4.5,interval*36)
    stamp=ms;last=time;inside=!!interior
    if(wall-latest>1200)arrivals.length=0
    arrivals.push(wall);latest=wall
    while(arrivals.length>32||wall-arrivals[0]>2000)arrivals.shift()
    if(jump){
      frames.length=0;cursor=-period;jitter=0;warp=true
      frames.push({t:0,d});return true
    }
    if(!interval){prev.d=d;return false}
    jitter+=(min(.12,abs(gap-interval))-jitter)*.13
    frames.push({t:prev.t+interval,d})
    if(frames.length>9)frames.shift()
    return false
  }
  function sample(time,dt){
    const b=frames.at(-1)
    if(!b)return null
    const age=max(0,time-last),buffer=period+min(.05,jitter*1.45)
    const target=b.t+age-buffer
    // Slew gently, so two packets arriving together never rewind a roll.
    cursor=clamp(cursor+dt*clamp(1+5*(target-cursor-dt),.82,1.18),target-.09,b.t+.18)
    while(frames.length>2&&frames[1].t<=cursor)frames.shift()
    const left=frames[0],right=frames[1]||left,a=left.d,d=right.d
    const span=max(.001,right.t-left.t),u=clamp((cursor-left.t)/span,0,1)
    const base=u<.5?a:d
    pose.length=base.length;pose.plunging=!!base.plunging;pose.crew=base.crew
    for(let i=0;i<base.length;i++)pose[i]=base[i]
    for(let i=0;i<3;i++)pose[i]=a[i]+u*(d[i]-a[i])
    pose[3]=a[3]+angle(d[3]-a[3])*u
    for(const k of blend)if(k<base.length&&Number.isFinite(a[k])&&Number.isFinite(d[k]))pose[k]=a[k]+u*(d[k]-a[k])
    if(d[10]<=a[10])pose[10]=a[10]+u*(d[10]-a[10])
    // Follow the ballistic arc between samples, except across a windstep.
    if(a[7]&&d[7]&&a[8]>d[8]&&span<.16)pose[1]+=.5*(a[8]-d[8])*span*u*(1-u)
    pose.coastX=pose.coastZ=0
    const late=cursor-right.t
    if(late>0){
      // Coast briefly, then settle on the last confirmed point. Never
      // extend a dash or predict a hit, vertical movement or room change.
      const x=d[0]-a[0],z=d[2]-a[2],fade=clamp((.18-late)/.12,0,1)
      if(!d[10]&&!d[5]&&!d[14]&&d[6]>.1&&span>.025){
        const f=min(.46/max(.001,hypot(x,z)),.055*(1-exp(-late/.055))/span)*fade
        pose.coastX=x*f;pose.coastZ=z*f
      }
      pose[6]*=fade
      if(!fade){pose[10]=pose[22]=0;pose.crew=undefined}
    }
    return pose
  }
  function play(q,time,dt){
    const d=sample(time,dt)
    if(!d)return q.d
    const rate=warp?0:1/max(dt,.001)
    q.vel.set(d[0]-q.pos.x,d[1]-q.pos.y,d[2]-q.pos.z).multiplyScalar(rate).clampLength(0,32)
    q.pos.set(d[0],d[1],d[2])
    q.turn=clamp(angle(d[3]-q.yaw)*rate,-12,12)
    q.yaw=d[3];warp=false
    return d
  }
  function status(now=performance.now()){
    const age=now-latest
    if(!arrivals.length||age>1200)return {label:'Waiting',bars:0}
    if(arrivals.length<4)return {label:'Syncing',bars:1}
    const hz=1000*(arrivals.length-1)/max(1,now-arrivals[0])
    const bars=age>400||hz<6?1:hz<11||jitter>.033?2:3
    return {bars,label:['','Delayed','Variable','Steady'][bars],hz:Math.round(min(15,hz))}
  }
  return {receive,sample,play,status}
}
