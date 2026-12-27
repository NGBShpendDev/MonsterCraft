// From Mudtopia’s world/detail.js and world/regalia.js, adapted for the beast renderer.
import * as T from 'three'

// One small linear tile for the whole scene. The original paint, tangent
// normals, metal masks and emissive channels remain in their own UV space.
let tile
function relief(){
  if(!tile){
    tile=new T.Texture()
    tile.wrapS=tile.wrapT=T.RepeatWrapping
    tile.ready=new Promise(resolve=>new T.ImageLoader().load(new URL('../models/wild/relief.webp',import.meta.url).href,image=>{
      tile.image=image
      tile.needsUpdate=true
      resolve()
    },undefined,resolve))
  }
  return tile
}

function finish(material,scale,depth,fold=0){
  const grain=relief()
  const jewel=!material.map&&material.emissive.getHex()!==0
  material.customProgramCacheKey=()=>jewel?'river-glass':'marsh-relief'
  material.onBeforeCompile=s=>{
    s.uniforms.reliefTile={value:grain}
    s.uniforms.finishParams={value:new T.Vector3(scale,depth,fold)}
    s.vertexShader='varying vec3 localPoint;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      localPoint=position;`)
    s.fragmentShader='varying vec3 localPoint; uniform sampler2D reliefTile; uniform vec3 finishParams;\n'+s.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        vec2 grainUV=vec2(localPoint.x+.63*localPoint.z,localPoint.y-.57*localPoint.z)*finishParams.x;
        vec3 grain=texture2D(reliefTile,grainUV).rgb-.5;
        float heightDetail=(mix(grain.r,grain.g,finishParams.z)+grain.b*.22)*finishParams.y;
        diffuseColor.rgb*=clamp(1.+heightDetail*1.32,.42,1.58);
        roughnessFactor=clamp(roughnessFactor-heightDetail*.48,.13,1.);`)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 gx=normalize(dFdx(-vViewPosition)),gy=normalize(dFdy(-vViewPosition));
        normal=normalize(normal-.86*(gx*dFdx(heightDetail)+gy*dFdy(heightDetail)));`)
    // Amber and river glass have a luminous core, a band of deep colour
    // and a pale grazing reflection. Reuse the grain for suspended flecks.
    if(jewel)s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float facing=saturate(dot(normal,isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition)));
      float core=pow(facing,4.)*clamp(1.+grain.g*3.,.24,1.75);
      float rim=pow(1.-facing,4.);
      diffuseColor.rgb*=.28+.55*core;
      totalEmissiveRadiance*=.32+core*2.1+rim;
      totalEmissiveRadiance+=vec3(.56,.65,.72)*(rim+.32*core*core);`)
  }
  return material
}

// Linear vertex masks let chased edges, enamel and fireglass share a draw.
// Each instance uses the original Blender buffers, including animated sockets.
const houses=[
 [0xffad54,0xac3020,0xff490b],[0xdff6ff,0x23528a,0x48dcff],
 [0xffce6a,0x0e695b,0x39ffb6],[0xe7b97a,0x462575,0xbc59ff]
]
function regalia(kit){
 const surfaces=new Map()
 function surface(theme){
  if(surfaces.has(theme))return surfaces.get(theme)
  const [g,e,c]=houses[theme%4]
  const uniforms={alloy:{value:new T.Color(g)},enamel:{value:new T.Color(e)},fireglass:{value:new T.Color(c)},radiance:{value:1.6}}
  const m=new T.MeshStandardMaterial({vertexColors:true,metalness:.57,roughness:.36})
  m.name='Champlevé'
  m.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,uniforms)
   shader.uniforms.grainMap={value:relief()}
   shader.vertexShader='varying vec2 paintUV;\n'+shader.vertexShader
    .replace('#include <begin_vertex>','#include <begin_vertex>\n paintUV=uv;')
   shader.fragmentShader='varying vec2 paintUV;uniform sampler2D grainMap;uniform vec3 alloy,enamel,fireglass;uniform float radiance;\n'+shader.fragmentShader
    .replace('#include <color_fragment>',`
      vec3 mask=vColor.rgb;
      vec3 wear=texture2D(grainMap,paintUV*1.8).rgb-.5;
      float patina=clamp(.65*wear.g+.35*wear.r,-.4,.4);
      diffuseColor.rgb=(alloy*mask.r+enamel*mask.g)*(1.+patina*.72)+fireglass*mask.b;
    `)
    .replace('#include <metalnessmap_fragment>',`
      float metalnessFactor=.16+.49*mask.r;
      roughnessFactor+=.17*(1.-mask.r)-.14*mask.b-.33*patina;
    `)
    .replace('#include <emissivemap_fragment>',`
      float cutLight=.61+.5*pow(abs(dot(normal,normalize(vViewPosition))),3.);
      totalEmissiveRadiance=fireglass*mask.b*radiance*(cutLight+.4*wear.b)+mask.b*mask.b*vec3(.56,.41,.24);
    `)
  }
  const result={material:m,uniforms}
  surfaces.set(theme,result)
  return result
 }
 function mount(parent,name,theme,x=0,y=0,z=0,scale=1){
  const {material,uniforms}=surface(theme)
  const o=new T.Mesh(kit.getObjectByName(name).geometry,material)
  o.name=name
  o.position.set(x,y,z);o.scale.setScalar(scale)
  o.receiveShadow=true
  parent.add(o)
  return {o,uniforms}
 }
 return {mount}
}

// Bone, enamel, motif and placement in the fitted bind frame. The guard,
// caller, brute and golem use Mudtopia's original frontier fittings.
const fittings={
  brute:['Spine',0,'Aegis',0,.714,.167,.392],
  golem:['Spine',1,'Aegis',0,.692,.177,.407],
  archer:['Spine',3,'Aegis',0,.706,.11,.285],
  cultist:['Head',2,'Diadem',0,.94,.072,.2],
  imp:['Head',3,'Thorn',-.023,.928,.108,.246],
  ghoul:['Head',1,'Icicle',0,.929,.104,.179],
  heron:['head',1,'Diadem',0,.948,.061,.184],
  serpent:['head',2,'Diadem',-.315,.955,.938,.368],
  sovereign:['Head',3,'Diadem',0,.857,.211,.327],
  witch:['Head',2,'Thorn',0,.966,.119,.258],
  toad:['face',2,'Diadem',0,.979,.292,.34],
  spider:['body',3,'Thorn',0,.647,.269,.31],
  turtle:['head',1,'Icicle',0,.725,.782,.253]
}

export function kitFor(kind){
  return kind==='colossus'?'wild/rootbound':fittings[kind]?'wild/regalia':null
}

// Keep the original albedo, occlusion and normals under a small-scale
// relief layer fixed to the undeformed surface. Thin wet skin catches a
// sharper highlight than shell, cloth, fur or stone.
const hides={
  stag:[0xfff1cd,.78,.23],crab:[0xbbe7e6,.45,.59],sovereign:[0xd0b6fc,.5,.49],
  gator:[0x97c88a,.35,.37],gatorking:[0xffe9b6,.35,.56],turtle:[0xccfffa,.49,.65],
  hopper:[0xadd6a6,.37,.23],toad:[0xffebac,.39,.31],
  spiderling:[0xefac81,.49,.32],spider:[0xcebbff,.32,.42],
  viper:[0x8df2c5,.38,.26],serpent:[0xdbc2ff,.26,.34],
  heron:[0xe9fbff,.66,.23],ghoul:[0xb0d1e0,.48,.45],witch:[0xe0d2ef,.79,.39],
  imp:[0xf6cdad,.58,.32],cultist:[0xf2dfbf,.76,.31],archer:[0xadd9bd,.64,.39],
  gargoyle:[0xb3c9eb,.62,.73],brute:[0xffc18d,.58,.36],
  golem:[0xaed8eb,.7,.82],colossus:[0xcfe8d3,.75,.71]
}

export function wildFinish(b,kind,h,kit){
  const [color,rough,depth]=hides[kind]
  const size=new T.Vector3()
  b.body.traverse(o=>{
    if(!o.isSkinnedMesh)return
    const m=o.material
    m.color.multiply(new T.Color(color))
    m.roughness=m.roughnessMap?Math.min(1,rough+.32):rough
    if(m.map)m.map.anisotropy=8
    if(m.normalMap)m.normalMap.anisotropy=4
    const g=o.geometry
    if(!g.boundingBox)g.computeBoundingBox()
    const span=g.boundingBox.getSize(size).y
    finish(m,7/Math.max(span,.001),depth,kind==='stag'||kind==='heron'?.88:.34)
  })
  if(!kit)return
  b.updateMatrixWorld(true)
  if(kind==='colossus'){
    const emit=[]
    for(const [name,bone] of Object.entries({ThornMask:'Head',BriarCage:'Spine',ThicketL:'LeftArm',ThicketR:'RightArm'})){
      const part=kit.getObjectByName(name)
      b.add(part)
      part.scale.setScalar(h/5.2)
      b.body.getObjectByName(bone).attach(part)
      part.traverse(o=>{
        if(!o.isMesh)return
        const m=o.material=o.material.clone()
        o.castShadow=o.receiveShadow=true
        if(m.name==='CoalHeart'){
          m.emissive.setHex(0x33f5d0)
          emit.push(m)
        }else m.color.setHex(0xc8dcc0)
        finish(m,1.14,.88,.71)
      })
    }
    b.pulse=value=>{for(const m of emit)m.emissiveIntensity=1.62*value}
  }else{
    const [bone,theme,name,x,y,z,k]=fittings[kind]
    const {o,uniforms}=regalia(kit).mount(b,name,theme,x*h,y*h,z*h,h*k)
    o.rotation.x=-.21
    o.castShadow=true
    b.body.getObjectByName(bone).attach(o)
    b.pulse=value=>{uniforms.radiance.value=value}
  }
  b.pulse(1.25)
}
