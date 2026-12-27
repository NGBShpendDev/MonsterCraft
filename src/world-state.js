// The part of the world every player shares: buildings, dug ground, felled
// trees, opened chests and the calendar. Every change is one small op.
import {dug,applyDug} from './world.js'
import {trees,taken} from './flora.js'
import {applyOp} from './rules.js'
export {freshWorld} from './rules.js'
export function createWorldState(G,data){
  const w=G.world=data;G.treeById=new Map(trees.map(t=>[t.id,t]));w.grown=w.day
  G.untake=id=>{taken.delete(id)}
  const show=(o,live)=>{
    if(o.k==='build')G.build.place(o.o);else if(o.k==='unbuild')G.build.remove(o.id);else if(o.k==='dig')G.build.digAt(o.x,o.z,o.r,o.a)
    else if(o.k==='fell'){const t=G.treeById.get(o.id);if(t&&!t.gone){if(live)G.topple(t,o.a||0);else G.flora.fell(t)}}
    else if(o.k==='take'){const solid=G.plantSolid(o);G.flora.take({id:o.id,solid});G.flora.refresh()}
    else if(o.k==='chest')G.chestLook?.(o.id);else if(o.k==='folk'||o.k==='folkonly'){G.folk?.recast();G.ui.townChanged?.()}else if(o.k==='pvp')G.hud.toast(o.on?'Players can now fight each other':'Players can no longer fight each other')}
  Object.defineProperties(w,{op:{value(o){applyOp(w,o);show(o,true);G.net.send('op',o);G.persist(true)},enumerable:false},receive:{value(o){applyOp(w,o);show(o,true)},enumerable:false}})
  for(const b of w.builds)G.build.place(b);for(const [x,z,r,a] of w.digs||[])G.build.digAt(x,z,r,a)
  for(const id in w.fell){const t=G.treeById.get(isNaN(id)?id:+id);if(t)G.flora.fell(t)}for(const id in w.take)taken.add(+id);G.flora.refresh();return w}
