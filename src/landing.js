import * as T from 'three'
import {heightAt,distanceTo} from '../ape/parkour.js'
import {touchDown,slamRadius} from './air-play.js'
const {sin,cos,PI,min,max,abs,hypot,sqrt}=Math

// Draw a single terrain-aligned dial. The centre predicts a short stretch
// of free fall. The outer copper line marks the estimated plunge radius.
export function landingGuide(G,solids){
  const P=G.player,p=G.p,v=G.velocity
  const geometry=new T.BufferGeometry(),indices=[]
  const xyz=new T.BufferAttribute(new Float32Array(4*3*96),3).setUsage(T.DynamicDrawUsage)
  const rgba=new T.BufferAttribute(new Float32Array(4*4*96),4).setUsage(T.DynamicDrawUsage)
  for(let i=0;i<4*96;i+=4)indices.push(i,i+1,i+2,i,i+2,i+3)
  geometry.setIndex(indices);geometry.setAttribute('position',xyz);geometry.setAttribute('color',rgba)
  const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true})
  const mesh=new T.Mesh(geometry,mat)
  mesh.name='Landing guide';mesh.visible=mesh.frustumCulled=false;G.overlay.add(mesh)
  const cue=document.createElement('div'),button=document.querySelector('.tc-dodge')
  cue.className='air-cue';cue.hidden=true
  document.querySelector('#hud').append(cue)
  const color=new T.Color(),dark=new T.Color(0x072228),ivory=new T.Color(0xfffbd6)
  let n=0,cx=0,cy=0,cz=0,sx=0,sz=0,age=0
  function vertex(a,r,tint,alpha){
    const x=sin(a)*r,z=cos(a)*r
    xyz.setXYZ(n,cx+x,cy+.05+sx*x+sz*z,cz+z)
    rgba.setXYZW(n++,tint.r,tint.g,tint.b,alpha)
  }
  function band(a,b,r,w,tint,alpha){
    vertex(a,r,tint,alpha);vertex(b,r,tint,alpha)
    vertex(a,r+w,tint,alpha);vertex(b,r+w,tint,alpha)
  }
  function floor(x,z){
    let h=max(0,P.travel.surface(x,z))
    for(const o of solids){
      if(o.person||o.top==null||distanceTo(o,x,z)>.35)continue
      const y=heightAt(o,x,z)
      if(y<=p.y+.045&&y>h)h=y
    }
    return h
  }
  function prompt(mode){
    if(cue.dataset.mode===mode)return
    cue.dataset.mode=mode;cue.hidden=!mode
    button?.classList.toggle('timed-roll',mode==='roll')
    if(mode)cue.textContent=mode==='roll'?(G.input.touch?'Roll now':G.input.pad?'Roll now':'Q  ·  Roll now'):
      G.stats.stamina<16?'Low stamina':'Brace for landing'
  }
  function hide(){mesh.visible=false;age=0;prompt('')}
  function tick(dt,s){
    if(G.save.settings.landingGuide===false||!s.airborne||s.ride||s.downed||s.parkour||P.glide||
      P.climb||P.swing||P.dodge||P.swim.active||P.work||P.dy>3.8||G.build.active||G.ui.modal)return hide()
    const drop=P.plunging
    let time=touchDown(p.y-floor(p.x,p.z),P.dy,drop)
    if(time>.85)return hide()
    for(let i=0;i<2;i++){
      const lead=min(time,.55,3.45/max(.01,hypot(v.x,v.z)))
      cx=p.x+v.x*lead;cz=p.z+v.z*lead;cy=floor(cx,cz)
      if(cy>p.y+.1)return hide()
      time=touchDown(p.y-cy,P.dy,drop)
    }
    if(time>.85||p.y<cy)return hide()
    sx=(floor(cx+.28,cz)-floor(cx-.28,cz))/.56
    sz=(floor(cx,cz+.28)-floor(cx,cz-.28))/.56
    if(abs(sx)+abs(sz)>1.15)sx=sz=0
    const impact=sqrt(P.dy**2+(drop?88:40)*(p.y-cy))
    // The ground may be below the bottom edge of a landscape phone.
    const call=impact>16.5&&!drop&&!s.technique&&P.dy<0&&cy>0&&time<.55
    prompt(call?(P.rollCue?'roll':'brace'):'')
    const calm=G.save.settings.calm
    age+=dt;n=0
    const alpha=min(1,age*14),r=.58+(calm?0:min(.38,time*.62))
    color.setHex(drop?0xffaf43:P.rollCue?0x52ffd2:impact>17?0xff6c56:0xb3e8ff)
    for(let i=0;i<24;i++){
      const a=i*PI/12
      band(a,a+.263,r-.09,.16,dark,.68*alpha)
      band(a+.012,a+.25,r-.046,P.rollCue?.087:.051,color,alpha)
      if(i%6===0){
        vertex(a-.135,r+.035,ivory,alpha);vertex(a,r+.18,color,alpha)
        vertex(a,r-.12,color,alpha);vertex(a+.135,r+.035,ivory,alpha)
      }
    }
    if(drop&&impact>11){
      for(let i=0;i<36;i++){
        const a=i*PI/18
        band(a,a+.142,slamRadius(impact)-.065,.085,color,alpha*.87)
      }
    }
    geometry.setDrawRange(0,n/4*6)
    xyz.needsUpdate=rgba.needsUpdate=mesh.visible=true
  }
  return {tick,hide}
}
