// Only peers with visibility support can take over while another device
// sleeps. Older clients still participate in the usual leave/join election.
export function nextHost(players,host){
  const current=players.get(host)
  if(current&&current.awake!==false)return host
  for(const p of players.values())if(p.awake===true)return p.pid
  return current?host:players.keys().next().value
}
export function presence(players,me,message,host){
  if(typeof message.awake!=='boolean'||players.get(me.pid)!==me)return host
  me.awake=message.awake
  return nextHost(players,host)
}
