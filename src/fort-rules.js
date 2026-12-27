// Shared by solo play, the local server and hosted rooms.
import {validOrder,canOrder,applyOrder} from './garrison-rules.js'
import {pieces} from './items.js'
import {expand,plans} from './blueprints.js'
const byKind=new Map(pieces.map(p=>[p.id,p]))
const id=v=>typeof v==='string'&&/^[\w-]{1,48}$/.test(v)&&!(v in Object.prototype)
const coord=v=>Number.isFinite(v)&&Math.abs(v)<2000
const integer=(v,max)=>Number.isInteger(v)&&v>=0&&v<=max
export const fortKinds=new Set(['plan','relocate','gate','siege','muster'])
export const physical=k=>byKind.has(k)&&!byKind.get(k).tiles
export function validFort(o){
  if(!id(o.id))return false
  if(o.k==='muster')return validOrder(o)
  if(o.k==='gate')return typeof o.open==='boolean'
  if(o.k==='siege')return integer(o.wave,3)&&integer(o.hp,300)&&integer(o.left,20)&&integer(o.seconds,180)
    &&['ready','fight','won','lost','ended'].includes(o.phase)&&Array.isArray(o.hits)&&o.hits.length<=96
    &&o.hits.every(a=>Array.isArray(a)&&a.length===2&&id(a[0])&&integer(a[1],250))
  if(![o.x,o.y,o.z].every(coord)||!integer(o.r,3))return false
  if(o.k==='relocate')return coord(o.a)
  return o.k==='plan'&&o.id.length<=44&&plans.some(p=>p.id===o.plan)
}
export const planParts=o=>expand(byKind.get(o.plan),o)
export function allowFort(o,w,host){
  if(!validFort(o))return false
  if(o.k==='muster')return host&&canOrder(w,o)
  if(o.k==='plan'){
    const parts=planParts(o),ids=new Set(w.builds.map(b=>b.id))
    return w.builds.length+parts.length<=4000&&parts.every(b=>!ids.has(b.id)&&[b.x,b.y,b.z].every(coord))
  }
  if(o.k==='siege')return host&&(['lost','ended'].includes(o.phase)||w.builds.some(b=>b.id===o.id&&['standard','nightfire'].includes(b.k)))
  const b=w.builds.find(b=>b.id===o.id)
  return o.k==='gate'?b?.k==='gate':!!byKind.get(b?.k)?.free
}
export function applyFort(w,o){
  if(o.k==='muster')return applyOrder(w,o)
  if(o.k==='siege')return // a live battle never changes the save
  if(!allowFort(o,w,false))return false
  if(o.k==='plan')w.builds.push(...planParts(o))
  else {
    const b=w.builds.find(b=>b.id===o.id)
    if(o.k==='gate')b.open=o.open
    else Object.assign(b,{x:o.x,y:o.y,z:o.z,r:o.r,a:o.a})
  }
}
