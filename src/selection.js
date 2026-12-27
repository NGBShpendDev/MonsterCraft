import {lookOf} from './survive.js'

// Start on the ape unless this browser has explicitly saved a different look.
export function selection(G,panel){
  const samples=[41,314,776,1017,2233,2710,3871,4444,5210,5999,6128,7042,7623,8008]
  const look=lookOf(G.save),find=s=>panel.querySelector(s)
  panel.innerHTML=`
    <div class="origin" role="group" aria-label="Starting character">
      <button data-ape>Ape</button><button data-voxel>Meebit</button>
    </div>
    <div class="by-number" hidden>
      <button data-step="-1" aria-label="Previous Meebit">‹</button>
      <label for="variant">Meebit #</label>
      <input id="variant" type="text" inputmode="numeric" maxlength="5" autocomplete="off" aria-label="Meebit number from 1 to 20000">
      <button data-step="1" aria-label="Next Meebit">›</button>
    </div>
    <div class="origin-stage">
      <canvas aria-label="Character preview"></canvas>
      <div class="origin-caption"><button data-turn="-1" aria-label="Turn left">‹</button>
      <span role="status"></span><button data-turn="1" aria-label="Turn right">›</button></div>
    </div><p class="pick-error" role="alert" hidden></p>`
  const num=find('#variant'),status=find('[role=status]'),error=find('.pick-error')
  const canvas=find('canvas'),calm=matchMedia('(prefers-reduced-motion:reduce)')
  let meebit=false,timer,serial=0,pending
  num.value=look.meebit||samples[0]
  G.ui.preview=dt=>G.portraits.outfit(dt,canvas,look,G.save.settings.calm||calm.matches)
  function refresh(useNumber){
    meebit=useNumber
    clearTimeout(timer)
    const request=++serial,id=meebit?Number(num.value):0
    find('[data-ape]').setAttribute('aria-pressed',!meebit)
    find('[data-voxel]').setAttribute('aria-pressed',meebit)
    find('.by-number').hidden=!meebit
    error.hidden=true
    if(meebit&&(!/^[0-9]{1,5}$/.test(num.value)||id<1||id>20000)){
      error.hidden=false;error.textContent='Choose a Meebit from 1 to 20000.'
      status.textContent='Choose a number';return pending=Promise.resolve(false)
    }
    status.textContent=id?'Loading #'+id+'…':'Your ape'
    pending=G.hero.select(id).then(ok=>{
      if(serial!==request)return false
      look.meebit=ok?id:0
      if(!ok){
        G.hero.select(0)
        error.textContent='Couldn’t load #'+id+'. Retry, choose another number or play as your ape.'
        error.hidden=false;status.textContent='Preview unavailable'
      }else status.textContent=id?'Meebit #'+id:'Your ape'
      return ok
    })
    return pending
  }
  find('[data-ape]').onclick=()=>refresh(false)
  find('[data-voxel]').onclick=()=>refresh(true)
  for(const b of panel.querySelectorAll('[data-turn]'))b.onclick=()=>G.portraits.rotateHunter(Number(b.dataset.turn)*Math.PI/2)
  for(const b of panel.querySelectorAll('[data-step]'))b.onclick=()=>{
    const i=samples.indexOf(Number(num.value))
    num.value=samples[(Math.max(0,i)+Number(b.dataset.step)+samples.length)%samples.length]
    refresh(true)
  }
  num.oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>refresh(true),350)}
  num.onkeydown=e=>{if(e.key==='Enter'){e.stopPropagation();e.preventDefault();refresh(true)}}
  refresh(!!look.meebit)
  return {async confirm(){
    if(meebit&&(+num.value!==G.hero.chosen||!/^\d+$/.test(num.value)))refresh(true)
    if(!await pending)throw Error('Check your character selection.')
    if(look.meebit)G.save.meebit=look.meebit
    else delete G.save.meebit
  }}
}
