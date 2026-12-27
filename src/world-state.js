// The part of the world every player shares: buildings, dug ground, felled
// trees, opened chests and the calendar. Every change is one small op.
import {dug,applyDug} from './world.js'
import {trees,taken,setTaken} from './flora.js'
import {planParts} from './fort-rules.js'
import {applyOp,freshWorld,checkOp} from './rules.js'
export {freshWorld}

export function createWorldState(G,data){
  const w=G.world=data
  G.treeById??=new Map(trees.map(t=>[t.id,t]))
  G.untake=id=>setTaken(id,false)
  const show=(o,live)=>{
    if(o.k==='muster'){
      if(o.task==='assign'||o.task==='release')G.folk?.recast()
      if(o.task==='deliver')G.chestLook?.(o.id)
      if(!G.net.auth)G.ui.townChanged?.()
    }else if(o.k==='siege')G.build.war.show(o)
    else if(o.k==='plan')for(const part of planParts(o))G.build.place(part)
    else if(o.k==='relocate'||o.k==='gate'){
      const b=w.builds.find(b=>b.id===o.id)
      if(b)G.build.place(b)
      G.build.house.syncBed()
    }
    else if(o.k==='build')G.build.place(o.o);else if(o.k==='unbuild'){G.build.remove(o.id);G.build.house?.syncBed()}else if(o.k==='dig')G.build.digAt(o.x,o.z,o.r,o.a)
    else if(o.k==='fell'){const t=G.treeById.get(o.id);if(t&&!t.gone){if(live)G.topple(t,o.a||0);else G.flora.fell(t)}}
    else if(o.k==='take'){setTaken(o.id,true);G.flora.refresh()}
    else if(o.k==='chest')G.chestLook?.(o.id);else if(o.k==='folk'||o.k==='folkonly'){G.folk?.recast();G.ui.townChanged?.()}else if(o.k==='pvp')G.hud.toast(o.on?'Players can now fight each other':'Players can no longer fight each other')}
  Object.defineProperties(w,{op:{value(o){if(!checkOp(o)||(o.k==='siege'||o.k==='muster')&&!G.net.auth||applyOp(w,o)===false)return false;show(o,true);G.net.send('op',o);if(o.k!=='siege')G.persist(true);return true},enumerable:false},receive:{value(o){if(!checkOp(o)||applyOp(w,o)===false)return;show(o,true)},enumerable:false}})
  synchronize(G,w,[])
  return w
}

// Refresh the scene from an authoritative snapshot without replaying rewards,
// charging the bag a second time, or doubling every terrain change.
export function resumeWorld(G,snapshot){
  const w=G.world,oldDigs=w.digs||[]
  Object.assign(w,freshWorld(),{digs:[]},snapshot)
  G.build.war?.reset()
  synchronize(G,w,oldDigs)
  G.build.house?.syncBed()
  G.folk.recast()
  G.ui.townChanged?.()
}
function synchronize(G,w,oldDigs){
  const builds=new Set(w.builds.map(b=>b.id))
  for(const id of G.build.list.keys())if(!builds.has(id))G.build.remove(id)
  for(const b of w.builds)G.build.place(b)
  const digs=w.digs||[]
  let first=oldDigs.length
  if(!oldDigs.every((op,i)=>op.every((n,j)=>n===digs[i]?.[j]))){
    applyDug([...dug.keys()].map(k=>[k,0]))
    first=0
  }
  for(let i=first;i<digs.length;i++)G.build.digAt(...digs[i])

  w.grown=w.day
  for(const [id,day] of Object.entries(w.fell))if(w.day-day>=3)delete w.fell[id]
  for(const [id,day] of Object.entries(w.take))if(w.day-day>=2)delete w.take[id]
  for(const t of trees){
    if(Object.hasOwn(w.fell,t.id))G.flora.fell(t)
    else if(t.gone)G.flora.regrow(t)
  }
  for(const id of taken)if(!Object.hasOwn(w.take,id))setTaken(id,false)
  for(const id in w.take)setTaken(+id,true)
  G.flora.refresh()
}
