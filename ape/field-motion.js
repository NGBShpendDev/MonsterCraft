import {Vector3,MathUtils} from 'three'
const {smoothstep,lerp}=MathUtils
const {sin,cos,PI,min,max}=Math
const wave=(u,a,b,c,d)=>smoothstep(u,a,b)*(1-smoothstep(u,c,d))
const freeHand=new Set(['foraging','pick','sow','water','aid','point','rise','signal','cover'])

// Read the authoritative work clock. Tool contact lands at .5, the same
// frame as the harvest. Party jobs map the same motion onto their own clock.
export function fieldBeat(state){
  const code=state.activity||state.workType
  if(!code||state.technique||state.ride||state.downed||state.parkour||state.dodge||
     state.airborne||state.cast||state.petting||state.wild?.canopy)return
  const u=min(1,max(0,state.gesture??state.work??0))
  if(!u)return
  const tool=code==='quarry'||code==='chop'
  if(!tool&&!freeHand.has(code))return
  const weight=wave(u,0,.18,.76,1)
  const reach=wave(u,.09,.43,.53,.85)
  const lift=wave(u,.46,.69,.74,.97)
  const swing=sin(u*PI*2)
  const low=['foraging','pick','sow','aid'].includes(code)
  const scatter=code==='sow'?sin(PI*4*u)*reach:0
  return {code,u,tool,weight,reach,lift,swing,low,scatter,free:!tool}
}

export function fieldBody(f,act){
  if(!f)return
  const {code,weight:w,reach:r,lift:l,scatter}=f
  if(f.low){
    act.lean+=.28*r+.12*w
    act.sink+=.155*r+.04*w
    act.twist+=.18*r-.14*l+.2*scatter
    act.bank-=.12*r
  }else if(f.tool){
    act.sink+=.105*r
    act.lean+=.14*r
    act.twist-=.19*w
  }else if(code==='water'){
    act.lean+=.28*r;act.twist-=.3*w;act.bank-=.09*r
  }else if(code==='point'||code==='signal'){
    act.twist+=.37*w;act.lean+=.105*r;act.bank+=.095*w
  }else if(code==='rise'){
    act.sink+=.32*w;act.lean+=.43*w;act.twist+=.29*r
  }else if(code==='cover'){
    act.lean+=.18*w;act.sink+=.11*w;act.bank-=.115*w
  }
}

export function fieldFoot(f,s,x,y,z,pitch){
  const w=f.weight
  x+=s*w*(f.tool?.094:.062)
  z+=s*w*(f.tool?.17:f.low?.22:.11)
  if(f.low&&s<0){
    y+=.084*f.reach
    pitch+=.44*f.reach
  }
  return {x,y,z,pitch}
}

export function fieldHands(root,staff,grab){
  const goal=new Vector3(),axis=new Vector3(),face={fx:0,fz:1}
  function hand(s,x,y,z,w){
    if(w<.002)return
    root.localToWorld(goal.set(x,y,z))
    grab(face,s>0?'l':'r',s,goal,w)
  }
  return f=>{
    if(!f)return
    const {code,u,weight:w,reach:r,lift:l,swing,scatter}=f
    const yaw=root.rotation.y
    face.fx=sin(yaw);face.fz=cos(yaw)
    if(f.tool){
      // The long grip slides towards the pick head as the tool rises,
      // then back toward the rear hand through impact.
      const grip=lerp(.3,.17,r)
      staff.localToWorld(goal.set(-.026,grip,0))
      axis.set(0,1,0).transformDirection(staff.matrixWorld)
      grab(face,'l',1,goal,w,axis)
    }else if(code==='aid'){
      hand(-1,-.13,.87-.34*r+.19*l,.43+.28*r,w)
      hand(1,.21,.74-.24*r+.26*l,.52+.12*r,w)
    }else if(f.low){
      const seed=code==='sow',pick=code==='pick'
      hand(-1,-.16+.28*scatter,.93-.69*r+.24*l+(seed?.17*r:0),.31+.36*r-(seed?0:.14*l),w)
      hand(1,.32-.18*l,.73+.23*l+(seed?.42:0),.35+(pick?.21*r:.064*swing),w)
    }else if(code==='water'){
      hand(-1,-.23,1.02+.12*r,.48+.14*r,w)
      hand(1,.05,.82+.21*r,.54+.12*r,w)
    }else if(code==='point'){
      hand(-1,-.24,1.47+.19*r,.78,w)
      hand(1,.29,1.78,.29,w)
    }else if(code==='signal'){
      hand(1,.24+.32*swing,1.79+.32*r,.41,w)
    }else if(code==='rise'){
      hand(1,.32,.48+.33*l,.37,w)
      hand(-1,-.45,1.21+.19*r,.24,w)
    }
  }
}
