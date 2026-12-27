// A north-up, local map of the objective. Coordinates come from the live
// world, including the monster snapshots on guest machines.
export function warMap(G,B,bar,damage){
  const radar=document.createElement('canvas')
  radar.width=radar.height=192
  radar.setAttribute('aria-label','Defenses, players and attackers · north up')
  const c=radar.getContext('2d')
  const label=document.createElement('section')
  bar.append(radar,label)
  let next=0
  function draw(b,force=false){
    if(!b||(!force&&G.t<next))return
    next=G.t+.18
    c.clearRect(0,0,192,192)
    c.save();c.translate(96,96)
    c.fillStyle='#041614';c.strokeStyle='#d7b9699c';c.lineWidth=2
    c.beginPath();c.arc(0,0,93,0,Math.PI*2);c.fill();c.stroke()
    c.clip()
    c.strokeStyle='#73bdae44';c.lineWidth=1.4
    for(const r of [34,61]){c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke()}
    const x=p=>(p.x-b.x)*4,z=p=>(p.z-b.z)*4
    for(const p of B.list.values()){
      if(Math.abs(x(p))>92||Math.abs(z(p))>92||p.y>b.y+1.6)continue
      if(!['bastion','wall','stonewall','gate','spikes','window','leaded','door','fence'].includes(p.k))continue
      c.save();c.translate(x(p),z(p));c.rotate(-p.yaw)
      c.fillStyle=p.piece.hidden?'#ff352c':damage.has(p.id)?'#ffb347':p.open?'#58ceba':'#b3c4ae'
      c.fillRect(-6,-2,12,4);c.restore()
    }
    c.fillStyle='#ffcd71';c.rotate(.7854);c.fillRect(-5,-5,10,10);c.rotate(-.7854)
    const dot=(p,color,r)=>{
      c.fillStyle=color;c.strokeStyle='#0e201f';c.lineWidth=2
      c.beginPath();c.arc(x(p),z(p),r,0,2*Math.PI);c.fill();c.stroke()
    }
    for(const m of G.beasts)if(m.spot==='siege'&&!m.gone&&!m.dead)dot(m.pos,m.kind==='brute'?'#ff9d4d':'#ff5656',m.kind==='brute'?9:7)
    for(const p of G.players())if(!p.dead)dot(p.pos,'#6ce6ef',6)
    c.translate(x(G.p),z(G.p));c.rotate(G.player.yaw)
    c.fillStyle='#fff';c.beginPath();c.moveTo(0,-12);c.lineTo(6,5);c.lineTo(-6,5);c.fill()
    c.restore()
    c.fillStyle='#f9dfaa';c.font='bold 18px sans-serif';c.textAlign='center';c.fillText('N',96,23)
  }
  return {draw,label}
}
