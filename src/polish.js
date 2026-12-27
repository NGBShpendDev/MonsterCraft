import {createTooltips} from './tooltips.js'
import {goalBrief} from './talents.js'

const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const ease='cubic-bezier(.17,.82,.26,1)'
export function createPolish(G,ui){
  const {menu,root}=ui
  const q=s=>menu.querySelector(s)
  const calm=()=>reduced.matches||G.save.settings?.calm
  const tips=createTooltips(G,ui,calm)
  // Only animate new elements or a changed value. Redrawing a menu (for example
  // while typing, or when a party member joins) must never replay the entrance.
  function play(e,frames,duration=230,delay=0){
    if(!e||calm())return
    e._motion?.cancel()
    e._motion=e.animate(frames,{duration,delay,easing:ease,fill:'backwards'})
  }
  const reveal=(e,x=0,y=9,d=0)=>play(e,[{opacity:0,transform:`translate(${x}px,${y}px)`},{opacity:1,transform:'none'}],235,d)
  const flash=(e,color)=>play(e,[{boxShadow:'0 0 0 1px '+color},{boxShadow:'0 0 0 10px transparent'}],420)
  const tab=()=>q('.folio .on')?.getBoundingClientRect()
  const sub=()=>q('.canopy')?.dataset.tree||q('.pack-tabs .on,.pills .on,.journal nav .on,.rack .on')?.dataset.v
  const selection=()=>q('.talent.chosen,.stack.on,.fitting-list .on')?.dataset.v
  function before(){
    tips.hide()
    if(!menu._open)return {}
    const cells=new Map()
    if(!calm()&&menu._pg==='bag'){
      const grid=q('.stash')
      if(grid)for(const e of grid.children)if(e.dataset.v)cells.set(e.dataset.v,[e.offsetLeft,e.offsetTop])
    }
    return {pg:menu._pg,tab:tab(),sub:sub(),selected:selection(),cells,search:q('#pack-search')?.value}
  }
  let closing
  function close(){
    tips.hide()
    const frame=q('.frame')
    if(!menu.hidden&&frame&&!calm()&&!G.player.dead){
      menu.classList.add('departing')
      menu.inert=true
      play(frame,[{opacity:1,transform:'none'},{opacity:0,transform:'translateY(6px) scale(.984)'}],135)
      clearTimeout(closing)
      closing=setTimeout(()=>{menu.classList.remove('departing');menu.inert=false},140)
    }
  }
  function after(old,sel){
    clearTimeout(closing);menu.inert=false
    const page=menu.className.slice(2),changed=old.pg!==page,section=old.sub!==sub()
    const study=q('.canopy'),chosen=q('.talent.chosen')
    if(changed||section){
      const rail=q('.rail'),on=rail?.querySelector('.on')
      if(on){
        const r=on.getBoundingClientRect(),box=rail.getBoundingClientRect()
        if(r.top<box.top||r.bottom>box.bottom)rail.scrollTop+=r.top-box.top-15
        if(r.left<box.left||r.right>box.right)rail.scrollLeft+=r.left-box.left-9
      }
    }
    const moves=q('.school-moves')
    if(moves)moves.ontoggle=()=>{if(moves.isConnected)sel.showMoves=moves.open}
    if(changed&&old.pg){
      const next=tab(),dx=next&&old.tab?old.tab.left-next.left:-1
      reveal(q('main'),dx>0?-17:17,0)
      if(next&&old.tab&&Math.abs(dx)>1){
        const line=document.createElement('i')
        line.className='tab-glint'
        q('.folio .on').append(line)
        play(line,[{transform:`translateX(${dx}px) scaleX(${old.tab.width/next.width})`,opacity:.55},{transform:'none',opacity:1}],275)
      }
    }else if(!old.pg)reveal(q('main'),0,12,30)
    if(study&&(changed||section)){
      reveal(study,0,8)
      study.classList.add('unfold')
    }
    if(changed||section||selection()!==old.selected){
      const inspect=q('.study-panel,.inspector')
      if(inspect)reveal(inspect,-12,0,changed?40:0)
      if(chosen)play(chosen.querySelector('.seal'),[{transform:'scale(.88)'},{transform:'scale(1.08)',offset:.56},{transform:'scale(1)'}],240)
    }
    if(sel.burst!=null&&chosen){
      const gem=chosen.querySelector('.seal')
      flash(gem,'#fbce83')
      const sparks=document.createElement('span')
      sparks.className='learned-burst'
      for(let j=0;j<12;j++){
        const spark=document.createElement('i')
        spark.style.setProperty('--angle',j*30+'deg')
        sparks.append(spark)
      }
      chosen.append(sparks)
      play(q('.bank'),[{color:'#fff',transform:'scale(1.12)'},{transform:'none'}],350)
      const note=document.createElement('span')
      note.className='training-result';note.setAttribute('role','status')
      note.textContent='Learned · '+chosen.querySelector('.talent-name').textContent
      study.append(note)
      setTimeout(()=>{note.remove();sparks.remove()},1850)
    }
    if(!calm()&&page==='bag'&&(!old.search&&!q('#pack-search')?.value)){
      const grid=q('.stash')
      if(grid){
        const cells=[...grid.querySelectorAll('.stack')].map(e=>[e,e.offsetLeft,e.offsetTop])
        cells.forEach(([e,x,y],i)=>{
          const was=old.cells?.get(e.dataset.v)
          if(was&&!changed&&!section&&(was[0]!==x||was[1]!==y))play(e,[{transform:`translate(${was[0]-x}px,${was[1]-y}px)`},{transform:'none'}],260)
          else if((changed||section)&&i<24)reveal(e,0,9,Math.min(i*12,116))
        })
      }
    }
    tips.prepare()
  }
  // Roving focus uses the actual screen positions, including the two outer paths.
  menu.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey)return
    const a=e.target.closest('.talent,.rail button')
    if(!a||!e.key.startsWith('Arrow'))return
    e.preventDefault();e.stopPropagation()
    let next
    const rail=q('.rail'),current=rail?.querySelector('.on')
    if(rail?.contains(a)){
      if(e.key==='ArrowRight')next=q('.talent.chosen')
      else if(e.key!=='ArrowLeft'){
        const arr=[...rail.querySelectorAll('button')]
        next=arr[arr.indexOf(a)+(e.key==='ArrowDown'?1:-1)]
      }
    }else{
      const dx=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0
      const dy=e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0
      const x=a.offsetLeft+a.offsetWidth/2,y=a.offsetTop+a.offsetHeight/2
      let best=Infinity
      for(const b of menu.querySelectorAll('.talent')){
        const u=b.offsetLeft+b.offsetWidth/2-x,v=b.offsetTop+b.offsetHeight/2-y
        if(u*dx+v*dy<=2||dx&&Math.abs(v)>4)continue
        const distance=Math.hypot(u,v)+Math.abs(u*dy-v*dx)*.55
        if(distance<best){next=b;best=distance}
      }
      if(!next&&dx<0)next=current
    }
    if(next){
      next.focus({preventScroll:true})
      next.scrollIntoView({block:'nearest',inline:'nearest'})
      if(next.matches('.talent'))next.click()
    }
  })
  const quick=root.querySelector('#quick'),vitals=root.querySelector('#vitals')
  const meters=[...vitals.querySelectorAll('.meter')]
  let weapon='',charges=[]
  new MutationObserver(()=>{
    const counts=[...quick.querySelectorAll('div')].map((e,i)=>{
      const count=e.querySelector('b')?.textContent
      const value=e.title+' '+count
      if(charges[i]&&charges[i]!==value){
        play(e.querySelector('.pic'),[{transform:'scale(.72)'},{transform:'scale(1.1)',offset:.6},{transform:'none'}],310)
        flash(e,count==='0'?'#ff8660':'#f1d593')
      }
      return value
    })
    charges=counts
  }).observe(quick,{childList:true})
  const bar=root.querySelector('#skills')
  const note=document.createElement('span')
  note.className='goal-brief'
  note.hidden=true
  vitals.querySelector('.rank').after(note)
  let nextCheck=0
  function goal(){
    const summary=goalBrief(G)
    note.hidden=!summary
    if(!summary)return
    const value=summary.name+' · '+summary.state
    if(note.textContent!==value){
      note.textContent=value
      note.classList.toggle('train-now',summary.state==='Ready')
      reveal(note,0,5)
    }
  }
  function hud(){
    if(!G.ui.modal&&performance.now()>=nextCheck){
      nextCheck=performance.now()+400
      goal()
    }
    const id=G.player.mount?'mount':G.save.school
    if(id!==weapon){
      weapon=id
      if(!bar.hidden)bar.querySelectorAll('.school,.sk').forEach((e,i)=>reveal(e,0,9,i*28))
    }
    for(const el of meters){
      const value=el.dataset.value
      if(el._previous===value)continue
      const before=parseInt(el._previous),now=parseInt(value)
      el._previous=value
      if(!menu.hidden||!Number.isFinite(before)||Math.abs(before-now)<4)continue
      play(el.firstElementChild,[{transform:'scale(1.5)',color:'#fff'},{transform:'none'}],350)
      if(now>before)play(el.lastChild,[{color:'#93ffc2',transform:'translateY(-4px)'},{transform:'none'}],410)
    }
  }
  function recovery(e,left){
    if(left<=0){
      if(e._duration){e._duration=0;e.classList.remove('cooling')}
      return
    }
    if(!e._duration||e._duration<left){
      e.classList.add('cooling')
      e._duration=left
    }
    const done=Math.round((1-left/e._duration)*100)
    if(done!==e._done){e._done=done;e.style.setProperty('--recovered',done+'%')}
  }
  function timer(e,value){
    if(!value&&e.dataset.timer&&menu.hidden&&!bar.hidden&&!e.dataset.short){
      flash(e,e.classList.contains('ult')?'#ffd581':'#a6ffdc')
      play(e.querySelector('.glyph'),[{opacity:.35,transform:'scale(.62)'},{opacity:1,transform:'scale(1.13)',offset:.62},{transform:'none'}],315)
    }
  }
  return {before,after,close,hud,timer,recovery}
}
