import {breakTime,parryTime} from './guard.js'
import {linkRoute,accentWindow} from './combat-links.js'

// This sits just above the weapon row. The existing danger and counter
// prompts keep priority over combo hints. No panel while exploring.
export function combatCues(G){
  let node,tag,title,meter,keys,score,last=''
  const hide=()=>{if(node)node.hidden=true}
  function mount(){
    const hud=document.getElementById('hud')
    if(!hud)return false
    node=document.createElement('div')
    node.id='combat-chain'
    node.innerHTML='<div><span></span><b></b><strong></strong><small></small></div><i></i>'
    const css=document.createElement('style')
    css.textContent=`
#combat-chain{position:absolute;pointer-events:none;left:50%;bottom:113px;transform:translateX(-50%);font:600 12px/1.3 inter,sans-serif;letter-spacing:.15px;color:#fff8dc;--accent:#f2cd83;background:linear-gradient(105deg,#101c19f5,#101c1cee);border:1px solid #acac7d80;border-radius:7px;box-shadow:0 3px 13px #0006;overflow:hidden;white-space:nowrap}
#combat-chain>div{display:flex;align-items:center;justify-content:center;gap:9px;padding:6px 12px 7px}
#combat-chain b{font-weight:650}
#combat-chain strong,#combat-chain span{color:var(--accent);letter-spacing:.8px;font-size:11px}
#combat-chain strong{letter-spacing:2px}
#combat-chain small{color:#ccd7cd;font-size:11px}
#combat-chain :empty:not(i){display:none}
#combat-chain i{display:block;height:2px;background:var(--accent);transform-origin:left}
#combat-chain[data-mode=now]{--accent:#8ef5dc;border-color:#88e2b6a8}
#combat-chain[data-mode=finish]{--accent:#ffcb73;border-color:#efbe668c}
#hud[data-room] #combat-chain,#hud:has(#counter:not([hidden])) #combat-chain[data-mode=chain]{display:none}
@media(max-width:1000px),(max-height:600px){#combat-chain{bottom:90px;font-size:11px}#combat-chain>div{gap:6px;padding:4px 8px 5px}}
@media(max-width:540px),(max-height:470px){#combat-chain small{display:none}}
`
    document.head.append(css);hud.append(node)
    ;[tag,title,score,keys]=node.firstChild.children
    meter=node.lastChild
    return true
  }
  function show(mode,label,name,marks,hint,fraction){
    if(!node&&!mount())return
    const key=[mode,label,name,marks,hint].join('|')
    if(key!==last){
      node.dataset.mode=mode;tag.textContent=label;title.textContent=name
      score.textContent=marks;keys.textContent=hint;last=key
    }
    meter.style.transform='scaleX('+Math.max(0,Math.min(1,fraction)).toFixed(3)+')'
    node.hidden=false
  }
  function update(a,chain,until,hit,pending){
    const P=G.player,C=G.combat,id=G.save.school,tip=linkRoute(id)
    if(!G.playing||P.dead||P.mount||G.rooms?.active||G.ui?.modal||G.talking||G.build?.active||P.work||P.swim.active||P.climb||P.swing)return hide()
    if(a?.m.ultimate){
      const {start,end}=accentWindow(a),open=a.age>=start&&a.age<=end
      const title=a.rewarded?'Encore  +12':a.accent?'Encore':open?'Press Z again':a.age<start?'Encore soon':''
      const progress=a.accent?1:open?(end-a.age)/(end-start):1-a.age/start
      return show(open||a.accent?'now':'finish','Z',a.m.name,title,'',progress)
    }
    if(!a&&C.defense.recovery)return show('finish','Guard broken','Recovering','','',1-C.defense.recovery/breakTime)
    if(!C.primed()&&!a&&P.guarding){
      const beat=C.defense.window,left=G.stats.stamina/G.stats.maxStamina
      return beat?show('now','Parry','Ready','','',beat/parryTime):
        show(left<.25?'finish':'chain','Guard',left<.25?'Low stamina':'Blocking','','Face the hit',left)
    }
    if(!tip||C.primed())return hide()
    if(a?.m.route)return show('finish',String(a.i),a.m.name,
      '◆'.repeat(a.beat)+'◇'.repeat(a.beats.length-a.beat),'',a.age/a.m.duration)
    if(pending?.roll)return show('now','Q','Attack queued','','',1-P.dodge)
    if(!chain||G.t>until)return hide()
    const beat=G.t-hit,open=beat<=.21
    const next=chain===1?'Click again':C.ready[id][tip.key]>G.t?'Click · Finish':tip.key+'  '+tip.name
    const label=a?.timed&&!a.landed?'Linked':pending?'Queued':open?'Rhythm':'Combo'
    return show(open?'now':'chain',label,next,chain===2?'◆◆':'◆◇',
      chain===2?'2  '+C.styles[id].moves[2].name:'',open?1-beat/.21:(until-G.t)/2)
  }
  return {hide,update}
}
