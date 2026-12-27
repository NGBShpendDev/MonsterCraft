import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {loader} from '../ape/scene.js'
import {layers} from './terrain.js'
export const sockets=[[-.59,.14],[0,.14],[.59,.14],[-.31,-.25],[.31,-.25]]
// Keep collision simple. The front of every piece faces local +Z.
const rect=(w,d,top,x=0,z=0)=>({x,z,w,d,top})
const solids={
  oriel:[rect(1.5,.12,2.8),{...rect(1.22,.19,2.48,0,.3),bottom:.69}],
  cupola:[{...rect(1.5,1.5,.96),gable:.86,eave:.1,bottom:-.1},{...rect(1.06,1.06,2.29),bottom:.33},{...rect(.43,.43,3.36),bottom:2.25}],
  heavybag:[rect(.39,.37,1.81),rect(.16,.17,2.61,0,-.74),rect(1.22,.94,.078,-.39)],
  boxing:[rect(2.34,2.34,.34),rect(.61,.18,.17,0,2.5),rect(2.2,.07,1.6,0,-2.17),
    ...[-1,1].flatMap(s=>[rect(.086,2.18,1.6,s*2.17),rect(.72,.07,1.6,s*1.47,2.17)])],
  starvault:[rect(.46,.46,1.65)],springcap:[rect(.67,.67,.39)],frogshow:[rect(.91,.51,1)],
  patina:[{...rect(1.5,1.5,.96),gable:.86,eave:.1,bottom:-.1}],
  portico:[{...rect(1.22,1.5,0),rz:1.5,ramp:0,bottom0:-1.5},{...rect(1.47,1.28,3.16,0,-.23),bottom:2.35},
    ...[-1,1].map(s=>({...rect(.101,.101,2.42,s*1.12,.62),bottom:-1.5}))]
}
// Decode the four Cycles bakes once. Each material slot contributes a tint,
// texture index, emission, roughness and metallic value to one instanced draw.
function finish(atlas){
  const m=new T.MeshStandardMaterial({side:T.DoubleSide})
  m.onBeforeCompile=s=>{
    s.uniforms.hSurface={value:atlas}
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
      attribute vec4 kit; attribute vec3 tint;
      varying vec4 hStyle; varying vec3 hDye; varying vec2 hUV;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
      hDye=tint;hStyle=kit;hUV=uv;`)
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      varying vec4 hStyle; varying vec3 hDye; varying vec2 hUV;
      uniform highp sampler2DArray hSurface;`)
      .replace('#include <map_fragment>',`
        vec3 leather=texture(hSurface,vec3(hUV,hStyle.x)).rgb;
        float grain=leather.b-.5;
        diffuseColor.rgb=hDye*(1.+grain*1.35);`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(hStyle.z-grain*.42,.14,.94);')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=hStyle.w;')
      .replace('#include <normal_fragment_maps>',`
        vec3 dxH=dFdx(-vViewPosition),dyH=dFdy(-vViewPosition);
        vec2 uxH=dFdx(hUV),uyH=dFdy(hUV);
        vec3 perpendicularX=cross(dyH,normal),perpendicularY=cross(normal,dxH);
        vec3 ht=perpendicularX*uxH.x+perpendicularY*uyH.x;
        vec3 hb=perpendicularX*uxH.y+perpendicularY*uyH.y;
        float hs=inversesqrt(max(1.e-14,max(dot(ht,ht),dot(hb,hb))));
        normal=normalize(normal+hs*((leather.r-.5)*ht+(.5-leather.g)*hb)*1.55);`)
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=hDye*hStyle.y;')
  }
  return m
}
export async function homeModels(){
  const [{scene},atlas]=await Promise.all([loader.loadAsync('./models/homestead.glb'),layers('./textures/homestead.webp',4,false)])
  const mat=finish(atlas),library={}
  scene.updateMatrixWorld(true)
  for(const model of scene.children){
    const batches=[]
    model.traverse(o=>{
      if(!o.isMesh)return
      const src=o.geometry,m=o.material,n=src.attributes.position.count
      // Meshopt stores local positions and normals quantised. Decode to float
      // before applying the GLB node matrix, including its scale and offset.
      const g=new T.BufferGeometry()
      for(const attr of ['position','normal','uv']){
        const a=src.attributes[attr],buf=new Float32Array(n*a.itemSize)
        for(let i=0;i<n;i++)for(let j=0;j<a.itemSize;j++)buf[i*a.itemSize+j]=a.getComponent(i,j)
        g.setAttribute(attr,new T.BufferAttribute(buf,a.itemSize))
      }
      g.setIndex(src.index)
      const tint=new Float32Array(n*3),kit=new Float32Array(n*4)
      const style=[Number(m.name[0]),Math.max(m.emissive.r,m.emissive.g,m.emissive.b)*m.emissiveIntensity,m.roughness,m.metalness]
      for(let i=0;i<n;i++){m.color.toArray(tint,i*3);kit.set(style,i*4)}
      g.setAttribute('kit',new T.BufferAttribute(kit,4))
      g.setAttribute('tint',new T.BufferAttribute(tint,3))
      batches.push(g.applyMatrix4(o.matrixWorld))
    })
    const g=mergeGeometries(batches)
    g.computeBoundingBox();g.computeBoundingSphere()
    library[model.name]={g,mat,solids:solids[model.name]}
  }
  // Batch the entire idle station. Only an active drill needs a moving bag.
  const g=mergeGeometries([library.bagstand.g,library.leatherbag.g])
  g.computeBoundingBox();g.computeBoundingSphere()
  library.heavybag={g,mat,solids:solids.heavybag}
  return library
}
