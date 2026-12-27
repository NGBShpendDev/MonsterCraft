// The wilderness uses the city's beveled joinery, tiled materials, lanterns,
// shadow ranges and near/far piece batches. All positions are world metres.
import {L,lamp,roof,crate,barrel,garland} from './kit.js'
import {wayCrown} from './habitats.js'
import {passes} from './frontier.js'
import {outposts} from './outposts.js'
const {sin,cos,PI}=Math
const brass={l:L.metal,c:0xd69845},jade={l:L.temple,c:0x315955}
const stone={l:L.stone,c:0xb9ae91},wood={l:L.beam,c:0x865638}
function gate(b,post){
  const lights=[],solids=[],arch=post.biome===3,colour=post.colour
  const height=arch?5.3:4.45
  if(post.biome===2||post.biome===0)garland(b,[-3.2,height,.3],[3.2,height,.3],lights,{sag:.81})
  for(const s of [-1,1]){
    const x=s*3.45
    solids.push({x,z:0,r:.58,h:height+.54})
    b.box(x,-.46,0,1.2,1.01,1.2,{...stone,b:.08})
    b.box(x,.55,0,1.28,.18,1.28,jade)
    b.box(x,.73,0,.74,height-.55,.74,arch?stone:wood)
    for(const y of [.78,1.06,height-.42,height-.14])b.box(x,y,0,.83,.10,.83,brass)
    b.box(x,height-.02,0,1.3,.24,1.3,jade)
    for(const face of [-1,1]){
      b.beam([x,height-1.31,.22*face],[x-s*1.46,height,.22*face],.21,arch?stone:wood)
      b.box(x,height-.21,face*.78,.16,.16,1.34,wood)
      lamp(b,x,height-1.04,face*1.29,lights,.63)
      if(!b.lite){
        b.box(x,1.28,face*.385,.37,height-2.55,.043,{l:L.cloth,c:colour})
        for(let i=0;i<4;i++)b.at(x,1.6+i*.39,face*.422,0,0,PI/4,1,()=>b.box(0,-.092,0,.184,.184,.022,brass))
      }
    }
    const u=s*4.1,v=s*5.16
    b.box(x,height-.26,0,4.1,.16,.17,wood)
    b.cloth([u,height-.28,.02],[v,height-.28,.02],[v,1.25,.13],[u,1.36,.13],.11,{c:colour,wave:.12})
    b.cloth([u,1.45,.14],[v,1.35,.14],[v,1.21,.14],[u,1.31,.14],.08,{c:0xe6ad44})
  }
  b.box(0,height,0,8.4,.42,.99,arch?stone:wood)
  b.box(0,height+.43,0,9,.22,1.35,jade)
  wayCrown(b,post.i,height+.64,lights)
  for(const f of [-1,1]){
    for(let j=0;j<3;j++){
      const d=1.22-j*.36
      b.at(0,height+.06,f*(.73+j*.054),0,0,PI/4,1,()=>b.box(0,-d/2,0,d,d,.09,j===1?jade:brass))
    }
    if(!b.lite)for(const s of [-1,1])for(let i=0;i<6;i++)b.box(s*(1+.29*i),height+.07,f*.512,.17,.24,.08,i%2?brass:jade)
  }
  return {solids,lamps:lights}
}
function shelter(b){
  const solids=[],lights=[]
  for(const x of [-2.4,2.4])for(const z of [-1.65,1.65]){
    b.box(x,-.33,z,.49,.69,.49,stone)
    b.box(x,.36,z,.23,2.71,.23,wood)
    solids.push({x,z,r:.23,h:3})
    b.beam([x,2.18,z],[x*.66,3,z],.13,wood)
    b.box(x,2.67,z,.28,.14,.28,brass)
  }
  roof(b,6.5,4.9,3,1.72)
  for(const z of [-1.65,1.65])b.box(0,2.85,z,5.96,.24,.28,wood)
  b.cloth([-2.31,2.9,-1.65],[2.31,2.9,-1.65],[2.25,.49,-1.68],[-2.25,.42,-1.68],.16,{c:0x27625e,stripe:0x417b70})
  lamp(b,-1.62,2.09,1.67,lights,.56)
  b.box(0,0,-1.69,5,.62,.2,wood)
  solids.push({x:0,z:-1.65,w:2.5,d:.12,top:2.9})
  barrel(b,-1.85,.02,-.93);crate(b,-1.14,0,-.95,.81,.08,'veg')
  solids.push({x:-1.5,z:-.94,w:.78,d:.44,top:.88})
  return {solids,lamps:lights}
}
function trailLight(b){
  const lights=[]
  for(let i=0;i<4;i++){
    const w=.77-i*.085
    b.box(0,-.23+i*.25,0,w,.25,w,{...stone,b:.035,ry:i*.11})
  }
  b.box(0,.74,0,.21,1.54,.21,wood)
  b.box(.23,2.29,0,1.12,.13,.16,jade)
  b.box(0,1.55,0,.24,.17,.24,brass)
  lamp(b,.58,1.73,0,lights,.36)
  return {solids:[{x:0,z:0,r:.31,h:2.42}],lamps:lights}
}
export function createWayposts({type,put,chests,stations}){
  type('trail-light',trailLight,{seed:837,range:275,lod:51})
  type('way-shelter',shelter,{seed:838,range:460,lod:90})
  for(const p of passes){
    const {i,x,z}=p
    type('way-'+p.id,b=>gate(b,p),{seed:917+i,range:545,lod:105})
    put('way-'+p.id,x,z)
    put('way-shelter',x-8.5,z-5,.83)
    put('bench',x-8.5,z-5,.83)
    put('camp',x-6,z-1.5)
    stations.push({kind:'cook',x:x-6,z:z-1.5,r:2.6})
    // A different silhouette and use of space at each stop.
    const landmark=['tower','arch','fishing','stilt-1','giantshroom','shrine','stilt-2','tower'][i]
    put(landmark,x+11,z-9,-.75)
    if(p.biome===3){
      for(const dx of [-12,-8,8,12])put('pillar',x+dx,z-15,.14)
    }else if(p.biome===1){
      for(const dx of [-9,-5,7,13])put('giantshroom',x+dx,z-15,i+dx)
    }else{
      for(const dx of [-10,9])put('clutter-'+(i%2),x+dx,z-2,i)
      if(i===2||i===3)put('boat',x-10,z-14,-.76)
      if(i===4)for(const u of [-10,-4,6])put('crystal',x+u,z-12,i+u)
      if(i===5)for(const u of [-12,-5,4,14])put('brazier',x+u,z-13,i+u)
    }
    for(const side of [-1,1]){
      put('planter',x+side*5.5,z+1.8)
      if(i!==1&&i!==5)put('fence',x+side*7.8,z+7.6,-side*.15)
      put('trail-light',x+side*4.45,z+8,side>0?PI:0)
      put('boulders',x+side*13,z+7.5,i*.67)
    }
    chests.push({id:'pass-'+p.id,x:x-6.5,z:z-5,yaw:.83,tier:2})
    // These guides are assigned after existing residents, preserving their IDs.
  }
  // Spread extra rewards across the backcountry, away from the marked roads.
  for(const [i,[x,z]] of outposts.entries()){
    const a=i*2.399963,kind=['ruin','camp','tower','grove','hermit'][i%5]
    const id='outer-'+i
    // Leave backcountry sites unstaffed. Travellers follow the old island roads.
    const at=(key,dx,dz,turn=0)=>put(key,x+dx*cos(a)+dz*sin(a),z-dx*sin(a)+dz*cos(a),a+turn)
    if(kind==='camp'){
      at('way-shelter',0,-3);at('camp',0,1)
      stations.push({kind:'cook',x:x+sin(a),z:z+cos(a),r:2.6})
      at('bench',-2,1,PI/2);at('clutter-0',3,-3)
    }else if(kind==='hermit'){
      at('stilt-'+i%3,0,-3.4);at('clutter-1',4.6,1)
      at('fence',-5,0,PI/2)
    }else if(kind==='tower'){
      at('tower',0,-2.1);at('boulders',4,-3);at('fence',-4,0,PI/2)
    }else{
      at(kind==='ruin'?'shrine':'crystal',0,-2)
      for(let j=0;j<5;j++)at(kind==='ruin'?'pillar':'giantshroom',sin(j*1.17+1)*6,cos(j*1.17+1)*6,j)
    }
    at('trail-light',-3,4)
    chests.push({id,x:x+4.6*sin(a),z:z+4.6*cos(a),yaw:a,tier:2})
  }
}
