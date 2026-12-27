// Lanternrest's reedfolk. The same number always gives the same face, clothes
// and proportions, so guests keep their identity in solo and shared saves.
import * as T from 'three'
import {random} from './noise.js'
const {sin,cos,min,abs,PI}=Math
export const LAST=20000,isResident=n=>Number.isInteger(n)&&n>0&&n<=LAST
const home=[118,617,722,1429,2487,2604,3001,3472,4211,5390,6464,6902,7819,8506,8745,9560,10382,11920,12600,13820,14455,15559,16025,17320,18882,19871]

function profile(id){
  const r=random(id),colour=(h,s,l)=>new T.Color().setHSL(h,s,l,T.SRGBColorSpace)
  return {id,skin:colour(.17+r()*.42,.32+r()*.32,.38+r()*.24),cloth:colour(r(),.54,.32+r()*.23),
    height:.84+r()*.2,width:.9+r()*.24,face:.87+r()*.24,hat:r()<.56,tilt:r()*.38-.19}
}

// A handful of instanced draws for the whole town, including hand gestures.
// White vertices pick up the resident's dye. The trims keep their own colour.
function parts(detail=1){
  const leather=0x583427,gold=0xf0b85f,ink=0x201c27,cream=0xffe5aa
  const make=draw=>{
    const P=[],N=[],C=[],D=[],I=[]
    function add(g,x,y,z,c,rz=0){
      g.rotateZ(rz);g.translate(x,y,z)
      const a=g.attributes,start=P.length/3,t=new T.Color(c??0xffffff)
      P.push(...a.position.array);N.push(...a.normal.array)
      for(let i=0;i<a.position.count;i++){C.push(t.r,t.g,t.b);D.push(c==null?1:0)}
      for(const i of g.index.array)I.push(start+i)
      g.dispose()
    }
    const oval=(x,y,z,w,h,d,c,rz,n=8)=>add(new T.SphereGeometry(1,n*detail,6*detail).scale(w,h,d),x,y,z,c,rz)
    const bell=(y,top,bottom,h,c)=>add(new T.CylinderGeometry(top,bottom,h,12*detail),0,y,0,c)
    draw(oval,bell)
    const g=new T.BufferGeometry()
    for(const [k,v,n] of [['position',P,3],['normal',N,3],['color',C,3],['dyed',D,1]])g.setAttribute(k,new T.Float32BufferAttribute(v,n))
    g.setIndex(I)
    return g
  }
  return {
    face:make(oval=>{
      oval(0,0,0,.393,.253,.306,null,0,14)
      oval(0,-.099,.028,.36,.156,.29,cream,0,12)
      oval(0,-.051,.296,.17,.011,.027,ink)
      for(const s of [-1,1]){
        oval(s*.213,.162,.043,.161,.169,.158,null,0,10)
        oval(s*.213,.161,.145,.123,.128,.088,gold,0,10)
        oval(s*.206,.166,.189,.098,.102,.061,ink,0,10)
        oval(s*.206-.034,.208,.247,.021,.024,.011,0xfffeec)
        oval(s*.061,.015,.303,.019,.012,.009,leather,s*.34)
        for(let i=0;i<3;i++)oval(s*(.241+i*.038),-.02+.025*(i%2),.243-.032*i,.024,.015,.018,0xfbaf77)
      }
    }),
    hat:make((oval,bell)=>{
      bell(.015,.461,.485,.036,0xb18343);bell(.143,.05,.474,.225,0xdba960)
      bell(.237,.076,.132,.053,leather)
      oval(.095,.296,-.01,.142,.04,.054,0x8eae54,.52)
      oval(-.088,.308,.02,.116,.037,.06,0x578c52,-.76)
    }),
    coat:make((oval,bell)=>{
      bell(.78,.245,.315,.65);bell(.486,.316,.32,.055,gold)
      bell(.69,.301,.307,.116,leather)
      oval(0,.69,.307,.067,.069,.02,gold)
      oval(.22,.608,.202,.13,.133,.101,0x935633)
      oval(.237,.658,.228,.116,.078,.092,leather)
      oval(.24,.633,.312,.023,.023,.024,gold)
      bell(1.055,.268,.294,.134);bell(1.107,.285,.29,.029,cream)
      for(const s of [-1,1])oval(.097*s,1.005,.232,.108,.049,.04,leather,s*.48)
      oval(0,.997,.276,.067,.079,.024,gold)
      oval(0,.997,.293,.039,.053,.021,0x468980)
    }),
    arm:make((oval,bell)=>{
      oval(0,-.178,0,.097,.265,.102)
      oval(0,-.017,0,.115,.143,.133,leather)
      bell(-.334,.092,.096,.041,gold)
      oval(0,-.431,.017,.091,.115,.087)
      for(let j=-1;j<=1;j++)oval(j*.05,-.508,.048,.03,.063,.034)
    }),
    leg:make((oval,bell)=>{
      oval(0,-.208,0,.097,.237,.113)
      bell(-.308,.114,.099,.07,leather)
      oval(0,-.421,.06,.123,.083,.18)
      for(let j=-1;j<=1;j++)oval(j*.076,-.45,.19,.052,.046,.122)
    })
  }
}

function actorBatch(geo,mat,capacity){
  const group=new T.Group(),base=new T.Object3D(),joint=new T.Object3D()
  const meshes=['face','hat','coat','arm','leg','arm','leg'].map(k=>{
    const mesh=new T.InstancedMesh(geo[k],mat,capacity)
    mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    group.add(mesh);return mesh
  })
  function add(h,look){
    const {skin,cloth,height,width,face,tilt}=look,t=h.t,walk=/^walk|stroll/.test(h.clip),sitting=h.clip==='bench'||h.clip==='eat'
    const step=walk?sin(t*5.1):0,bob=walk?.043*abs(step):.009*sin(3*t)
    base.position.set(h.x,h.y,h.z);base.rotation.y=h.yaw;base.scale.set(width,height,width);base.updateMatrix()
    function put(i,tint,x,y,z,rx=0,ry=0,rz=0,k=1){
      joint.position.set(x,y,z);joint.rotation.set(rx,ry,rz);joint.scale.setScalar(k);joint.updateMatrix()
      const m=meshes[i],n=m.count++
      m.setMatrixAt(n,joint.matrix.premultiply(base.matrix));m.setColorAt(n,tint)
    }
    const hammer=h.clip==='hammer',tend=h.clip==='tend',swing=.5-.5*cos(5*t)
    const turn=sin(t*1.4)*(h.clip==='look'?.67:.106),nod=tend?.34:hammer?.12*swing:h.clip==='talk'||h.clip==='laugh'?.11*sin(9*t):.025*cos(3*t)
    put(0,skin,0,1.313+bob,.012,nod,turn,0,face)
    if(look.hat)put(1,skin,0,1.313+bob+.3*face,-.045,nod,turn,tilt,face)
    put(2,cloth,0,bob,0,0,-step*.09)
    for(const s of [-1,1]){
      const wave=s===1&&h.clip==='wave',speak=/^(sell|talk|argue|point|arms)/.test(h.clip)
      const reach=hammer?(s===1?-2.35+swing*1.3:-1.18):tend?-.94+.29*cos(t*4+s):h.clip==='eat'&&s===-1?-1.36+.61*cos(t*1.8):wave?-.36:speak?-.88+s*.39*sin(5*t):-s*step*.46-.08
      put(s===1?3:5,skin,.295*s,.99+bob,0,reach,0,wave?2.47+.34*sin(t*10):s*(.14+.04*cos(t*3)))
      put(s===1?4:6,skin,.149*s,.505+bob,0,sitting?-1.14:s*step*.58,.12*s)
    }
  }
  function reset(){for(const m of meshes)m.count=0}
  function finish(){for(const m of meshes){m.visible=!!m.count;if(m.count){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}}}
  function off(){group.removeFromParent();for(const m of meshes)m.dispose()}
  return {group,add,reset,finish,off}
}

export function createCrowd(gfx){
  const geo=parts(),mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.8})
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float dyed;\n'+shader.vertexShader.replace('#include <color_vertex>',
      'vColor = vec4(color * mix(vec3(1.), instanceColor, dyed), 1.);')
  }
  const frustum=new T.Frustum(),matrix=new T.Matrix4(),sphere=new T.Sphere(new T.Vector3(),1.22)
  let cast=new Map(),street,portrait
  function want(ids){cast=new Map(ids.map(id=>[id,profile(id)]))}
  function draw(people,cam,dt){
    if(!street){street=actorBatch(geo,mat,people.length+6);gfx.scene.add(street.group)}
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
    street.reset()
    for(const h of people){
      h.wear=cast.get(h.mb)
      if(!h.wear||h.asleep)continue
      sphere.center.set(h.x,h.y+.95,h.z)
      const d=cam.position.distanceToSquared(sphere.center)
      if(d>170*170)continue
      h.t+=dt*h.rate
      if(d<22*22||frustum.intersectsSphere(sphere))street.add(h,h.wear)
    }
    street.finish()
  }
  function figure(id){
    const one=actorBatch(portrait??=parts(2),mat,1),look=profile(id),h={x:0,y:0,z:0,yaw:0,t:0}
    function animate(name,dt){h.clip=name==='attack'?'wave':name;h.t+=dt;one.reset();one.add(h,look);one.finish()}
    animate('idle',0)
    return {mesh:one.group,h:(look.hat?1.99:1.66)*look.height,off:one.off,animate}
  }
  function play(h,clip,rate=1){if(h.clip!==clip){h.t=0;h.clip=clip}h.rate=rate}
  return {home,want,draw,play,figure,get kinds(){return [...cast.values()]},length:h=>h.clip==='wave'?1.6:3}
}
