// The ape as it is: fur, vest, shorts and heart glasses. Whatever it carries
// is hung on afterwards. The weapon in use sits in a hand, the rest on its back.
import * as T from 'three'
import {uniform,fieldArmor} from '../src/party-figures.js'
import {Rig} from './art/hero/rig.js'
import {heroMotion} from './hero-motion.js'
import {fur} from './art/hero/kingfisher.js'
import {lens} from './art/hero/lens.js'
import {loadArms,weaponMesh,armourMesh,quiverMesh,reachOf,nocks} from './arms.js'
import {bowString} from './archer.js'
const {sin,PI,max}=Math,{smoothstep}=T.MathUtils
// how each kind of weapon hangs when nobody is fighting: tilt from upright,
// and where it rides on the back
const kinds={
  brawn:{rest:[-.35,.42],back:[.02,.02,-.5]},blade:{rest:[2.32,-.1],back:[.02,.02,2.62]},spear:{rest:[.04,.02],back:[.05,-.02,.42],two:1},bow:{rest:[0,0],back:[-.03,.0,-.55]}}
const vests={classic:null,moss:0x9fc070,ember:0xe8794a,frost:0x9fd0ee,dusk:0x9a7ae0}
function spark(){
  const c=new Uint8Array(64*64*4);for(let i=0;i<4096;i++){const r=Math.hypot((i%64)-31.5,Math.floor(i/64)-31.5)/32;c.set([255,255,255,255*max(0,1-r)**3],4*i)}
  const map=new T.DataTexture(c,64,64);map.magFilter=T.LinearFilter;map.needsUpdate=true
  return new T.Sprite(new T.SpriteMaterial({map,color:0x43ffda,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,opacity:0}))
}
const palette=[0x43ffda,0x72faff,0xff8537,0xc495ff,0x80ccff,0xffdc64]
let bind
export async function createHero(load,look={}){
  const [model]=await Promise.all([load('hero/ape'),loadArms()])
  const root=new T.Group(),body=new T.Group(),staff=new T.Group(),bow=new T.Group(),tip=new T.Group(),glow=spark()
  root.add(body);body.add(model,staff,bow);staff.add(tip);tip.add(glow)
  const cloth=[],skin=[]
  model.traverse(o=>{
    if(!o.isMesh)return;skin.push(o);o.castShadow=true;o.frustumCulled=false;o.material=o.material.clone();o.material.roughness=.76;o.material.metalness=.04
    if(/_(Head|Fur)_Cheetah_GEO/.test(o.name))o.material.onBeforeCompile=fur
    if(/Eyes_Heart/.test(o.name))lens(o.material)
    if(/BikerVest/.test(o.name))cloth.push([o.material,o.material.color.clone()])
  })
  model.getObjectByName('BAYC_Hat_FishermansHat_GEO').visible=false
  const rig=new Rig(model)
  // Record the shared rest pose before the first animation or world transform.
  bind??=Object.fromEntries(rig.list.map(b=>[b.name,b.matrixWorld.clone().invert()]))
  const base=skin.filter(m=>m.visible)
  let chosen=0,version=0,costume=null,ready=Promise.resolve(true)
  let companion=false
  function select(value,field=false){
    const id=Number.isInteger(value)&&value>0&&value<=20000?value:0
    if(id===chosen&&field===companion)return ready
    companion=field
    chosen=id
    const request=++version
    costume?.release();costume=null;rig.mitts=null
    for(const m of base)m.visible=true
    if(!id)return ready=Promise.resolve(true)
    if(field){
      costume=uniform(id,rig,bind);body.add(costume.mesh)
      for(const m of base)m.visible=false
    }
    ready=import('../src/voxel-avatar.js').then(m=>request===version?m.acquire(id,rig,bind):null).then(next=>{
      if(!next||request!==version){next?.release();return false}
      costume?.release();costume=next;rig.mitts=next.mitts;body.add(next.mesh)
      for(const m of base)m.visible=false
      return true
    }).catch(()=>false)
    return ready
  }
  function socket(name){const m=new T.Group();rig.bones[name].add(m);m.quaternion.copy(rig.restWorld.get(rig.bones[name])).invert();return m}
  const sockets={},at=n=>sockets[n]??=socket(n),spine=at('spine_05')
  const holster=new T.Group();holster.position.set(0,-.02,-.235);spine.add(holster)
  const quiver=new T.Group();quiver.position.set(-.09,.02,-.02);quiver.rotation.set(-.12,PI,-.42);holster.add(quiver)
  const string=bowString();bow.add(string.group)
  const animate=heroMotion(rig,root,body,staff,bow,string,(t,cast,spell)=>{const k=smoothstep(cast,.2,.83);glow.material.color.setHex(palette[spell]??palette[0]);glow.material.opacity=k;glow.scale.setScalar(.3+1.3*k)})
  let plates,worn='',held={},sheathed=null
  const pin=(name,mesh,x=0,y=0,z=0)=>{mesh.position.set(x,y,z);mesh.userData.armour=1;at(name).add(mesh);return mesh}
  function dress(gear,show){
    const key=show?(companion?'field:':'')+['helmet','chest','gloves','boots'].map(k=>gear?.[k]||'').join():'';if(key===worn)return;worn=key
    for(const s of Object.values(sockets))for(const o of [...s.children])if(o.userData.armour)s.remove(o)
    plates?.release();plates=null
    if(companion&&show){
      plates=fieldArmor(gear,rig,bind)
      if(plates)body.add(plates.mesh)
      return
    }
    if(!key)return;const set=k=>gear[k]?.split('-')[0]
    if(set('helmet'))pin('head',armourMesh(set('helmet'),'helmet'))
    for(const [side,s] of [['l',1],['r',-1]]){
      if(set('chest')){const m=pin('upperarm_'+side,armourMesh(set('chest'),'shoulder'),s*.06,.0,0);m.rotation.z=-s*1.15}
      if(set('gloves')){const m=pin('lowerarm_'+side,armourMesh(set('gloves'),'gloves'),s*.05);m.scale.x=s}
      if(set('boots'))pin('calf_'+side,armourMesh(set('boots'),'boots'),0,-.1,0)}
  }
  // look: {hand:'melee'|'bow'|'magic', weapon, school, bow, gear, armour, vest}
  function equip(q={}){
    select(q.meebit,q.companion)
    const hand=q.hand||'melee',weapon=q.weapon||'fists',school=q.school||'brawn',b=q.bow||'',key=[hand,weapon,b].join()
    if(held.key!==key){
      staff.remove(...staff.children.filter(o=>o!==tip));bow.remove(...bow.children.filter(o=>o!==string.group));holster.remove(...holster.children.filter(o=>o!==quiver))
      sheathed=null
      const w=weapon==='fists'?null:weaponMesh(weapon),k=kinds[school]||kinds.brawn
      if(w){if(hand==='melee'){w.position.x=-.026;staff.add(w)}else{const [x,y,r]=k.back;w.position.set(x+.05,y+(school==='spear'?.3:-.1),-.03);w.rotation.z=r;holster.add(w)}}
      if(b){const o=weaponMesh(b);if(hand==='bow'){o.rotation.y=PI;bow.add(o)}else{const [x,y,r]=kinds.bow.back;o.position.set(x,y-.06,-.075);o.rotation.set(0,PI/2,0);const g=new T.Group();g.rotation.z=r;g.add(o);holster.add(g)}}
      // Traversal frees both hands. Keep the weapon visible in the back
      // harness, sharing its geometry and materials with the held instance.
      if(hand==='melee'&&w){
        sheathed=weaponMesh(weapon)
        const [x,y,r]=k.back
        sheathed.position.set(x+.05,y+(school==='spear'?.3:-.1),-.03)
        sheathed.rotation.z=r
      }else if(hand==='bow'&&b){
        sheathed=new T.Group()
        const o=weaponMesh(b)
        o.position.set(-.03,-.06,-.075);o.rotation.set(0,PI/2,0)
        sheathed.rotation.z=kinds.bow.back[2];sheathed.add(o)
      }
      if(sheathed){sheathed.name='Harness';holster.add(sheathed);sheathed.visible=false}
      tip.position.set(-.026,hand==='melee'?reachOf[weapon]??.6:.05,0);string.tie(nocks[b]);quiver.visible=!!b;if(b&&!quiver.children.length)quiver.add(quiverMesh())
      held={key,hand,weapon,bow:b,school,empty:hand!=='melee'||!w,rest:k.rest,two:hand==='melee'&&!!k.two||['ironaxe','stormhammer','broadsword','judgeblade'].includes(weapon)&&hand==='melee'}
    }
    const c=vests[q.vest];for(const [m,base] of cloth){m.color.copy(base);if(c)m.color.multiply(new T.Color(c).multiplyScalar(1.5))}
    dress(q.gear,q.armour)
  }
  const update=(dt,t,state)=>{
    // Selection is shared by players, network replicas and traveling companions.
    rig.human=!!costume
    const contact=animate(dt,t,state,held)
    if(sheathed)sheathed.visible=!held.away&&(held.hand==='bow'?!bow.visible:!staff.visible)
    for(const o of staff.children)if(o!==tip)o.visible=!held.away
    return contact
  }
  equip(look);update(0,0,{})
  function dispose(){
    plates?.release();plates=null
    root.removeFromParent();select(0)
    for(const o of skin){o.material.dispose();o.skeleton?.dispose()}
    glow.material.map.dispose();glow.material.dispose()
    const half=string.group.children[0]
    half.geometry.dispose();half.material.dispose()
  }
  return {root,tip,staff,bow,string,update,equip,rig,select,dispose,get chosen(){return chosen},get held(){return held}}
}
