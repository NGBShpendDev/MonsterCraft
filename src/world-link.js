// Simulation steps may slow down under load. Use wall time for the network,
// never a catch-up loop. Combat pauses and client animation stay in game time.
export function wireStep(dt,elapsed){
  return Math.min(.1,dt>=.049?Math.max(dt,elapsed):dt)
}
export function worldLink(){
  let enabled=false,next=0,seq=0,last=0,now=0
  const sent=new Map(),samples=[]
  function reset(supported=enabled,t=performance.now()){
    enabled=supported
    sent.clear();samples.length=0;next=last=now=t
  }
  function tick(t,send){
    now=t
    if(!enabled)return true
    if(t-last>14000&&sent.size>=3)return false
    if(t>=next){
      next=t+2500
      sent.set(++seq,t);send('echo',{seq})
      if(sent.size>6)sent.delete(sent.keys().next().value)
    }
    return true
  }
  function echo(n,t=performance.now()){
    if(!sent.has(n))return
    const delay=Math.round(t-sent.get(n))
    sent.delete(n)
    if(delay<0||delay>14000)return
    last=now=t
    samples.push(delay)
    if(samples.length>7)samples.shift()
  }
  function status(){
    const slow=now-last>5500
    if(!enabled||!samples.length||slow)
      return {label:!enabled?'Classic connection':slow?'Waiting for world':'Measuring',level:slow?0:1}
    const values=samples.slice().sort((a,b)=>a-b)
    const ms=values[values.length>>1]
    const spread=values.at(-1)-values[0]
    return {ms,spread,label:ms>300?'High delay':spread>115?'Variable':ms<125?'Steady':'Connected',
      level:ms>300?1:spread>115||ms>=125?2:3}
  }
  return {tick,reset,echo,status}
}
