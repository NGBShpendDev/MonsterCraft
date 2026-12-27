import {Quaternion,MathUtils} from 'three'
import {joints,stroke} from './swim-clip.js'
// Decode once for all local and remote players. Interpolate across the wrap.
const keys=stroke.map(row=>joints.map((_,j)=>new Quaternion().fromArray(row,4*j).normalize()))
const q=new Quaternion(),tilt=new Quaternion()
export function breaststroke(pose,phase,amount,dive){
  if(amount<.001)return
  const u=phase*keys.length,i=Math.floor(u),a=keys[i],b=keys[(i+1)%keys.length]
  const half=dive*.5
  tilt.set(Math.sin(half),0,0,Math.cos(half))
  for(let j=0;j<joints.length;j++){
    const name=joints[j]
    q.slerpQuaternions(a[j],b[j],u-i)
    // The torso already pitches the arms into a dive. The legs follow
    // from the pelvis, so supply the same extra pitch at both hips.
    if(name.startsWith('thigh'))q.premultiply(tilt)
    pose.get(name).slerp(q,MathUtils.clamp(amount,0,1))
  }
}
