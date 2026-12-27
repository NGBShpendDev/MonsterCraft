// Cast pewter, painted timber and cloth. All models share a single vertex
// colour material. Articulated parts have their origins at the moving joint.
import {Builder} from './kit.js'
import {X,Z} from './siege-rules.js'
const {sin,cos,PI,abs}=Math
const wood={c:0x975d33},oak={c:0xe7ad6a},iron={c:0x364452},steel={c:0xb8c7ca},gold={c:0xffc051},red={c:0xc63628},jade={c:0x168780}

function marsh(b){
  b.box(0,-1.8,0,100,.9,100,{c:0x216563})
  b.box(0,-1.24,0,26.4,1,20.4,{c:0x5d4b36,b:.25})
  b.box(0,-.4,0,26.18,.39,20.18,{c:0x7e9247,b:.15})
  for(let z=-Z;z<=Z;z++)for(let x=-X;x<=X;x++){
    const yard=abs(x)<3&&abs(z)<3
    const road=abs(x)<1.5&&z>=3
    const c=b.pick(yard?[0xa39b77,0xadab8c,0x909173]:road?[0xb99863,0xbd9c63]:[0x84964a,0x879a4c,0x899947,0x93a54d])
    b.box(x*1.5,-.1,z*1.5,1.496,.1,1.496,{c,b:.005})
    if(yard||road){
      for(let i=0;i<3;i++)b.box(1.5*x+b.r(-.45,.45),0,z*1.5+(i-1)*.43,b.r(.23,.67),.021,.34,{c:b.pick([0xbcb496,0xb1a379,0xc9b488]),ry:b.r(-.13,.13)})
    }else{
      for(let i=0;i<5;i++){
        const a=1.5*x+b.r(-.65,.65),d=1.5*z+b.r(-.65,.65)
        b.box(a,0,d,b.r(.08,.38),.012,b.r(.06,.25),{b:0,ry:b.r(0,3),c:b.pick([0xa0ad4e,0x7a923d,0x758a45])})
        if(i===0)for(let j=-1;j<2;j++)b.beam([a,.01,d],[a+j*.09,b.r(.11,.23),d+.03],.046,{c:0xcbd96a,b:0})
      }
    }
  }
  // Reed banks, lily pads, cattails, slate and cypresses on the far islets.
  for(let i=0;i<780;i++){
    const x=b.r(-29,29),z=b.r(-19,19)
    if(abs(x)<13.4&&abs(z)<10.4)continue
    b.box(x,-.9,z,b.r(.2,1.25),.018,.05,{c:b.pick([0x498e79,0x379383,0x297677]),b:0})
    if(i%4===0){
      const r=b.r(.15,.42)
      b.cyl(x,-.88,z,r,r,.04,{c:b.pick([0x6d9e43,0x78ae59,0x529568])})
      if(i%5===0)b.ball(x,-.8,z,.12,{c:0xffbaa1})
    }
    if(i%16===0&&abs(x)>14){
      b.ball(x,-.98,z,1.67,{c:0x557743,sy:.5})
      b.cyl(x,-.55,z,.31,.12,2.3,wood)
      for(let j=0;j<3;j++)b.cyl(x,.6+j*.9,z,1.42-j*.3,.08,1.95,{n:8,c:[0x18554a,0x2b7054,0x4a8951][j]})
    }
  }
  for(let i=0;i<165;i++){
    const a=b.r(-13.1,13.1),sign=i%2?1:-1
    const x=i%4<2?a:sign*13.23,z=i%4<2?sign*10.25:a*.78
    b.ball(x,-.61,z,b.r(.28,.66),{c:b.pick([0x615e50,0x6a7e58,0x939687]),sy:.88})
    if(i%3===0)for(let j=0;j<5;j++)b.beam([x,-.7,z],[x+b.r(-.36,.36),b.r(.02,.69),z+b.r(-.33,.33)],.074,{c:b.pick([0x508243,0xbabe49])})
  }
  for(const s of [-1,1])for(const t of [-1,1]){
    const x=s*12.9,z=t*9.9
    b.cyl(x,-.6,z,.17,.13,2.13,wood)
    b.cyl(x,1.42,z,.25,.31,.21,iron)
    b.ball(x,1.76,z,.22,{...gold,sy:1.55})
    b.cloth([x,1.35,z],[x+s*1.35,1.32,z],[x+s*1.17,.77,z],[x,.54,z],.05,{...red,stripe:gold.c})
  }
}
function chassis(b){
  for(const x of [-.51,.51]){
    b.box(x,.27,0,.18,.22,1.83,wood)
    for(const z of [-.61,.61])b.at(x*1.12,.32,z,0,0,-PI/2,1,()=>{
      b.cyl(0,-.11,0,.31,.31,.22,iron)
      b.cyl(0,-.12,0,.24,.24,.24,oak)
      b.cyl(0,-.17,0,.1,.1,.34,gold)
    })
  }
  for(const z of [-.65,0,.65])b.box(0,.32,z,1.27,.14,.18,oak)
}
function champion(b,paint,bomb){
  for(const x of [-.16,.16]){
    b.box(x,.04,0,.23,.36,.36,iron)
    b.ball(x*2.4,.86,0,.215,gold)
  }
  b.cyl(0,.28,0,.41,.32,.77,paint)
  b.cyl(0,.55,0,.4,.38,.115,iron)
  b.cloth([-.34,1,-.27],[.34,1,-.27],[.44,.09,-.59],[-.44,.09,-.59],.08,{...paint,stripe:gold.c})
  b.ball(0,1.24,0,.38,iron)
  b.cyl(0,1.27,0,.43,.32,.31,steel)
  b.box(0,1.12,.34,.43,.073,.06,gold)
  b.box(0,1.49,-.04,.16,.33,.54,paint)
  b.box(0,1.61,-.39,.15,.17,.37,paint)
  if(bomb){
    b.ball(0,.74,.48,.43,iron)
    b.beam([0,.98,.51],[.2,1.43,.65],.056,oak)
    b.ball(.2,1.43,.65,.14,gold)
  }else{
    b.box(.36,.41,.33,.62,.72,.14,gold)
    b.box(.36,.49,.43,.48,.57,.09,paint)
    b.box(.36,.7,.47,.21,.19,.09,{...gold,rz:.78})
    b.beam([-.41,.54,.14],[-.71,1.68,.37],.105,steel)
    b.box(-.51,.84,.21,.48,.11,.11,gold)
  }
}
const forms={
  marsh,raider:b=>champion(b,red),warden:b=>champion(b,jade),sapper:b=>champion(b,red,true),
  ruin(b){for(let j=0;j<16;j++)b.box(b.r(-.76,.76),0,b.r(-.39,.39),.39,b.r(.08,.39),.32,{ry:b.r(0,3),c:b.pick([0x7a695b,0x9c8e77,0x595448])})},
  ram(b){
    chassis(b)
    for(const s of [-1,1]){
      for(const z of [-.58,.58])b.box(s*.48,.37,z,.12,1.04,.14,oak)
      b.box(.36*s,1.34,0,.96,.13,1.91,{...red,rz:-s*.59})
      for(const z of [-.94,.94])b.beam([0,1.67,z],[s*.84,1.11,z],.13,iron)
    }
    b.box(0,1.59,0,.16,.16,2,gold)
  },
  hammer(b){
    b.box(0,0,.27,.42,.41,2.41,wood)
    for(const z of [-.8,.6,1.32])b.box(0,-.044,z,.49,.49,.21,iron)
    b.box(0,-.03,1.49,.44,.45,.16,gold)
  },
  sling(b){
    chassis(b)
    for(const s of [-1,1]){
      for(const z of [-.82,.82])b.beam([s*.54,.38,z],[s*.36,1.56,0],.16,oak)
      b.box(.41*s,.88,0,.19,.13,1.09,red)
    }
    b.box(0,1.38,0,1.11,.18,.17,iron)
  },
  arm(b){
    b.box(0,-.09,-.48,.17,.18,2.29,wood)
    b.box(0,-.34,.62,.51,.59,.4,iron)
    b.box(0,-.13,.62,.53,.14,.42,gold)
    b.box(0,-.04,-1.57,.54,.13,.63,oak)
    b.ball(0,.23,-1.57,.28,iron)
  },
  wall(b){
    for(let i=-3;i<=3;i++){
      b.cyl(i*.2,0,0,.126,.105,1.13,i%2?wood:oak)
      b.cyl(i*.2,1.13,0,.106,0,.27,iron)
    }
    for(const y of [.27,.89])b.box(0,y,0,1.53,.12,.32,jade)
  },
  spikes(b){
    for(const z of [-.31,.25]){
      b.box(0,.03,z,1.33,.14,.18,wood)
      for(let i=-2;i<=2;i++)b.cyl(.25*i,.13,z,.115,0,.57,steel)
    }
  },
  plinth(b){
    b.cyl(0,0,0,.73,.62,.77,{c:0x566568,n:8})
    b.cyl(0,.53,0,.72,.7,.29,jade)
    b.cyl(0,.78,0,.78,.78,.11,gold)
  },
  coping(b){
    b.box(0,2.79,0,3,.13,.52,{c:0xd3bf9d})
    for(let i=-2;i<=2;i++)b.box(i*.62,2.9,0,.39,.32,.45,{c:0xb5a584})
  }
}
export function sculpt(k){
  const b=new Builder(317,k==='marsh')
  forms[k](b)
  const g=b.geometry()
  return g.setAttribute('color',g.getAttribute('tint'))
}
