import {Mesh} from 'three'
import {Builder,L} from './kit.js'
import {grip,stirrupFor} from '../ape/saddle-fit.js'

const shapes=new Map()
function build({x,y,z,pad}){
  const b=new Builder(7)
  const bronze={l:L.metal,c:0xd0a850},leather={l:L.cloth,c:0x563423}
  // A short saddle skirt leaves the rider's knees clear. Raised leather
  // pads follow the animal's back, underneath the common seat origin.
  if(pad){
    b.ball(0,-pad*.84,0,.433,{l:L.cloth,c:0x643821,n:24,m:12,sy:(pad+.07)/.433,sz:1.17})
    b.ball(0,-pad*.5,0,.412,{l:L.cloth,c:0x833329,n:24,m:12,sy:(pad*.55+.04)/.412,sz:1.21})
  }
  b.cloth([-.32,-.312,-.448],[-.32,-.312,.263],[.32,-.312,.263],[.32,-.312,-.448],-.288,{l:L.cloth,c:0x7a2f2a,n:12,m:6,wave:.012})
  b.ball(0,-.02,0,.295,{l:L.cloth,c:0x6a4226,n:18,m:10,sy:.345,sz:1.13})
  b.at(-.3,.05,-.36,0,0,-Math.PI/2,1,()=>{
    b.cyl(0,0,0,.11,.11,.6,{l:L.cloth,c:0x4f6b52,n:14})
    for(const at of [.12,.44])b.cyl(0,at,0,.12,.12,.04,{l:L.bark,c:0x4a2c18,n:14})
  })
  for(const s of [-1,1]){
    b.beam([s*.18,.04,.21],[s*grip.x,grip.y,grip.z],.03,bronze)
    b.beam([s*grip.x,grip.y,grip.z-.105],[s*grip.x,grip.y,grip.z+.105],.047,leather)
    // Keep the leather behind the knee. The arch clears the toe of the boot.
    const eye=[s*(x-.046),y+.191,z]
    b.beam([s*.228,-.032,-.066],eye,.033,leather)
    b.beam([s*(x-.103),y,z],[s*(x+.103),y,z],.034,bronze)
    for(const side of [-1,1]){
      const corner=[s*(x+side*.103),y+.108,z]
      b.beam([corner[0],y,z],corner,.017,bronze)
      b.beam(corner,eye,.017,bronze)
    }
  }
  b.cyl(0,0,.3,.05,.07,.2,{...bronze,n:10})
  b.ball(0,.22,.3,.08,{l:L.metal,c:0xe8c468,n:10,m:7})
  return b.geometry()
}

export function saddle(kind,material){
  const iron=stirrupFor(kind)
  if(!shapes.has(iron))shapes.set(iron,build(iron))
  const tack=new Mesh(shapes.get(iron),material)
  tack.castShadow=true
  return tack
}
