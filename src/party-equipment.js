// Party equipment uses the hunter's recipes but a separate, counted inventory.
// A loadout reserves a copy. Stowing or dismissing only removes the reservation.
import {gear,weapons} from './items.js'
export const places=['weapon','helmet','chest','gloves','boots']
export const placeNames=['Weapon','Head','Body','Hands','Feet']
export const baseArm={blade:'ironsword',brawn:'ironaxe',spear:'ironspear',bow:'longbow'}
export const catalogue=Object.fromEntries([
  ...Object.entries(weapons).filter(([,o])=>o.cost&&baseArm[o.school]).map(([id,o])=>[id,{...o,id,slot:'weapon'}]),
  ...Object.entries(gear).filter(([,o])=>places.includes(o.slot))
])
export function piece(id){
  return typeof id==='string'&&Object.hasOwn(catalogue,id)?catalogue[id]:null
}
export const stock=(book,id)=>piece(id)?(book.stock[id]||0):0
export function free(book,id){
  const slot=piece(id)?.slot
  if(!slot)return 0
  return stock(book,id)-Object.values(book.worn).filter(g=>g[slot]===id).length
}
export function readEquipment(book,source,rows){
  for(const [id,n] of Object.entries(source?.stock||{})){
    if(piece(id)&&Number.isInteger(n)&&n>0)book.stock[id]=Math.min(n,3)
  }
  for(const r of rows){
    const worn=source?.worn?.[r.id]
    for(const slot of places){
      const id=worn?.[slot],item=piece(id)
      if(item?.slot!==slot||free(book,id)<1)continue
      ;(book.worn[r.id]??={})[slot]=id
      if(slot==='weapon')r.weapon=baseArm[item.school]
    }
  }
}
export function quote(G,book,id){
  const item=piece(id)
  if(!item)return
  const recipe=G.forgeCost(item),coins=recipe.coins||0
  const station=recipe.at!=='hand'
  const here=!station||G.stationNear('bench')
  const count=free(book,id),cost=recipe.cost
  const reason=count?'Copy available':stock(book,id)>=3?'All three copies in use':
    !here?'Needs a workbench or smith':!G.can(cost)?'Missing materials':
    coins>G.save.coins?'Not enough coins':''
  return {cost,coins,count,station,here,reason}
}
export function fit(G,book,r,id,make=false){
  const item=piece(id)
  if(!item||book.worn[r.id]?.[item.slot]===id)return false
  const bill=quote(G,book,id)
  if(make){
    if(bill.reason)return false
    G.pay(bill.cost)
    if(bill.coins)G.coins(-bill.coins)
    book.stock[id]=stock(book,id)+1
  }else if(bill.count<1)return false
  ;(book.worn[r.id]??={})[item.slot]=id
  if(item.slot==='weapon')r.weapon=baseArm[item.school]
  if(make)G.xp((item.at==='hand'?10:25)*item.tier,'maker')
  G.persist()
  return true
}
export function stow(G,book,r,slot){
  const kit=book.worn[r.id]
  if(!kit||!places.includes(slot)||!kit[slot])return false
  delete kit[slot]
  if(!Object.keys(kit).length)delete book.worn[r.id]
  G.persist()
  return true
}

// Stable numeric identifiers on the pose channel. Peers receive no inventory.
const ids=['','club','woodsword','woodspear','woodbow','stoneaxe','stonespear','boneblade',
  'longbow','ironsword','ironaxe','ironspear','cleaver','vinebow','rimespear','broadsword',
  'cinderblade','tidespear','stormhammer','gloombow','judgeblade']
const sets=['','reed','pyre','rime','bloom','eclipse']
export function packKit(kit){
  let bits=ids.indexOf(kit.weapon||'')
  for(let i=1;i<places.length;i++){
    const set=piece(kit[places[i]])?.set
    if(set)bits|=sets.indexOf(set)<<(2+3*i)
  }
  return bits
}
export function validKit(bits,arm){
  if(!Number.isInteger(bits)||bits<0||bits>=1<<17)return false
  const key=bits&31
  if(key&&(key>=ids.length||baseArm[weapons[ids[key]].school]!==arm))return false
  for(let shift=5;shift<17;shift+=3)if(((bits>>shift)&7)>=sets.length)return false
  return true
}
export function unpackKit(bits){
  const kit={}
  if(bits&31)kit.weapon=ids[bits&31]
  for(let i=1;i<places.length;i++){
    const set=sets[(bits>>(2+3*i))&7]
    if(set)kit[places[i]]=set+'-'+places[i]
  }
  return kit
}
