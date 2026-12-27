import {boards} from './items.js'

export const seals=s=>boards.slice(0,8).filter(b=>s.trophies.includes(b.id)).length
export const locked=(s,id)=>id==='sovereign'&&seals(s)<8
export const eligible=(s,id)=>boards.some(b=>b.id===id)&&!locked(s,id)
export function route(s){
  if(!eligible(s,s.hunt))return []
  const order=[s.hunt]
  if(Array.isArray(s.huntNext))for(const id of s.huntNext){
    if(order.length===3)break
    if(!order.includes(id)&&eligible(s,id))order.push(id)
  }
  return order
}
export function enqueue(s,id){
  const list=route(s)
  if(!eligible(s,id)||id===s.hunt)return
  if(list.includes(id))list.splice(list.indexOf(id),1)
  else if(list.length<3)list.push(id)
  s.hunt=list.shift()||null;s.huntNext=list
}
export function advance(s,id){
  if(s.hunt!==id)return
  const rest=route(s).slice(1)
  s.hunt=rest.shift()||null;s.huntNext=rest
}
