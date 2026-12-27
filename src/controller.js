import {standardPad,stick} from '../ape/gamepad.js'
import {menuPad} from './pad-ui.js'

const basic=['jump','dodge','use','school','guard',null,'aim','light','actions','menu','sprint','lock','quick','eat','bag','map']
const chord=['m1','m2','m3','m4','ult',null,'low','vine','actions','menu','sprint','stats','ride','whistle','tame','build']
const build=['jump','build','use','quick','guard',null,'aim','light','actions','menu','sprint','lock','school','lock','previous','next']
const shortcuts={camp:'KeyJ',siege:'KeyB',kit6:'Digit6',kit7:'Digit7',kit8:'Digit8'}
export function binding(i,layer,placing,dive){
  if(i===17)return 'actions'
  if(layer)return chord[i]
  if(placing)return build[i]
  if(i===6&&dive)return 'low'
  return basic[i]
}

export function connectController(G,I,press,lift){
  const ui=menuPad(G),buttons=new Map(),html=document.documentElement
  const hint=document.createElement('div');hint.id='pad-hint';document.body.append(hint)
  let source='',before=0,mode='',paused=false,sprint=false,neutral=0,queued='',pulse='',hp=0,lastBuzz=0
  let pad,tip=''
  function rumble(heavy,light,ms){
    const h=pad?.vibrationActuator
    if(!h?.playEffect||!I.pad||G.save.settings.rumble===false||G.save.settings.calm)return
    try{h.playEffect('dual-rumble',{duration:ms,strongMagnitude:heavy,weakMagnitude:light,startDelay:0})?.catch(()=>{})}catch{}
  }
  function release(){
    for(const name of buttons.values())lift(name)
    buttons.clear();sprint=false;neutral=0;lift('sprint')
    if(pulse)lift(pulse)
    pulse=''
  }
  function reset(){
    release();source=mode=queued='';before=0;ui.reset()
    I.pad=false;html.classList.remove('using-pad');hint.hidden=true
  }
  addEventListener('blur',()=>{paused=true;reset()})
  addEventListener('focus',()=>{paused=false})
  addEventListener('gamepaddisconnected',e=>{if(e.gamepad.index===pad?.index)disconnect()})
  function disconnect(){
    const active=I.pad
    reset();pad=null
    if(!active||!G.playing)return
    G.combat?.cancel()
    if(!G.net.code&&!G.net.online&&!G.ui.modal&&!G.player.dead)G.ui.open('settings')
    G.hud?.toast('Controller disconnected')
  }
  function keyboard(e){
    if(!e.isTrusted||!I.pad)return
    release();ui.reset();I.pad=false;html.classList.remove('using-pad');hint.hidden=true
  }
  addEventListener('keydown',keyboard,true)
  addEventListener('pointerdown',keyboard,true)
  function run(name){
    if(name==='actions'){G.ui.open('actions');return}
    const code=shortcuts[name]
    if(code){
      document.querySelector('#view').dispatchEvent(new KeyboardEvent('keydown',{code,key:code.at(-1),bubbles:true,cancelable:true,shiftKey:code.startsWith('Key')}))
      return
    }
    if(name==='home'){G.ui.open('construction','Homes');return}
    if(name==='helpers'){if(G.helpers&&!G.autoplay?.active)G.ui.open('helpers');return}
    if(name==='scout'){G.fieldwork?.scout();return}
    if(['photo','river','garden','travelers','skyway','vaults','journal','skiff'].includes(name)){G.ui.open(name);return}
    if(name==='previous'||name==='next'){I.wheel+=name==='next'?1:-1;return}
    press(name)
  }
  I.padAction=name=>{G.ui.close();queued=name}
  I.padClear=release
  I.controller=dt=>{
    if(paused||document.hidden)return
    if(pulse){lift(pulse);pulse=''}
    if(queued){
      const name=queued;queued=''
      if(G.playing&&!G.ui.modal&&!G.net.reconnecting){run(name);pulse=name}
      return
    }
    let list
    try{list=navigator.getGamepads?.()}catch{return}
    let p=null
    if(list)for(const device of list)if(standardPad(device)){p=device;break}
    if(!p){if(source)disconnect();return}
    pad=p
    const id=p.index+':'+p.id
    let bits=0
    for(let i=0;i<Math.min(p.buttons.length,18);i++){
      const btn=p.buttons[i],trigger=i===6||i===7
      const threshold=before&(1<<i) ? .16 : .36
      if(trigger?btn.value>threshold:btn.pressed)bits|=1<<i
    }
    if(source!==id){reset();source=id;before=bits;hp=G.stats.health}
    const edges=bits&~before
    before=bits
    const down=i=>!!(bits&(1<<i)),hit=i=>!!(edges&(1<<i))
    const cfg=G.save.settings,dead=Math.max(.07,Math.min(.35,+cfg.padDead||.16))
    const [x,y]=stick(p.axes[0],p.axes[1],dead),[a,b]=stick(p.axes[2],p.axes[3],dead)
    if(edges||x||y||a||b){
      if(!I.pad){I.pad=true;html.classList.add('using-pad');I.free();G.hud?.toast('DualSense · Create for actions · Options for settings')}
    }
    if(!I.pad)return
    const root=ui.scope(),placing=G.build?.active
    const next=root?'interface':G.skiff?.active?'boat':placing?'placing':G.player.mount?'riding':'playing'
    if(next!==mode){release();ui.reset();mode=next}
    const note=root?'× Select　 ○ Back　 L1 / R1 Tabs　 R3 Pointer':
      placing?'R2 Place　 L2 Move　 △ Rotate　 ← → Piece　 ↑ Tool　 ↓ Browse　 L1 Grid　 ○ Exit':
      down(5)?'× 1　 ○ 2　 □ 3　 △ 4　 L1 Ultimate　 L2 Low　 R2 Swing　 ↑ Ride　 ↓ Call　 ← Tame　 → Build':''
    if(tip!==note){hint.textContent=tip=note}
    hint.hidden=!note||!!root?.matches('dialog')||!!document.querySelector('.type-pad')
    if(root?.id==='home-game'&&G.home?.pad(x,down,hit))return
    if(root){ui.handle(root,dt,x,y,a,b,down,hit);return}
    if(hit(9)||hit(8)||hit(17)){run(hit(9)?'menu':'actions');pulse=hit(9)?'menu':'';return}
    if(x||y){I.x=x;I.z=-y;neutral=0}
    else if((neutral+=dt)>.3&&sprint){sprint=false;lift('sprint')}
    const look=dt*Math.hypot(a,b)*(cfg.padSpeed||1)*(G.player.sight>.25?.56:1)
    I.dx+=a*look*1230;I.dy+=b*look*830
    for(const [i,name] of buttons)if(!down(i)){lift(name);buttons.delete(i)}
    for(let i=0;i<16;i++){
      if(!hit(i))continue
      const name=G.skiff?.active&&i===3?'skiff':placing&&G.fieldwork&&i===11?'eat':binding(i,down(5),placing,G.player.swim?.active||G.player.climb||G.player.mount?.t?.fly)
      if(!name)continue
      if(name==='sprint'&&!placing){sprint=!sprint;neutral=0;if(sprint)press(name);else lift(name);continue}
      buttons.set(i,name);run(name)
      if(G.ui.modal)break
      if(name==='light'||name==='dodge'||name==='ult')rumble(.06,.28,55)
    }
    const now=performance.now()
    if(G.stats.health<hp-1&&now-lastBuzz>180){rumble(.62,.32,140);lastBuzz=now}
    hp=G.stats.health
  }
}
