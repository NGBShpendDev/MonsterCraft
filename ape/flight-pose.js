import {MathUtils} from 'three'
const {clamp,lerp,smoothstep,damp}=MathUtils
const {min,max,sin,PI,abs}=Math

// No root motion or input delay. Read the controller's vertical speed and
// clearance so the pose also follows a cut jump, a drop or an early landing.
export function leapPose(){
  let last='',source='',up=false,age=0,lead=1,vertical=0,catchTime=1,impact=0
  let lift=0,reach=0,fold=0,roll=0,turn=0,step=0,brace=0,run=0,pounce=0,release=0
  let plunge=0,amount=0,stow=false,previousBound=0
  function begin(dt,state,free,low){
    const w=state.wild,canopy=w?.canopy?.kind
    const allowed=free&&!canopy&&!state.downed&&!w.sit&&!(w.swim>.01)&&!state.bow?.aim&&!(state.aimWeight>.04)
    const air=allowed&&state.airborne
    const dy=state.vertical||0,bound=state.footwork?.bound||0
    const second=air&&up&&(bound>previousBound+.4||dy-vertical>4&&dy>2.5)
    if(air&&(!up||second)){
      age=0
      source=second?'kick':last|| (low>.32?'pounce':'')
      lead=second?-lead:source==='tree'?1:source==='vine'?-1:(state.moveX||0)<-.2?-1:1
      catchTime=1
    }
    if(up&&!air&&allowed){
      impact=smoothstep(-vertical,3,13)
      catchTime=0
    }
    if(!allowed){catchTime=1;source='';amount=0}
    previousBound=bound;last=canopy||'';up=air;vertical=dy
    age+=dt;catchTime+=dt
    amount=air?smoothstep(age,0,.096):0
    plunge=air?damp(plunge,state.plunging?1:0,24,dt):0
    const timeToLand=max(0,state.clearance||0)/max(1,-dy)
    reach=dy<0?1-smoothstep(timeToLand,.02,.2):0
    lift=smoothstep(dy,.3,7)
    fold=(1-smoothstep(abs(dy),.6,6.7))*(1-reach)
    step=source==='kick'?sin(PI*min(1,age/.38)):0
    run=smoothstep(state.speed||0,1,8)
    pounce=source==='pounce'?1-smoothstep(age,.29,.66):0
    release=source==='tree'||source==='vine'?1-smoothstep(age,.18,.5):0
    roll=damp(roll,clamp((state.moveX||0)*.32+(state.turnRate||0)*.025,-.39,.39),11,dt)
    turn=lead*(.21*lift+.34*fold+.46*step-.17*reach+.25*release)
    brace=catchTime>=.28?0:impact*sin(PI*catchTime/.28)**2
    stow=!!(air&&(pounce>.07||release>.05||step>.14))
  }
  function hips(p,mix){
    if(amount){
      p.y=lerp(p.y,.994-.105*fold-.13*plunge-.15*pounce-.093*step,amount)
      p.z=lerp(p.z,-.061*fold+.078*lift-.086*pounce,amount)
      mix('pelvis',amount,0,-turn*.64,.09*lead*fold-roll*.42)
    }
    p.x+=lead*.063*brace;p.z-=.095*brace
  }
  function ankle(s,x,y,z,pitch){
    const front=s===lead
    const tuck=front?.31:.24
    const foot=front?.173:-.21
    const trail=source==='tree'?-.31:-.53
    const h=.128+(1-reach)*(front?.28:.09)*plunge+(1-reach)*((front?.213:.08)*lift+tuck*fold+.095*(front?0:1)+.085*run+.17*step)
    const stride=foot+(front?.32:-.34)*fold+(front?.15:-.26)*lift+.14*s*lead*reach
    return {x:lerp(x,s*(.157+.058*fold+.044*step)-roll*.16,amount),
      y:lerp(y,h,amount),
      z:lerp(z,lerp(stride,trail+s*.165,pounce*.87),amount),
      pitch:lerp(pitch,(front?-.14:.93)*(1-reach)+.36*lift+.29*step,amount)}
  }
  function upper(back,arm,mix){
    if(amount){
      const lean=.18+.45*plunge+.21*run+.26*fold+.16*reach+.67*pounce-.27*release
      back(amount,lean,turn*1.48,-roll+.163*step*lead,-.15*run-.17*pounce+.11*reach)
      for(const s of [-1,1]){
        const side=s>0?'l':'r',leading=s!==lead
        const catchArm=source==='vine'?s>0:leading
        const reachUp=release*(catchArm?-1.85:-.42)
        const pitch=lerp(leading?-.47-.82*lift-.48*fold:.55+.64*lift+.19*fold,
          -1.83+.24*s,.8*pounce)+reachUp-.58*reach
        const open=.27+.74*reach+.29*fold+.38*step+.22*release
        // Gather the arms, then reach down to brace for contact.
        const braceArm=lerp(-1.92+.18*s,-.54+.25*s,reach)
        arm(side,s,amount,lerp(pitch,braceArm,plunge),lerp(open,.41,plunge),
          lerp(-.22-(leading?.78:.43)*fold-.52*step-.26*lift,-.84+.62*reach,plunge))
      }
    }
    if(brace){
      mix('spine_01',brace,.36,.15*lead,-.16*lead)
      arm(lead>0?'l':'r',lead,brace,-.37,.41,-.35)
      arm(lead>0?'r':'l',-lead,brace,.5,.78,-.84)
    }
  }
  return {begin,hips,ankle,upper,get active(){return amount>0},get stow(){return stow}}
}
