import {table,seat,leave,start,order,step} from './src/siege-rules.js'

// Only the worker holding the room lease runs this clock. Messages are orders,
// never client-supplied positions, damage, timers, team budgets or results.
export function sieges(world,broadcast){
  let state=null,clock
  const packet=()=>({t:'siegeTable',state})
  function sync(){
    if(!state||state.phase==='over'){clearInterval(clock);clock=null}
    broadcast(packet())
  }
  function depart(pid){
    if(!state?.roster.some(p=>p.pid===pid))return
    leave(state,pid)
    if(!state.roster.length)state=null
    sync()
  }
  function receive(me,m,send){
    const {pid,name}=me
    if(m.action==='leave')return depart(pid)
    const now=Date.now()
    if(now-(me.lastSiege||0)>1000){me.lastSiege=now;me.orders=0}
    if(++me.orders>14)return
    let error
    if(m.action==='seat'){
      if(m.team!==0&&m.team!==1)return
      if(!state||state.phase==='over')state=table(world.builds,m.flag)
      error=seat(state,pid,name,m.team)
    }else if(!state)return
    else if(m.action==='start'){
      error=start(state,pid)
      if(!error){
        clock=setInterval(()=>{
          step(state)
          if(state.t%2===0||state.phase==='over')sync()
        },100)
        clock.unref()
      }
    }else if(m.action==='order'){
      error=order(state,pid,m)
      // Orders appear in the next snapshot. Avoid amplifying click bursts.
      if(!error)return
    }else return
    if(error)return send({t:'siegeTable',error})
    sync()
  }
  return {receive,depart,join(send){if(state)send(packet())}}
}
