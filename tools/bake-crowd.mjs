// Turns the Meebits kit's motion files into one bone matrix table per skeleton.
// node tools/bake-crowd.mjs <meebits-kit folder>
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {Matrix4,Quaternion,Vector3,DataUtils} from '../vendor/three.core.js'
const kit=process.argv[2],dir='models/meebits/',FPS=15
const clips={idle:'idle1',idle2:'idle3',idle3:'idle_weight_shift_idle_var_a',arms:'idle_arms_crossed_idle_var_a',look:'idle_looking_around_idle_var_a',bench:'idle_bench_sitting_idle_var_a',talk:'conversation_talking_casual_gestures_var_a',listen:'conversation_listening_occasional_nods_var_a',argue:'conversation_arguing_animated_talk_var_a',wave:'gesture_wave_hello_var_a',laugh:'gesture_laugh_var_a',point:'gesture_point_var_a',sell:'present1',sell2:'present2',greet:'greet1',walk:'locomotion_walk_casual_var_a',walk2:'locomotion_walk_casual_var_c',stroll:'locomotion_walk_slow_stroll_var_a',run:'locomotion_run_var_a'}
function read(f){const b=readFileSync(f),n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n)),bin=b.subarray(28+n);return {j,bin}}
function skeleton({j,bin}){
  const parent=[];j.nodes.forEach((n,i)=>(n.children||[]).forEach(c=>parent[c]=i));const local=j.nodes.map(n=>n.matrix?new Matrix4().fromArray(n.matrix):new Matrix4().compose(new Vector3(...(n.translation||[0,0,0])),new Quaternion(...(n.rotation||[0,0,0,1])),new Vector3(...(n.scale||[1,1,1]))))
  const world=[],W=i=>world[i]??=(parent[i]==null?local[i].clone():W(parent[i]).clone().multiply(local[i]));j.nodes.forEach((_,i)=>W(i))
  const s=j.skins[0]
  const by=Object.fromEntries(j.nodes.map((n,i)=>[n.name,i])),p=n=>new Vector3().setFromMatrixPosition(world[by[n]]);const arm=p('upperarm_l').distanceTo(p('lowerarm_l'))+p('lowerarm_l').distanceTo(p('hand_l'))
  return {j,parent,world,joints:s.joints,arm,names:j.nodes.map(n=>n.name)}}
const out={fps:FPS,types:{},files:{}},chunks=[];let at=0
for(const f of readdirSync(dir).filter(f=>f.endsWith('.glb')).sort()){const s=skeleton(read(dir+f)),type=Object.entries({female:.336,male:.37,visitor:.652}).sort((a,b)=>Math.abs(a[1]-s.arm)-Math.abs(b[1]-s.arm))[0][0];out.files[f.slice(0,5)]={type,joints:s.joints.length}
  const T=out.types[type+s.joints.length];if(!T)out.types[type+s.joints.length]={src:s,type}
  else{const d=Math.max(...s.joints.map((q,i)=>s.names[q]!==T.src.names[T.src.joints[i]]?9:new Vector3().setFromMatrixPosition(s.world[q]).distanceTo(new Vector3().setFromMatrixPosition(T.src.world[T.src.joints[i]]))));if(d>.01)console.log(f,type,'rest differs',d.toFixed(3))}
}
for(const [key,T] of Object.entries(out.types)){
  const s=T.src,rest=s.world.map(m=>{const p=new Vector3(),q=new Quaternion(),c=new Vector3();m.decompose(p,q,c);return {p,q,c}});T.joints=s.joints.length;T.names=s.joints.map(i=>s.names[i]);T.clips={}
  for(const [name,file] of Object.entries(clips)){
    const m=JSON.parse(readFileSync(`${kit}/blender/meebits_kit/motions/${file}.json`)),d=m.types[T.type];if(!d){console.log('no',file,T.type);continue}
    const n0=d.frames.length,len=Math.min((n0-1)/m.fps,9),n=Math.max(2,Math.round(len*FPS)),arr=new Uint16Array(n*T.joints*12)
    for(let f=0;f<n;f++){
      const x=f/FPS*m.fps,i0=Math.min(n0-1,x|0),i1=Math.min(n0-1,i0+1),u=x-i0,A=d.frames[i0],B=d.frames[i1],Q=(o)=>new Quaternion(o[1],o[3],-o[2],o[0]).normalize(),pose=[]
      const solve=i=>{if(pose[i])return pose[i];const r=rest[i],pa=s.parent[i],P=pa==null?null:solve(pa),nm=s.names[i];let q,p
        if(A[nm]){const a=Q(A[nm]),b=Q(B[nm]||A[nm]);q=a.slerp(b,u).multiply(r.q)}else q=P?P.q.clone().multiply(rest[pa].q.clone().invert()).multiply(r.q):r.q.clone()
        p=P?r.p.clone().sub(rest[pa].p).applyQuaternion(rest[pa].q.clone().invert()).applyQuaternion(P.q).add(P.p):r.p.clone()
        if(nm==='pelvis'){const a=A.pelvis_offset||[0,0,0],b=B.pelvis_offset||a;p.add(new Vector3(a[0]+(b[0]-a[0])*u,a[2]+(b[2]-a[2])*u,-(a[1]+(b[1]-a[1])*u)))}
        return pose[i]={p,q}}
      s.joints.forEach((i,k)=>{const o=solve(i),M=new Matrix4().compose(o.p,o.q,rest[i].c).multiply(s.world[i].clone().invert()),e=M.elements,b=(f*T.joints+k)*12;for(let r=0;r<3;r++)for(let c=0;c<4;c++)arr[b+r*4+c]=DataUtils.toHalfFloat(e[c*4+r])})
    }
    T.clips[name]={at:at/8,n,loop:m.loop!==false,speed:d.speed||0};chunks.push(Buffer.from(arr.buffer));at+=arr.byteLength
  }
  delete T.src
}
writeFileSync('models/crowd.bin',Buffer.concat(chunks));writeFileSync('models/crowd.json',JSON.stringify(out));console.log((at/1e6).toFixed(1)+'MB',JSON.stringify(out.files),Object.entries(out.types).map(([k,t])=>k+' '+Object.entries(t.clips).map(([n,c])=>n+':'+c.n+(c.speed?'@'+c.speed.toFixed(2):'')).join(' ')).join('\n'))
