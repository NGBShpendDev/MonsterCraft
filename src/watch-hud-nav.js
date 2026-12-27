// Bearings use the same north (-Z) and clockwise yaw as the charts and player.
import {settlements,biomeAt,biomes} from './layout.js'
import {chests} from './town.js'

const {PI,cos,sin,hypot,round}=Math
const rose=['N','NE','E','SE','S','SW','W','NW']
const turn=a=>Math.atan2(sin(a),cos(a))
const set=(el,str)=>{if(el.textContent!==str)el.textContent=str}

export function createCompass(G,hud,glyph,pings){
  const tape=hud.querySelector('.tape'),clock=hud.querySelector('#when')
  // Reuse the tape and its markers while turning. Only the tick phase moves.
  const ticks=document.createElement('div')
  ticks.className='graduations'
  for(let i=0;i<36;i++){
    const tick=document.createElement('i')
    tick.className=i%3?'':'long'
    ticks.append(tick)
  }
  const layer=document.createElement('div')
  layer.className='landmarks'
  const degrees=document.createElement('b')
  degrees.className='azimuth dir'
  degrees.style.left='50%'
  tape.append(ticks,layer,degrees)
  const signs=rose.map((name,i)=>{
    const el=document.createElement('span')
    el.className=i%2?'min':'dir'
    el.textContent=name;tape.append(el)
    return el
  })
  let width=420
  new ResizeObserver(([e])=>width=e.contentRect.width).observe(tape.parentElement)
  const slots=[],locations=[]
  // The first marker at a bearing wins. Pings and player-selected pins go first.
  function mark(o,cls,icon,label=''){
    if(!o)return
    const angle=turn(Math.atan2(o.x-G.p.x,G.p.z-o.z)-G.player.yaw)
    if(Math.abs(angle)>1.15)return
    const pos=50+angle/2.3*100
    const radius=label?35:10
    if(locations.some(q=>Math.abs(pos-q.pos)*width/100<radius+q.radius))return
    const i=locations.length
    locations.push({pos,radius})
    let el=slots[i]
    if(!el){
      el=document.createElement('span')
      slots.push(el);layer.append(el)
    }
    if(el.className!==cls||el._icon!==icon||el._label!==label){
      el.className=cls;el._icon=icon;el._label=label
      if(label)set(el,label)
      else el.innerHTML=glyph(icon)
    }
    el.hidden=false
    el.style.left=pos.toFixed(2)+'%'
  }
  function frame(){
    const yaw=G.player.yaw
    const heading=(round(yaw*180/PI)%360+360)%360
    if(degrees._heading!==heading){
      degrees._heading=heading
      set(degrees,rose[round(heading/45)%8])
      degrees.dataset.angle=String(heading).padStart(3,'0')+'°'
      degrees.setAttribute('aria-label',degrees.textContent+' '+degrees.dataset.angle)
    }
    const phase=(yaw%(PI/12))/(PI/12)
    ticks.style.transform='translateX('+(-phase*PI/12/2.3*100)+'%)'
    for(let i=0;i<8;i++){
      const a=turn(i*PI/4-yaw),sign=signs[i]
      sign.hidden=Math.abs(a)>1.15||Math.abs(a)*width/2.3<48
      if(!sign.hidden)sign.style.left=(50+a/2.3*100).toFixed(2)+'%'
    }
    locations.length=0
    for(let i=pings.length-1;i>=0;i--){
      if(pings[i].t<G.t)pings.splice(i,1)
      else mark(pings[i],'mk','star')
    }
    mark(G.marker,'mk','map')
    mark(G.huntSpot(),'hn','hunt')
    const trail=G.pets.trail()
    mark(trail?.near?.pos||trail?.roost,'trail','paw')
    for(const q of G.net.peers.values())mark(q.pos,'pr','',q.name)
    if(G.growth.rank('sense'))for(const c of chests)if(!G.world.chests[c.id]&&hypot(c.x-G.p.x,c.z-G.p.z)<90)mark(c,'pl','star')
    for(const s of settlements)if(s.id==='city'||hypot(s.x-G.p.x,s.z-G.p.z)<520)mark(s,'pl','home')
    for(let i=locations.length;i<slots.length;i++)slots[i].hidden=true
  }
  const sky=`<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
    <circle cx="16" cy="16" r="15" opacity=".42"/>
    <g class="day"><circle cx="16" cy="16" r="5" fill="currentColor"/>
      <path d="M16 4v5m0 14v5M4 16h5m14 0h5M8 8l3 3m10 10 3 3M8 24l3-3m10-10 3-3"/></g>
    <path class="night" d="M18 7a9.3 9.3 0 1 0 7 12A9 9 0 0 1 18 7zM22 8v6m-3-3h6"/>
    <path class="rain" d="M10 18c-5-1-4-8 1-8 2-6 11-4 11 2 5 0 5 6 1 6H10m2 2-2 5m8-5-2 5m7-5-2 5"/>
  </svg>`
  clock.innerHTML=sky+'<strong></strong><span></span>'
  const place=clock.querySelector('strong'),hour=clock.querySelector('span')
  function time(){
    const c=G.world.clock*24,h=Math.floor(c),minutes=Math.floor(c*60)%60
    const weather=G.rain>.25?'rain':h<6||h>=18?'night':'day'
    if(clock.dataset.sky!==weather)clock.dataset.sky=weather
    set(place,G.area?.name||biomes[biomeAt(G.p.x,G.p.z)])
    set(hour,`Day ${G.world.day}  ·  ${h%12||12}:${String(minutes).padStart(2,'0')} ${h<12?'am':'pm'}`)
    clock.setAttribute('aria-label',place.textContent+' · '+weather+' · '+hour.textContent)
  }
  return {frame,time}
}

// Mark the edge of the minimap with an engraved scale. The lettering stays upright.
export function rim(c,rotation){
  c.save()
  c.translate(150,150)
  const ring=(r,w,tone)=>{
    c.beginPath();c.arc(0,0,r,0,2*PI);c.lineWidth=w;c.strokeStyle=tone;c.stroke()
  }
  const brass=c.createLinearGradient(-115,-114,115,114)
  ;['#bb8a48','#fff1af','#ab783d','#e8c179','#fff0b5'].forEach((v,i)=>brass.addColorStop(i/4,v))
  ring(139,22,'#061817ee');ring(128,2,brass);ring(147,3,brass)
  c.rotate(rotation)
  c.fillStyle=brass
  for(let i=0;i<72;i++){
    if(i%18)c.fillRect(-1,-144,2,i%3?5:10)
    c.rotate(PI/36)
  }
  for(let i=0;i<4;i++){
    c.save();c.translate(0,-133);c.rotate(-rotation-i*PI/2)
    c.beginPath();c.moveTo(0,-16);c.lineTo(17,0);c.lineTo(0,16);c.lineTo(-17,0);c.closePath()
    c.fillStyle=i?'#102522':'#f6d795';c.fill()
    c.fillStyle=i?'#fff0c5':'#10211e'
    c.textAlign='center';c.font='bold 19px serif';c.fillText(rose[i*2],0,7)
    c.restore()
    c.rotate(PI/2)
  }
  c.restore()
}
