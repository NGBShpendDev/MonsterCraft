// Shared by survival, the quick belt and the Pack. A missing preferred stack
// falls back for this use only, so restocking restores the player's choice.
import {ammo,gear,items,slots} from './items.js'
export const resources=[
  ['heart','Health','health','hp'],['bolt','Stamina','stamina','st'],
  ['soul','Mana','mana','mp'],['leaf','Hunger','hunger','food']
]
const provisions=['stew','chowder','steak','skewer','grilled','fruit','egg','fish']
export function belt(s){
  const pick=(preferred,kind,order)=>items[preferred]?.kind===kind&&s.bag[preferred]>0
    ?preferred:order.find(id=>s.bag[id]>0)
  return {
    potion:pick(s.quick,'potion',['salve','elixir']),
    food:pick(s.snack,'food',provisions),
    ammo:pick(s.arrow,'ammo',ammo)
  }
}

export function potionIssue(G,it){
  if(it.kind!=='potion')return ''
  const s=G.stats
  if(it.cure&&['web','chill','poison','burn'].some(k=>G.ail[k]>G.t))return ''
  if(it.heal)return s.health>=s.maxHealth?'Already at full health':''
  if(it.mana)return s.mana>=s.maxMana?'Already at full mana':''
  if(it.stamina)return s.stamina>=s.maxStamina?'Already at full stamina':''
  return it.cure?'No ailments to cure':''
}

export function healAmount(G,it){
  if(it.kind!=='potion'||!it.heal)return it.heal
  const g=G.growth
  return it.heal*(1+.15*g.rank('brew')+.01*(g.mastery('maker').level-1))
}

// Calculate these without applying them. Trying on a ring must never clamp
// live mana or health or send a multiplayer appearance change.
export function equipmentStats(s,rank,worn=s.gear){
  const counts={}
  let arm=0,hp=0,mp=0
  for(const slot of slots){
    const g=gear[worn[slot]]
    if(!g)continue
    arm+=g.armour;hp+=g.health;mp+=g.mana
    counts[g.set]=(counts[g.set]||0)+1
  }
  const discount=rank('fitted'),two=k=>(counts[k]||0)>=2-discount
  const stats={
    armour:Math.round(arm*(1+.08*rank('plate'))*10)/10,
    maxHealth:100+hp+15*rank('hide')+(two('bloom')?30:0)+3*(s.level-1)+40*rank('mireborn'),
    maxStamina:100+12*rank('wind')+(two('reed')?20:0),
    maxMana:100+mp+12*rank('well')+(two('eclipse')?40:0)
  }
  return {counts,discount,stats}
}
