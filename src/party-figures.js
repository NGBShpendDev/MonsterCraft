// Original field uniforms while the numbered look streams, or when the
// character service is offline. One vertex-coloured draw on the same rig.
import * as T from 'three'
export function uniform(id,rig,bind){
  const palette=[0x369383,0xb15b43,0x37799d,0x8468a1,0x7e924c,0xbb8031]
  const coat=palette[id%6],trim=0xe7ba65,shoe=0x392f34,pants=0x304455
  const skin=[0xb5724b,0xe8ac79,0x91573d,0xf2c794][id%4],hair=[0x4e3027,0x321f21,0xb66b32][id%3]
  return voxelLayer(rig,bind,block=>{
    block('head',0,1.88,0,.46,.46,.41,skin)
    block('head',0,2.09,-.025,.49,.14,.46,hair)
    block('head',0,1.98,-.17,.48,.26,.13,hair)
    block('head',0,2.12,0,.53,.07,.51,coat)
    block('head',0,2.19,0,.43,.09,.41,coat)
    block('head',0,1.78,.208,.096,.023,.015,shoe)
    block('pelvis',0,1.02,0,.375,.22,.27,pants)
    block('spine_02',0,1.245,0,.39,.34,.28,coat)
    block('spine_02',0,1.12,0,.42,.08,.31,shoe)
    block('spine_02',0,1.12,.16,.086,.072,.02,trim)
    block('spine_05',0,1.49,0,.43,.27,.295,coat)
    block('spine_05',0,1.603,0,.47,.094,.35,trim)
    for(const [s,k] of [['l',1],['r',-1]]){
      block('head',k*.103,1.899,.208,.05,.065,.015,0x242125)
      block('head',k*.103,1.971,.208,.09,.03,.015,hair)
      block('upperarm_'+s,k*.363,1.506,0,.34,.19,.21,coat)
      block('lowerarm_'+s,k*.643,1.506,0,.29,.157,.169,skin)
      block('lowerarm_'+s,k*.737,1.506,0,.09,.17,.182,shoe)
      block('hand_'+s,k*.852,1.506,0,.17,.18,.17,skin)
      block('thigh_'+s,k*.108,.8,0,.203,.46,.23,pants)
      block('calf_'+s,k*.108,.387,0,.175,.43,.21,pants)
      block('calf_'+s,k*.108,.236,0,.19,.24,.225,shoe)
      block('foot_'+s,k*.108,.096,.044,.205,.17,.33,shoe)
    }
  })
}

function voxelLayer(rig,bind,build){
  const cube=new T.BoxGeometry().toNonIndexed(),pos=[],colors=[],joints=[],weights=[],keys=Object.keys(bind)
  function block(bone,x,y,z,w,h,d,color){
    const j=keys.indexOf(bone),c=new T.Color(color),v=cube.attributes.position
    for(let i=0;i<v.count;i++){
      pos.push(x+w*v.getX(i),y+h*v.getY(i),z+d*v.getZ(i))
      colors.push(c.r,c.g,c.b);joints.push(j,0,0,0);weights.push(1,0,0,0)
    }
  }
  build(block)
  cube.dispose()
  const g=new T.BufferGeometry()
  for(const [k,l,n] of [['position',pos,3],['color',colors,3],['skinWeight',weights,4]])g.setAttribute(k,new T.Float32BufferAttribute(l,n))
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));g.computeVertexNormals()
  const mesh=new T.SkinnedMesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.85}))
  mesh.castShadow=true;mesh.frustumCulled=false
  mesh.bind(new T.Skeleton(keys.map(n=>rig.bones[n]),keys.map(n=>bind[n])),new T.Matrix4())
  return {mesh,release(){mesh.removeFromParent();mesh.skeleton.dispose();g.dispose();mesh.material.dispose()}}
}

// One skinned layer per armed companion. The head opening and wrists clear
// the square face, mitts and hand sockets in the shared avatar bind pose.
const finish={
  reed:[0x416744,0x769754,0xcada83,0xebe9b8],
  pyre:[0x713436,0xb2452b,0xff9753,0xffdc77],
  rime:[0x315977,0x5099b6,0xb1ecf5,0xe8ffff],
  bloom:[0x583859,0xaa537e,0xee90bc,0xffdf97],
  eclipse:[0x282443,0x544281,0xbb96ff,0x91edde]
}
export function fieldArmor(kit,rig,bind){
  if(!kit||!['helmet','chest','boots','gloves'].some(k=>kit[k]))return
  return voxelLayer(rig,bind,block=>{
    for(const part of ['helmet','chest','boots','gloves']){
      if(!kit[part])continue
      const set=kit[part].split('-')[0]
      const [base,metal,rim,gem]=finish[set]
      if(part==='helmet'){
        const top=(x,y,z,w,h,d,c)=>block('head',x,y,z,w,h,d,c)
        top(0,2.16,-.01,.60,.16,.58,metal)
        top(0,2.25,-.02,.49,.055,.46,base)
        top(0,2.086,.006,.615,.047,.59,rim)
        top(0,2.142,.305,.106,.145,.026,base)
        top(0,2.142,.325,.063,.069,.02,gem)
        for(const s of [-1,1]){
          top(s*.274,2.002,-.056,.063,.164,.39,base)
          top(s*.275,1.96,.136,.064,.107,.062,rim)
          if(['pyre','bloom','rime'].includes(set)){
            top(s*.258,2.24,0,.082,.15,.11,rim)
            top(s*.315,2.302,-.008,.042,.13,.072,gem)
          }
        }
        if(set==='eclipse'||set==='reed')top(0,2.30,-.01,.09,.10,.40,rim)
      }
      if(part==='chest'){
        block('spine_05',0,1.464,0,.478,.27,.354,metal)
        block('spine_05',0,1.572,.01,.487,.047,.373,rim)
        block('spine_05',0,1.474,.188,.146,.14,.046,base)
        block('spine_05',0,1.49,.22,.073,.073,.024,gem)
        block('spine_02',0,1.24,0,.458,.21,.35,base)
        block('spine_02',0,1.29,0,.475,.048,.365,rim)
      }
      for(const [bone,s] of [['l',1],['r',-1]]){
        if(part==='chest'){
          block('upperarm_'+bone,s*.30,1.51,0,.215,.272,.285,metal)
          block('upperarm_'+bone,s*.374,1.51,0,.042,.28,.295,rim)
        }
        if(part==='gloves'){
          block('lowerarm_'+bone,s*.677,1.506,0,.209,.208,.221,metal)
          for(const x of [.58,.765])block('lowerarm_'+bone,s*x,1.506,0,.04,.225,.239,rim)
        }
        if(part==='boots'){
          block('calf_'+bone,s*.108,.32,0,.214,.29,.266,metal)
          block('calf_'+bone,s*.108,.45,0,.218,.063,.29,rim)
          block('calf_'+bone,s*.108,.308,.139,.124,.212,.032,base)
          block('foot_'+bone,s*.108,.101,.057,.219,.169,.374,base)
          block('foot_'+bone,s*.108,.127,.197,.22,.108,.115,metal)
        }
      }
    }
  })
}
