import {MathUtils} from 'three'
const {smoothstep,lerp}=MathUtils
const {sin,cos,PI,min,max,abs}=Math

// Lateral distance grows in the direction of avatar -X. Hold one hand still
// in world space while the other hand moves to the next grip. The same
// function runs backwards when the player reverses or stops halfway across.
export function ledgeStep(distance,s){
  const span=.45,q=distance/span+(s<0?.5:0)
  const u=q-Math.floor(q),move=smoothstep(u,.54,1)
  const lift=sin(PI*move)
  return {x:span*(u-move-.27),lift}
}

export function masonry(m){
  const u=m.u,dir=m.lead===-1?-1:1
  const distance=m.kind==='hang'?m.shimmy||0:0
  const catchWeight=m.kind==='hang'?sin(PI*u)**2:0
  const roll=m.kind==='vault'?sin(PI*u)**2:0
  const shift=m.kind==='hang'?sin(2*PI*distance/.45):0
  const drive=m.kind==='climb'?sin(PI*u)**2:0
  return {dir,catchWeight,drive,shift,
    bank:.115*shift-.14*dir*roll+.14*drive,
    yaw:.16*shift+.26*drive+.25*dir*roll*cos(PI*u),
    sink:.098*catchWeight+.071*drive+.082*roll,
    sway:.074*shift+.087*drive-.066*dir*roll}
}

export function wallStep(m){
  const pace=min(9,max(4,m.speed||6))
  const metres=m.age*pace
  const step=metres/2.18
  const u=step-Math.floor(step)
  // A short push followed by a longer recovery off the wall.
  const load=smoothstep(u,0,.105)*(1-smoothstep(u,.39,.54))
  const lift=.32-.64*smoothstep(u,0,.54)+.64*smoothstep(u,.54,1)
  const z=lerp(lift,(.27-u)*2.18,load)
  return {u,step,load,z,reach:sin(PI*u)**2}
}

export function copingDepth(m){
  const d=m.depth??(m.a?.d?2*m.a.d:2*(m.a?.r||.43))
  return max(.045,min(.38,d*.37))
}

// Wall contacts are driven by distance instead of a fixed cadence. The
// inside heel pins along the wall while the free leg swings past the hip.
export function edgeFoot(m,k,s,p){
  if(m.kind==='wall'&&s===k.side){
    const w=k.wall,b=k.beat
    p.z=lerp(p.z,b.z,w)
    p.x=lerp(p.x,s*(.33+.156*b.load),w)
    p.y=lerp(p.y,.39+.145*b.reach+.13*(1-b.load),w)
    p.pitch=lerp(p.pitch,.14-.29*b.load,w)
  }else if(m.kind==='hang'){
    const a=ledgeStep(m.shimmy||0,-s)
    p.x+=a.x*.74*k.hang
    p.y+=(a.lift*.21+.18*k.edge.catchWeight)*k.hang
    p.z+=k.hang*(.19-.15*a.lift)
    p.pitch-=k.hang*(.88-.35*a.lift)
  }else if(m.kind==='vault'){
    const f=k.vault,front=s===k.edge.dir
    p.x*=lerp(1,k.edge.dir,f)
    p.z+=(front?.19:-.16)*f
    p.y+=f*(front?.13:.23)*sin(PI*m.u)
    p.pitch+=f*(front?-.32:.28)
  }
  return p
}
