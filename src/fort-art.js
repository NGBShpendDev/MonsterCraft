// Local +Z is the front. Every return value describes walkable/colliding
// surfaces in the same coordinates as the visible pieces.
import {L,lamp,rug} from './kit.js'
const wood={l:L.beam,c:0x956447},oak={l:L.plank,c:0xc18c56},iron={l:L.metal,c:0x465357},
  brass={l:L.metal,c:0xe8b158},stone={l:L.stone,c:0xa3a39a,b:.027},jade=0x226b69,gold=0xe7b461
const box=(w,d,top,x=0,bottom=0)=>({x,z:0,w,d,top,bottom})
function gateFrame(b){
  for(const x of [-1.26,1.26]){
    for(let i=0;i<6;i++)b.box(x,i*.4,0,.48,.39,.61,{...stone,c:i%2?0x93958e:0xb7afa1})
    for(const y of [0,2.14])b.box(x,y,0,.6,.18,.74,stone)
    for(const z of [-.31,.31])b.box(x,1.35,z,.2,.27,.06,brass)
  }
  for(let i=-3;i<=3;i++)b.box(i*.425,2.32,0,.42,.47,.6,stone)
  for(const z of [-.32,.32])b.box(0,2.29,z,.43,.51,.1,brass)
  return [box(.25,.32,2.8,-1.25),box(.25,.32,2.8,1.25)]
}
function gateLeaf(b,h=0){
  for(let i=-4;i<=4;i++){
    const x=i*.225
    b.box(x,h+.17,0,.1,2.25,.11,iron)
    b.cyl(x,h,0,.012,.088,.22,{...brass,n:4})
  }
  for(const y of [.33,1,1.72,2.18]){
    b.box(0,y+h,0,2.08,.13,.16,wood)
    for(let x=-.9;x<=.91;x+=.45)b.box(x,y+h+.026,0,.07,.07,.2,brass)
  }
  return [box(1.02,.16,h?4.6:2.8,0,h)]
}
function carpet(b,c,trim){
  rug(b,0,.012,0,2.12,1.21,0,c,trim)
  for(const side of [-1,1])for(let i=-6;i<=6;i++)
    b.box(side*1.105,.014,i*.089,.105,.018,.033,{l:L.cloth,c:trim})
  for(const x of [-.7,0,.7])b.at(x,.052,0,Math.PI/4,0,0,1,()=>{
    b.box(0,0,0,.39,.008,.39,{l:L.cloth,c})
    b.box(0,.008,0,.26,.006,.26,{l:L.cloth,c:trim})
    b.box(0,.014,0,.13,.006,.13,{l:L.cloth,c})
  })
  return []
}
export const fortArt={
  runner:b=>carpet(b,jade,0xd8c59a),
  sunrug:b=>carpet(b,0xa03a2e,gold),
  bastion(b){
    // Projecting corners, corbels and a hollow crown. The inner corner is
    // open to the gallery, the two outer faces carry the colours.
    b.box(0,-1,0,1.64,1.45,1.64,stone)
    for(let j=0;j<8;j++){
      const y=.4*j
      for(const side of [-1,1]){
        const x=j%2?.37:.39,w=j%2?.71:.76
        if(j%2)b.box(0,y,side*x,1.49,.392,w,{...stone,c:b.pick([0xa59987,0xa7a494])})
        else b.box(side*x,y,0,w,.392,1.49,{...stone,c:b.pick([0xb1aa94,0x918f86])})
      }
    }
    for(const y of [.45,2.52,3.14])b.box(0,y,0,1.65,.15,1.65,{...stone,c:0xd2bd97})
    for(let i=0;i<4;i++)b.at(0,0,0,i*Math.PI/2,0,0,1,()=>{
      for(const x of [-.53,.53])b.box(x,2.8,.79,.2,.39,.24,stone)
      b.box(.64,3.29,.64,.42,.81,.42,stone)
      b.box(.64,4.1,.64,.47,.11,.47,{...stone,c:0xd2bd97})
      if(i>1)return
      b.box(0,3.29,.73,1,.45,.22,stone)
      b.box(0,2.34,.82,.93,.069,.08,brass)
      for(let j=-4;j<=4;j++){
        const low=.79+.078*Math.abs(j)
        b.box(j*.09,low,.824,.091,2.36-low,.04,{l:L.cloth,c:Math.abs(j)===4?gold:0x9e3426})
      }
      b.at(0,1.77,.85,0,0,Math.PI/4,1,()=>{
        b.box(0,-.215,0,.43,.43,.032,brass)
        b.box(0,-.132,0,.264,.264,.038,{l:L.cloth,c:jade})
      })
    })
    b.cyl(.52,4.2,.52,.044,.038,1.49,wood)
    b.cyl(.52,5.68,.52,.089,0,.2,brass)
    b.cloth([.56,5.65,.52],[1.71,5.6,.59],[1.65,5.06,.73],[.56,4.98,.52],.07,{c:0x9e3426,stripe:gold,n:9,m:4})
    lamp(b,.56,4.5,.56)
    return [box(.76,.76,3.29,0,-1),{...box(.78,.1,3.79,0,3.29),z:.68},box(.12,.78,3.79,.67,3.29)]
  },
  gateFrame,gateLeaf,
  gate:b=>[...gateFrame(b),...gateLeaf(b)],
  raised:b=>[...gateFrame(b),...gateLeaf(b,2.18)],
  parapet(b){
    for(const y of [0,.32])for(let i=-2;i<=2;i++)b.box(i*.6,y,0,.59,.31,.43,stone)
    const shapes=[box(1.5,.23,.67)]
    for(const x of [-1.23,0,1.23]){
      b.box(x,.63,0,.51,.61,.45,stone)
      b.box(x,1.24,0,.57,.11,.49,{...stone,c:0xd4cab2})
      shapes.push(box(.27,.23,1.35,x))
    }
    return shapes
  },
  pediment(b){
    for(let i=-7;i<=7;i++)b.box(.194*i,0,0,.19,.75-Math.abs(i)*.095,.13,oak)
    for(const s of [-1,1])b.beam([0,.78,0],[1.48*s,.04,0],.13,wood)
    return [box(.86,.08,.52)]
  },
  lamp(b){
    b.cyl(0,0,0,.24,.18,.14,{...wood,n:8})
    b.cyl(0,.14,0,.055,.045,1.27,brass)
    lamp(b,0,1.48,0)
    for(const y of [1.2,1.68])b.cyl(0,y,0,.23,.21,.05,brass)
    b.cyl(0,1.25,0,.195,.175,.43,{l:L.cloth,c:0xffbb55,glow:2.1,n:8})
    b.cyl(0,1.73,0,.24,.05,.13,{...wood,n:8})
    return []
  },
  books(b){
    for(const x of [-.69,.69])b.box(x,0,0,.08,1.95,.45,wood)
    b.box(0,0,-.2,1.39,1.92,.055,wood)
    for(let i=0;i<5;i++)b.box(0,.09+i*.45,0,1.48,.07,.48,oak)
    for(let j=0;j<4;j++)for(let i=0;i<(j===2?8:12);i++){
      const x=-.57+i*.102,y=.16+j*.45,h=b.r(.23,.38)
      b.box(x,y,.01,.095,h,.31,{l:L.cloth,c:b.pick([jade,0x964132,0x704365,0xd29f5d])})
      b.box(x,y+h-.07,.168,.084,.016,.01,brass)
    }
    for(let i=0;i<3;i++)b.at(.38+i*.09,1.25,0,0,Math.PI/2,0,1,()=>b.cyl(0,-.16,0,.05,.05,.37,{l:L.cloth,c:0xe6d2a0}))
    lamp(b,-.43,2.2,0)
    return [box(.73,.23,1.96)]
  },
  screen(b){
    for(const s of [-1,0,1])b.at(s*.59,0,Math.abs(s)*.12,-s*.4,0,0,1,()=>{
      b.box(0,.15,0,.57,1.53,.044,{l:L.cloth,c:s?jade:0x963a31})
      for(const x of [-.29,.29])b.box(x,0,0,.052,1.8,.08,wood)
      for(const y of [.14,1.65])b.box(0,y,0,.61,.07,.074,brass)
      for(let i=0;i<4;i++)b.at(0,.45+.29*i,0,0,0,Math.PI/4,1,()=>b.box(0,-.082,0,.164,.164,.058,brass))
    })
    return [box(.91,.18,1.79)]
  },
  lily(b){
    b.cyl(0,0,0,.18,.29,.42,{l:L.brick,c:0x368483,n:12,bulge:.12})
    b.cyl(0,.39,0,.32,.32,.07,brass)
    b.cyl(0,.45,0,.28,.28,.02,{l:L.earth,c:0x4b2e24})
    for(let i=0;i<9;i++)b.at(0,.46,0,i*2.4,0,0,1,()=>{
      b.beam([0,0,.05],[0,b.r(.28,.48),.45],.14,{l:L.cloth,c:0x598441,t2:.02})
      if(i>3)return
      const h=b.r(.42,.72)
      b.beam([0,0,0],[0,h,.21],.022,{l:L.cloth,c:0x51854b})
      for(let j=0;j<6;j++)b.ball(.08*Math.sin(j*1.047),h,.21+.08*Math.cos(j*1.047),.066,{l:L.cloth,c:0xf28e79,glow:.55,n:6,m:4,sy:1.4})
      b.ball(0,h+.07,.21,.065,{...brass,glow:2,n:7,m:4})
    })
    return [box(.24,.24,.45)]
  },
  standard(b){
    for(let i=0;i<3;i++)b.cyl(0,.14*i,0,.56-i*.12,.51-i*.12,.14,{...stone,n:8})
    b.cyl(0,.4,0,.079,.065,3.42,wood)
    b.cyl(0,3.76,0,.15,0,.48,{...brass,n:5})
    b.box(0,3.43,0,1.83,.076,.08,brass)
    for(const x of [-.8,.8])b.ball(x,3.46,0,.094,brass)
    for(let i=-6;i<=6;i++){
      const low=1.44+Math.abs(i)*.08
      b.box(i*.11,low,.09,.112,3.43-low,.046,{l:L.cloth,c:Math.abs(i)===6?gold:0x933733})
      b.box(i*.11,low,.09,.112,.07,.056,brass)
    }
    b.at(0,2.62,.09,0,0,Math.PI/4,1,()=>{
      b.box(0,-.35,0,.7,.7,.07,brass)
      b.box(0,-.255,0,.51,.51,.08,{l:L.cloth,c:jade})
      b.box(0,-.12,0,.24,.24,.09,{...brass,glow:.6})
    })
    return [box(.33,.33,.46)]
  },
  ballista(b){
    for(const x of [-.41,.41])for(const z of [-.42,.42])b.beam([x,0,z],[0,1,0],.15,wood)
    b.cyl(0,.81,0,.28,.28,.22,{...iron,n:10})
    b.box(0,1.03,0,.28,.21,1.7,oak)
    for(const s of [-1,1]){
      b.beam([0,1.16,.52],[.74*s,1.2,.39],.14,wood)
      b.beam([.74*s,1.2,.39],[1.06*s,1.24,.1],.12,{...brass,t2:.075})
      b.beam([1.06*s,1.24,.1],[0,1.27,-.65],.023,iron)
      b.box(s*.12,1.23,0,.04,.075,1.6,iron)
    }
    b.beam([0,1.29,-.66],[0,1.29,.93],.071,oak)
    b.at(0,1.29,.86,0,Math.PI/2,0,1,()=>b.cyl(0,0,0,.118,0,.27,{...iron,n:4}))
    return [box(.46,.56,1.3)]
  }
}
