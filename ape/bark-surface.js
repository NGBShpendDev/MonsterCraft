import {Vector3,Ray} from 'three'
const {sin,cos,hypot,min,max,abs,floor}=Math
const limit=(x,n)=>max(-n,min(n,x))

// Reuse the near mesh that flora already loaded. Build height bins only
// on the first climb of a variant, shared by all instances and players.
let forest
export function bindBark(man,buf,near){
  const cache=new Map()
  forest={near,shape(tree){
    const d=man[tree.kind]?.[tree.v]?.lod[0].bark
    if(!d)return
    if(cache.has(d))return cache.get(d)
    const pos=new Float32Array(buf,d.p,d.v*3),idx=new Uint32Array(buf,d.x,d.i)
    // The first strip in each bark asset is the trunk. Its rings include
    // a duplicate UV seam. Stop at the first disconnected branch or root.
    const bins=new Map(),rings=[],width=idx[5],stride=(width-1)*6
    if(width<4||width>128)return
    for(let i=0;i+stride<=idx.length&&idx[i]===rings.length*width;i+=stride){
      if(idx[i+5]!==idx[i]+width)break
      const row=3*idx[i],center=new Vector3()
      for(let j=0;j<width-1;j++){
        const k=row+j*3
        center.x+=pos[k];center.y+=pos[k+1];center.z+=pos[k+2]
      }
      rings.push(center.multiplyScalar(1/(width-1)))
    }
    if(!rings.length)return
    const last=new Vector3(),row=3*rings.length*width
    for(let k=row;k<row+3*(width-1);k+=3)last.add(new Vector3().fromArray(pos,k))
    rings.push(last.multiplyScalar(1/(width-1)))
    for(let i=0;i<(rings.length-1)*stride;i+=3){
      const a=pos[idx[i]*3+1],b=pos[idx[i+1]*3+1],c=pos[idx[i+2]*3+1]
      const end=floor(max(a,b,c)*2)
      for(let j=floor(min(a,b,c)*2);j<=end;j++){
        if(!bins.has(j))bins.set(j,[])
        bins.get(j).push(i)
      }
    }
    const mesh={pos,idx,bins,rings}
    cache.set(d,mesh)
    return mesh
  }}
}

// Distance along avatar +Z from its original position to a real triangle.
// Trace outwards from the axis plane to avoid catching outer leaves, hanging
// moss and secondary limbs. All sampling is in the tree's own local frame.
export function barkSurface(){
  const ray=new Ray(),a=new Vector3(),b=new Vector3(),c=new Vector3(),hit=new Vector3(),near=[]
  let mesh,scale,depth,lateral,base,cs,sn,shift=0,side=0,previous
  const center=new Vector3()
  function axis(y){
    const rings=mesh.rings
    let j=1
    while(j<rings.length-1&&rings[j].y<y)j++
    const a=rings[j-1],b=rings[j]
    center.lerpVectors(a,b,max(0,min(1,(y-a.y)/max(.001,b.y-a.y))))
  }
  function depthAt(x,y){
    if(!mesh)return
    const row=mesh.bins.get(floor((base+y)*2/scale))
    if(!row)return
    const h=(base+y)/scale
    axis(h)
    const offset=center.x*sn+center.z*cs
    const dx=(lateral+side+x)/scale
    ray.origin.set(cs*dx+sn*offset,h,-sn*dx+cs*offset)
    ray.direction.set(-sn,0,-cs)
    let best=Infinity
    const {pos,idx}=mesh
    for(const k of row){
      a.fromArray(pos,idx[k]*3);b.fromArray(pos,idx[k+1]*3);c.fromArray(pos,idx[k+2]*3)
      if(ray.intersectTriangle(a,b,c,false,hit)){
        const d=offset-(hit.x*sn+hit.z*cs)
        if(d>.055&&d<best)best=d
      }
    }
    if(best<Infinity)return depth+(offset-best)*scale
  }
  function begin(root,branch,weight,dt=1/60){
    mesh=null
    if(!forest||branch?.kind!=='tree'||weight<.01){previous=null;side=shift=0;return}
    const p=root.position,r=root.rotation.y,s=sin(r),co=cos(r)
    let t=branch.a?.tree
    // Remote movement packets carry a phase and heading but no tree id.
    if(!t){
      let best=.75
      for(const other of forest.near(p.x,p.z,3.3,near)){
        const x=other.x-p.x,z=other.z-p.z
        if(x*s+z*co<=0)continue
        const err=abs(hypot(x,z)-other.r-.4)+abs(x*co-z*s)
        if(err<best){best=err;t=other}
      }
    }
    if(!t||!Number.isFinite(t.yaw+t.y+t.s)||!(mesh=forest.shape(t)))return
    scale=t.s;base=p.y-t.y
    depth=(t.x-p.x)*s+(t.z-p.z)*co
    lateral=(p.x-t.x)*co-(p.z-t.z)*s
    sn=sin(r-t.yaw);cs=cos(r-t.yaw)
    // Follow the center line on leaning palms. Bound the difference
    // between the visible pelvis and collision point at a fork.
    const cap=t===previous?max(0,dt)*3:1
    previous=t
    axis((base+1.06)/scale)
    const cross=(center.x*cs-center.z*sn)*scale-lateral
    side+=limit(limit(cross,.85)*weight-side,cap)
    const mid=depthAt(0,1.06)
    // The controller resets the visual root to the simulation point on
    // each tick. Only move the drawing, never the player's collision centre.
    if(mid!==undefined)shift+=limit(limit(mid-.49,.92)*weight-shift,cap)
    else shift+=limit(shift*(Math.exp(-dt*5)-1),cap)
    p.x+=s*shift+co*side;p.z+=co*shift-s*side
  }
  function refine(point,boot){
    if(!mesh)return
    const z=depthAt(point.x,point.y+(boot?.07:0))
    if(z===undefined)return
    const expected=.5+point.x*point.x/(2*max(.2,depth-.5))
    point.z+=limit(z-shift-expected-(boot?.024:.008),.19)
  }
  return {begin,refine,depthAt}
}
