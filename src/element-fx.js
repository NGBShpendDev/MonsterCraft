import {Vector3} from 'three'
import {hues,signs} from './elements.js'
const {sin,cos,min,max,PI}=Math,T=2*PI
const inks=[0xffdd7c,0xc4fff3,0x7cfaff,0xc4eeff,0xff7932,0xffda5e,0xca75ff,
  0xff9142,0x2cf4e1,0xffdd64,0xbcff54,0xb280ff]
const colors=[1,2,3,6,5,6,3,2,4,4]
const durations=[4,5,4,5,5,6,5,3,1.5,1.8]
const labels=['Burn','Wet','Frozen','Mark','Venom','Blight','Brittle','Slow','Stun','Conduit']

// Share the ranged ribbon batch. No new meshes, textures, lights or
// per-creature frame callbacks. Impact positions outlive a defeated beast.
export function elementArt(G,flow){
  const watched=new Set(),bursts=[]
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),o=new Vector3(),tip=new Vector3()
  let line,right,up,calm,caption
  function observe(m){if(watched.size>=48)watched.delete(watched.values().next().value);watched.add(m)}
  function bloom(p,id,size,from){
    if(p.distanceToSquared(G.p)>65**2)return
    if(bursts.length===12)bursts.shift()
    bursts.push({p:p.clone(),from,id,t:G.t,r:min(1.7,max(.55,size)),life:from?.42:id>6?1.06:.71})
  }
  function polar(v,p,r,k,y){
    return v.set(p.x+cos(k)*r,p.y+y,p.z+sin(k)*r)
  }
  function facet(p,size,ink,f){
    a.copy(p).addScaledVector(up,size)
    b.copy(p).addScaledVector(up,-size)
    for(let j=-1;j<=1;j+=2){
      c.copy(p).addScaledVector(right,j*size*.62)
      line(a,c,.012,ink,f,.026);line(c,b,.026,ink,f,.007)
    }
  }
  function burst({p,id,r,from},u){
    const ink=inks[id],f=(1-u)**.72,w=1-(1-u)**3,big=id>=7
    if(from){
      // Arc between the actual impact points. Lightning zigzags, poison
      // and fire follow a smooth arc above the beasts.
      a.copy(from)
      for(let j=1;j<=12;j++){
        const v=j/12
        b.lerpVectors(from,p,v)
        b.y+=sin(PI*v)*(.57+(id===5?.22*sin(j*7.9):0))
        line(a,b,.037*f,ink,f);a.copy(b)
      }
    }
    const spokes=calm?5:from?6:big?14:9
    const radius=(from?.75:big?2.55:1.31)*(.55+r*.58)
    const turn=calm?0:w*(id===8?-3.9:1.5)
    for(let j=0;j<spokes;j++){
      const k=T*j/spokes+turn,odd=j%2,shine=odd?ink:0xfff4c3
      const reach=radius*w*(odd?.76:1)
      const y=.32*sin(k*3)+sin(PI*u)*(.32+odd*.72)
      if(id===1||id===8){
        // Steam plumes / tidal curl.
        polar(a,p,reach,k,.35*w-.37)
        for(let h=1;h<=5;h++){
          polar(b,p,reach*(1-.06*h),k+.16*h,.35*w-.37+h*w*.34)
          line(a,b,.045*f,ink,.7*f,.028*f);a.copy(b)
        }
      }else if(id===2||id===3||id===9){
        // Ice grows point-up. Fractures throw wedges outward.
        polar(a,p,reach*.56,k,-.49);polar(b,p,reach,k,id===3?y:y+.39)
        line(a,b,.114*f,ink,f,.004);line(a,b,.036*f,0xf4ffff,f,.003)
      }else if(id===5||id===11){
        polar(a,p,reach,k,-.53)
        for(let h=1;h<=4;h++){
          polar(b,p,reach*(1-h*.16),k+.32*sin(h*5),h*.49-.53)
          line(a,b,.029*f,shine,f,.014*f);a.copy(b)
        }
      }else{
        polar(a,p,.38*reach,k-.34,y*.3);polar(b,p,reach,k,y)
        line(a,b,.012,ink,f,(odd?.08:.047)*f)
        if(!calm)facet(tip.copy(b),.13*f,shine,f)
      }
      if(!from){
        const ring=radius*(.44+.56*w)
        polar(a,p,ring,k,-.32+.21*cos(2*k))
        polar(b,p,ring,k+T/spokes,-.32+.21*cos(2*(k+T/spokes)))
        line(a,b,.032*f,ink,f,.009*f)
        if(big&&!calm){
          polar(a,p,ring*.71,-k,.13+.29*sin(3*k))
          polar(b,p,ring*.71,-k-T*3/spokes,.13+.29*sin(3*(k+T*3/spokes)))
          line(a,b,.02*f,shine,.8*f)
        }
      }
    }
  }
  function indicators(m){
    let n=0
    for(let i=0;i<signs.length;i++){
      const left=m[signs[i]]-G.t
      if(!(left>0))continue
      if(i===7&&(m.frozen>G.t||m.brittle>G.t)||i===9)continue
      const f=min(1,left/durations[i]),ink=hues[colors[i]]
      const size=max(.58,m.r||0)+.065*n
      const k=i*1.57+(calm?0:G.t*.89)
      o.copy(m.pos);o.y+=.24+n*.115
      polar(a,o,size,k,0)
      for(let j=1;j<=10;j++){
        polar(b,o,size,k+j*T*.096*f,0)
        line(a,b,.013,ink,.9,.019);a.copy(b)
      }
      for(let j=0;j<(i===4?m.stacks:1);j++){
        polar(tip,o,size,k-j*.23,.09);facet(tip,.063,ink,1)
      }
      if(++n===4)break
    }
  }
  function readout(){
    const e=G.combat.lock||G.combat.soft
    const active=e&&watched.has(e)&&!e.dead&&!e.pvp&&e.pos.distanceToSquared(G.p)<45**2
    const keys=flow.keys
    if(!active&&!keys.length){if(caption&&!caption.hidden)caption.hidden=true;return}
    if(!caption){
      const hud=document.getElementById('hud')
      if(!hud)return
      caption=document.createElement('div')
      caption.id='element-call'
      caption.style.cssText='position:absolute;left:50%;bottom:24%;transform:translateX(-50%);text-align:center;white-space:nowrap;pointer-events:none;font:700 clamp(10px,1vw,12px)/1.45 system-ui;color:#fff1c7;letter-spacing:.35px;text-shadow:0 1px 3px #000,0 0 5px #071d18,0 0 8px #071d18'
      hud.append(caption)
    }
    caption.hidden=!!(G.ui.modal||G.player.dead||G.talking||G.player.mount||G.build?.active||G.assault?.active)
    if(caption.hidden)return
    const parts=[]
    if(active)for(let i=0;i<signs.length-1&&parts.length<3;i++){
      const t=e[signs[i]]-G.t
      if(t>0)parts.push(labels[i]+(i===4?' ×'+e.stacks:'')+' '+Math.ceil(t)+'s')
    }
    const label=keys.length?(keys.length===3?'Primal Z':'Elements '+keys.length+'/3')+'  '+Math.ceil(flow.until-G.t)+'s':''
    const content=[parts.join(' · '),label].filter(Boolean).join('   /   ')
    if(caption.textContent!==content)caption.textContent=content
    caption.hidden=!content
  }
  function paint(draw,x,y){
    line=draw;right=x;up=y;calm=G.save.settings.calm
    for(let i=bursts.length-1;i>=0;i--){
      const event=bursts[i],u=(G.t-event.t)/event.life
      if(u>=1||u<0)bursts.splice(i,1)
      else burst(event,u)
    }
    let shown=0
    for(const m of watched){
      if(m.dead||m.gone||!signs.some(k=>m[k]>G.t)){watched.delete(m);continue}
      if(shown<9&&m.pos.distanceToSquared(G.p)<34**2){indicators(m);shown++}
    }
    const a=G.combat.action,primed=a?.primed&&!a.spent
    const keys=primed?a.colors:flow.keys
    if(keys.length&&!G.player.dead&&!G.player.mount){
      o.copy(G.p);o.y+=primed?1.28:.96
      for(let i=0;i<keys.length;i++){
        const k=(calm?0:G.t*(primed?6:1.6))+i*T/3
        polar(tip,o,primed?.92:.54,k,calm?0:.14*sin(2*k))
        facet(tip,primed?.145:.066,hues[keys[i]],.9)
      }
    }
    readout()
  }
  function clear(){bursts.length=0;watched.clear();if(caption)caption.hidden=true}
  return {observe,bloom,paint,clear}
}
