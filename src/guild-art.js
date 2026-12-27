import {L,lamp} from './kit.js'
const {sin,cos,PI}=Math
const oak={l:L.plank,c:0xa76c42},dark={l:L.beam,c:0x613926},light={l:L.beam,c:0xd5a969},
  brass={l:L.metal,c:0xf3bd56},iron={l:L.metal,c:0x464854},jade={l:L.cloth,c:0x137573},
  silk={l:L.cloth,c:0xb93b44},stone={l:L.stone,c:0xb7b097},water={l:L.temple,c:0x34afc8,glow:.65},
  fire={l:L.temple,c:0xff611e,glow:4},gold={l:L.temple,c:0xffca49,glow:3}
const rect=(w,d,top)=>[{x:0,z:0,w,d,top}]
const round=(r,h)=>[{x:0,z:0,r,h}]
const ring=(n,fn)=>{for(let i=0;i<n;i++){const a=i*2*PI/n;fn(sin(a),cos(a),a,i)}}
function disc(b,x,y,z,r,mat){
  b.at(x,y,z,0,PI/2,0,1,()=>b.cyl(0,0,0,r,r,.04,{...mat,n:20}))
}
function blaze(b,x,y,z,s){
  b.at(x,y,z,0,0,0,s,()=>{
    for(const a of [-1,1])b.beam([-.44,.07,a*.24],[.44,.07,-a*.24],.14,dark)
    ring(7,(x,z,a,i)=>b.beam([x*.24,.12,z*.19],[x*.17+.08,.5+.17*cos(i*9),z*.13],.18,{...fire,t2:.01}))
    b.cyl(0,.08,0,.23,.025,.72,{...gold,n:6})
  })
}
function lotus(b,y,r){
  ring(10,(x,z,a,i)=>b.at(0,y,0,a,-.48,0,r,()=>b.ball(0,0,.56,.29,{l:L.cloth,c:i%2?0xffb8c2:0xdc5981,sy:.4,sz:1.9,n:7,m:5})))
  b.ball(0,y+.22*r,0,.39*r,{...gold,n:9,m:6})
}
function barrel(b,y,r,h){
  b.cyl(0,y,0,r*.83,r,h*.5,oak)
  b.cyl(0,y+h*.5,0,r,r*.83,h*.5,oak)
  for(const t of [.06,.5,.91]){
    const w=t===.5?r+.01:r*.89
    b.cyl(0,y+h*t,0,w,w,h*.06,t===.5?iron:brass)
  }
}
export const guildArt={
  leaded(b){
    for(const x of [-1.41,1.41])b.box(x,0,0,.18,2.8,.24,dark)
    for(const y of [0,2.29])for(let i=0;i<9;i++)b.box((i-4)*.3,y,0,.29,.51,.16,oak)
    for(const y of [.5,2.18,2.64])b.box(0,y,0,3,.11,.26,light)
    for(let i=-3;i<=3;i++){
      b.box(i*.38,.61,0,.36,1.57,.05,{l:L.cloth,c:0x80ccd2,glow:1.3})
      b.box(i*.38+.18,.61,0,.037,1.57,.1,dark)
    }
    for(const z of [-.078,.078]){
      disc(b,0,1.4,z,.34,brass)
      disc(b,0,1.4,z*1.65,.27,gold)
      ring(16,(x,y,a,i)=>b.beam([x*.37,1.4+y*.37,z],[x*(i%2?.66:.84),1.4+y*(i%2?.66:.76),z],.065,{...brass,t2:.014}))
      for(const x of [-1.12,1.12])b.at(x,1.4,z,0,0,PI/4,1,()=>b.box(0,-.14,0,.28,.28,.05,jade))
    }
    return rect(1.5,.12,2.8)
  },
  hearth(b){
    for(const y of [0,1.16])b.box(0,y,0,1.78,.21,.88,stone)
    b.box(0,.2,-.31,1.42,1,.15,iron)
    for(let i=0;i<4;i++)for(const x of [-.7,.7])b.box(x,.21+i*.24,0,.31,.231,.72,{...stone,c:i%2?0xaeb3a9:0x928875})
    for(let i=0;i<5;i++)b.box(0,1.38+i*.16,0,1.58-.23*i,.156,.69-.065*i,{l:L.metal,c:0xb5693e})
    b.box(0,2.15,0,.51,.47,.42,iron)
    for(const y of [1.33,2.13,2.55])b.box(0,y,0,y<2?1.74:.58,.064,y<2?.87:.49,brass)
    blaze(b,0,.23,0,1)
    for(let i=-3;i<=3;i++)b.box(i*.15,.2,.4,.03,.37,.04,iron)
    return rect(.87,.43,2.61)
  },
  bath(b){
    for(const s of [-1,1]){
      b.box(0,.05,.46*s,1.65,.61,.15,stone)
      b.box(.75*s,.05,0,.15,.61,1,stone)
      b.box(0,.61,.46*s,1.71,.1,.19,jade)
      b.box(.75*s,.61,0,.19,.1,.86,jade)
      for(const x of [-.75,.75])b.box(x,0,.46*s,.2,.72,.2,brass)
    }
    b.box(0,.51,0,1.36,.05,.83,water)
    for(const x of [-.44,.18,.4])b.at(x,.56,x*.4,0,0,0,1,()=>lotus(b,0,.105))
    b.box(-.51,.48,-.46,.12,.61,.12,brass)
    b.box(-.51,1.01,-.31,.12,.11,.37,brass)
    b.cyl(-.51,.55,-.15,.025,.018,.49,water)
    return rect(.84,.51,.7)
  },
  loom(b){
    for(const x of [-.71,.71]){
      b.box(x,0,0,.12,1.9,.15,oak);b.box(x,0,0,.2,.12,1,dark)
      b.beam([x,.08,.45],[x,1,0],.08,light)
      b.ball(x,1.94,0,.085,brass)
    }
    for(const y of [.3,.95,1.79])b.box(0,y,0,1.61,.12,.17,dark)
    for(let i=-9;i<=9;i++)b.box(i*.061,.32,.035,.014,1.48,.018,i%3?light:brass)
    for(let i=0;i<10;i++)b.box(0,.32+i*.086,.113,1.16,.085,.045,i%4===1?brass:jade)
    for(const x of [-.4,0,.4])b.at(x,.74,.15,0,0,PI/4,1,()=>b.box(0,-.094,0,.188,.188,.022,silk))
    return rect(.77,.35,1.87)
  },
  sofa(b){
    b.box(0,.17,0,1.98,.28,.82,dark)
    for(const x of [-.89,.89]){
      for(const z of [-.32,.32])b.box(x,0,z,.13,.76,.13,oak)
      b.box(x,.72,0,.22,.073,.93,light)
    }
    for(const x of [-.42,.42])b.box(x,.45,0,.83,.19,.77,{...jade,b:.06})
    b.box(0,.51,-.355,1.84,.72,.19,{...jade,b:.06})
    for(let i=-3;i<=3;i++)disc(b,i*.22,.98,-.264,.025,brass)
    for(const x of [-.58,.58])b.at(x,.82,0,.24,-.19,x*.56,1,()=>b.box(0,-.235,0,.41,.47,.18,{...silk,b:.05}))
    return rect(.99,.43,.64)
  },
  iris(b){
    for(let i=0;i<3;i++){
      const r=.75-i*.185,y=.13+i*.47
      b.cyl(0,y-.13,0,r*.42,r*.42,.14,stone)
      b.cyl(0,y,0,r*.65,r,.2,stone)
      b.cyl(0,y+.2,0,r,r,.041,brass)
      b.cyl(0,y+.23,0,r*.95,r*.95,.02,water)
      if(i<2)b.cyl(0,y+.24,0,.095,.075,.24,jade)
      if(i>0)ring(6,(x,z)=>b.beam([x*r,y+.22,z*r],[x*(r+.11),y-.23,z*(r+.11)],.026,water))
    }
    lotus(b,1.31,.26)
    return round(.7,.44)
  },
  bonsai(b){
    b.cyl(0,0,0,.26,.46,.33,jade);b.cyl(0,.32,0,.47,.47,.06,brass)
    b.cyl(0,.37,0,.44,.44,.01,{l:L.earth,c:0x57361a})
    b.beam([0,.35,0],[-.18,.92,0],.18,oak);b.beam([-.18,.88,0],[.1,1.66,0],.135,oak)
    ring(8,(x,z,a,i)=>{
      const d=.48-i*.047,y=1.01+i*.111
      b.beam([-.12,y-.17,0],[x*d,y,z*d],.06,dark)
      b.ball(x*d,y,z*d,.29,{l:L.leaf,c:i%2?0x6fbe5e:0x307948,sy:.58,n:8,m:6})
    })
    return round(.39,.42)
  },
  clockcase(b){
    b.box(0,0,0,.71,2.09,.44,dark)
    b.box(0,.24,.204,.51,1.07,.064,jade)
    for(const y of [.04,1.29,2.08])b.box(0,y,0,.84,.1,.54,light)
    b.box(0,.69,.26,.032,.57,.04,brass);disc(b,0,.64,.27,.15,brass)
    disc(b,0,1.73,.22,.34,brass);disc(b,0,1.73,.27,.294,{l:L.temple,c:0xffe0aa,glow:.4})
    ring(12,(x,y)=>disc(b,x*.239,1.73+y*.239,.31,.024,iron))
    for(const x of [-.12,.18])b.beam([0,1.73,.35],[x,1.84,.35],.035,dark)
    return rect(.38,.25,2.18)
  },
  quiver(b){
    for(const x of [-.49,.49]){
      b.box(x,0,0,.11,1.39,.15,dark);b.box(x,0,0,.19,.1,.62,light)
      b.ball(x,1.39,0,.07,brass)
    }
    for(const y of [.25,.8,1.24])b.box(0,y,0,1.08,.12,.12,oak)
    for(let i=-4;i<=4;i++){
      const x=i*.095
      b.box(x,.29,.073,.023,1.04,.022,light)
      b.cyl(x,1.31,.073,.053,0,.13,iron)
      b.box(x,.31,.073,.047,.15,.065,i%2?silk:jade)
    }
    return rect(.54,.24,1.32)
  },
  wardrum(b){
    for(const x of [-.4,.4])b.box(x,0,0,.11,.36,.78,dark)
    barrel(b,.23,.65,.85)
    b.cyl(0,1.08,0,.55,.55,.047,{l:L.cloth,c:0xf6dfa0})
    ring(14,(x,z,a,i)=>b.beam([x*.55,.34,z*.55],[sin(a+.23)*.57,.99,cos(a+.23)*.57],.04,silk))
    for(const x of [-.25,.25]){b.beam([x,1.14,.48],[-x,1.14,-.28],.039,oak);b.ball(-x,1.14,-.28,.09,silk)}
    return round(.62,1.12)
  },
  nightfire(b){
    for(let i=0;i<3;i++)b.cyl(0,i*.17,0,.67-i*.08,.68-i*.08,.17,stone)
    b.cyl(0,.51,0,.39,.24,1.1,iron);b.cyl(0,1.57,0,.31,.63,.43,brass)
    ring(6,(x,z,a,i)=>{
      b.beam([x*.4,.56,z*.4],[x*.77,2.38,z*.77],.087,{...brass,t2:.035})
      b.at(x*.39,1.08,z*.39,a,0,0,1,()=>b.box(0,-.34,0,.12,.68,.05,fire))
    })
    blaze(b,0,1.98,0,1.45)
    return round(.54,1.96)
  }
}
// Rivets and contrasting trim are in the same instanced geometry as the base.
export function finish(k,b){
  if(['wall','window','door','leaded','half'].includes(k)){
    const h=k==='half'?1.1:2.8
    for(const x of [-1.41,1.41])for(const y of [.11,h-.28]){
      b.box(x,y,0,.19,.095,.23,iron)
      for(const z of [-.12,.12])b.box(x,y+.023,z,.052,.052,.03,brass)
    }
    if(k==='window')b.box(0,.94,.095,1.66,.08,.35,oak)
    if(k==='door')for(const z of [-.12,.12])b.at(0,2.39,z,0,0,PI/4,1,()=>b.box(0,-.09,0,.18,.18,.05,brass))
  }
  if(k==='stonewall'){
    for(const y of [.17,2.6])b.box(0,y,0,3,.116,.43,stone)
    for(const s of [-1,1])for(const x of [-1.26,1.26])b.box(x,2.31,s*.2,.22,.29,.085,iron)
  }
  if(k==='stairs')for(let i=0;i<10;i++)b.box(0,i*.28+.021,1.5-i*.3,1.88,.055,.045,light)
  if(k==='pillar')for(const y of [.13,2.39])b.cyl(0,y,0,.205,.212,.11,iron)
  if(k==='table')for(const x of [-.32,.32])b.box(x,.84,0,.087,.014,.97,jade)
  if(k==='chest')for(const x of [-.43,.43])b.box(x,.17,.31,.052,.27,.044,brass)
  if(k==='bench')lamp(b,.68,1.36,-.25)
  if(k==='ballista')for(const x of [-.41,.41])for(const z of [-.42,.42])b.cyl(x,0,z,.125,.102,.07,brass)
}
