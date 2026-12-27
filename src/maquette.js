import * as T from 'three'
import {kitMaterial} from './kit.js'
// One reusable, demand-rendered view. It shares the existing geometry and texture
// data. No extra draw calls while the book is closed or the model is still.
export function turntable(B,surfaces){
  let renderer,scene,cam,model,id,angle=.56,tilt=.47,cut=0,size,mid
  function init(){
    renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
    renderer.setSize(704,418,false)
    renderer.toneMapping=T.ACESFilmicToneMapping
    renderer.toneMappingExposure=1.22
    renderer.clippingPlanes=[new T.Plane(new T.Vector3(0,1,0),.33)]
    scene=new T.Scene();cam=new T.OrthographicCamera(-1,1,1,-1,.05,120)
    const key=new T.DirectionalLight(0xffebc8,3.8),fill=new T.DirectionalLight(0x9ce0ff,2.1)
    key.position.set(-4,6,5);fill.position.set(4,2,-5)
    model=new T.Group()
    scene.add(model,key,fill,new T.HemisphereLight(0xffedd2,0x8da49a,1.67))
    const mat=kitMaterial({wetness:{value:0}},surfaces)
    const initMaterial=mat.onBeforeCompile
    mat.onBeforeCompile=s=>{
      initMaterial(s)
      s.uniforms.lampGlow={value:.5}
      s.fragmentShader=s.fragmentShader.replace('kc=mix(kc,mc,moss);','')
    }
    mat.customProgramCacheKey=()=>'maquette'
    model.userData.paint=mat
    const canvas=renderer.domElement
    let drag
    canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)}
    canvas.onlostpointercapture=()=>drag=null
    canvas.onpointermove=e=>{
      if(!drag)return
      angle-=(e.clientX-drag[0])*.014
      tilt=Math.min(1.49,Math.max(.06,tilt+(e.clientY-drag[1])*.012))
      drag=[e.clientX,e.clientY];draw()
    }
  }
  function draw(){
    const w=size*.5,h=w*418/704
    Object.assign(cam,{left:-w,right:w,top:h,bottom:-h})
    cam.position.set(Math.sin(angle)*Math.cos(tilt),Math.sin(tilt),Math.cos(angle)*Math.cos(tilt)).multiplyScalar(35).add(mid)
    cam.lookAt(mid);cam.updateProjectionMatrix()
    renderer.render(scene,cam)
  }
  return (el,p,action)=>{
    if(!renderer)init()
    if(id!==p.id){id=p.id;angle=.56;cut=0;tilt=p.tiles?.56:.38}
    if(action==='turn')angle+=Math.PI/2
    if(action==='cut'){
      const upstairs=p.cat==='Homes'&&p.tiles.some(t=>t.k==='floor'&&t.y>=2.8)
      cut=(cut+1)%(upstairs?3:2)
      tilt=cut?1.17:.56
    }
    model.clear()
    for(const t of p.tiles||[{x:0,y:0,z:0,r:0,k:id}]){
      if(cut&&(['roof','ridge','patina','cupola','pediment','gable'].includes(t.k)||p.cat==='Homes'&&(cut===2?t.y<2.8:t.y>=2.8)))continue
      const part=B.made.get(t.k),o=new T.Mesh(part.g,part.mat||model.userData.paint)
      o.position.set(t.x,t.y,t.z);o.rotation.y=t.r*Math.PI/2
      model.add(o)
    }
    const box=new T.Box3().setFromObject(model)
    box.min.y=Math.max(-.33,box.min.y)
    mid=box.getCenter(new T.Vector3())
    const s=box.getSize(new T.Vector3()),d=Math.hypot(s.x,s.z)
    size=Math.max(d*1.11,(s.y*Math.cos(tilt)+d*Math.sin(tilt))*1.91,s.y*1.69)
    el.replaceChildren(renderer.domElement)
    draw()
    return cut
  }
}
