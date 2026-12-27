import {arms,validId,nameOf} from './party-rules.js'
import {piece,readEquipment,fit,stow} from './party-equipment.js'

export const milestones=[0,30,85,165,275,420,600,820]
export const paths=[
  {title:'Battle',keys:['edge','twin','burst']},
  {title:'Guard',keys:['shell','aid','rescue']},
  {title:'Field',keys:['hands','sense','bounty']}
]
export const skills={
  edge:['Keen edge','blade','Deal 12% more damage with any weapon.'],
  twin:['Double strike','swift','Every fourth attack adds a second cut, thrust, chop or arrow for 65% damage.'],
  burst:['Shockwave','sun','Every third attack sends a pulse through nearby hostiles within 3.6 m for 55% damage.'],
  shell:['Brace','shield','Take 12% less damage in every stance.'],
  aid:['First aid','hand','Heal the most injured nearby ally or yourself for 18 HP below half health. 25 s cooldown.'],
  rescue:['Rescue','return','Help a fallen Meeb within 7 m back to their feet. 45 s cooldown.'],
  hands:['Quick hands','leaf','Gather, plant, pick and water 30% faster.'],
  sense:['Trail sense','map','Find chests from 50 m as a scout. Other jobs spot them within 20 m.'],
  bounty:['Bounty','star','Every third gather or crop harvest gives one extra item. Finding a chest also gives Bogmint.']
}
export const reward={hit:5,gather:12,pick:15,sow:9,water:8,scout:18,escort:8,walk:4,aid:5,rescue:12}
const clamp=(n,max)=>Number.isFinite(n)?Math.max(0,Math.min(Math.floor(n),max)):0
export function level(p){
  let n=1
  while(n<milestones.length&&p?.xp>=milestones[n])n++
  return n
}
export const points=p=>level(p)-1-(p?.skills.length||0)
export const knows=(p,k)=>!!p?.skills.includes(k)
export function requirement(p,key){
  const branch=paths.find(b=>b.keys.includes(key))
  if(!branch)return 'Unknown skill'
  if(knows(p,key))return 'Learned'
  const i=branch.keys.indexOf(key)
  if(i&&!knows(p,branch.keys[i-1]))return 'Learn '+skills[branch.keys[i-1]][0]+' first'
  return points(p)>0?'':level(p)===milestones.length?'Reset skills to reassign points':'Earn a point at level '+(level(p)+1)
}
export function student(s){
  const p={xp:clamp(s?.xp,milestones.at(-1)),skills:[],steps:Number.isFinite(s?.steps)&&s.steps>=0&&s.steps<40?s.steps:0,
    aid:clamp(Math.ceil(s?.aid),25),rescue:clamp(Math.ceil(s?.rescue),45),bonus:clamp(s?.bonus,2),
    chests:Array.isArray(s?.chests)?s.chests.filter(x=>typeof x==='string'&&x.length<90).slice(-128):[]}
  if(Array.isArray(s?.skills))for(const k of s.skills.slice(0,9)){
    if(!requirement(p,k))p.skills.push(k)
  }
  return p
}
export function readBook(s,rows){
  const book={profiles:{},stock:{},worn:{}}
  for(const [key,data] of Object.entries(s?.profiles||{})){
    if(validId(+key)&&String(+key)===key)book.profiles[key]=student(data)
  }
  readEquipment(book,s,rows)
  return book
}
// Same calculations for item comparisons and real hits. HP stays normalized to
// 100 for existing saves, field bars, recovery and the peer animation stream.
export function stats(r,p,kit={},hunterLevel=1){
  const rank=level(p)-1,w=piece(kit.weapon),gear=Object.values(kit).map(piece).filter(o=>o?.set)
  const armor=gear.reduce((sum,o)=>sum+o.armour,0)
  const same=gear.length===4&&gear.every(o=>o.set===gear[0].set)?gear[0].set:null
  const damage=(arms[r.weapon].damage+(w?Math.max(2,w.power*.32):0))*(1+Math.min(20,hunterLevel-1)*.028)*
    (1+rank*.03+(knows(p,'edge')?.12:0)+(same==='pyre'?.1:0))
  const taken=(r.stance==='guard'?.58:.82)*(1-rank*.01)*(1-armor/100)*(knows(p,'shell')?.88:1)*(same==='rime'?.92:1)
  const speed=1+rank*.025+(knows(p,'hands')?.30:0)+(same==='reed'?.15:0)
  return {damage,taken,speed,armor,same,element:w?.element,delay:arms[r.weapon].delay*(same==='eclipse'?.9:1)}
}
export const setBonus={reed:'15% faster work',pyre:'10% more damage',rime:'8% less incoming damage',bloom:'Recover 2 HP per attack',eclipse:'10% shorter attack delay'}

export function training(G,rows,group){
  const book=G.save.companions=readBook(G.save.companions,rows)
  const profile=id=>book.profiles[id]
  const enlist=id=>book.profiles[id]??=student()
  for(const r of rows)enlist(r.id)
  const empty=Object.freeze({})
  const equipment=id=>book.worn[id]||empty
  const trained=(a,k)=>knows(profile(a.row.id),k)
  const sheet=r=>stats(r,profile(r.id),equipment(r.id),G.save.level)
  function award(id,event,item){
    const p=profile(id),amount=reward[event]
    if(!p||!Object.hasOwn(reward,event))return
    if(event==='scout'){
      if(p.chests.includes(String(item)))return
      p.chests.push(String(item))
      if(knows(p,'bounty'))G.give('herb',1)
    }
    if((event==='gather'||event==='pick')&&item&&knows(p,'bounty')&&++p.bonus===3){
      p.bonus=0;G.give(item,1)
      G.hud.toast(nameOf(id)+' · Bounty +1')
    }
    const old=level(p),before=p.xp
    p.xp=Math.min(milestones.at(-1),p.xp+amount)
    const a=group.find(a=>a.row.id===id)
    if(a&&old<milestones.length){a.xpUntil=G.t+2.4;a.gain=p.xp-before}
    if(level(p)>old){
      G.hud.toast(nameOf(id)+' · Level '+level(p)+' · New skill point · Party [9]')
      if(a&&!a.hidden){G.fx.seal(a.pos,0xffcf74,1.5);a.showUntil=G.t+3}
    }
    G.persist()
  }
  function learn(r,k){
    const p=profile(r.id)
    if(!rows.includes(r)||requirement(p,k))return false
    p.skills.push(k);G.persist();return true
  }
  function reset(r){
    if(!rows.includes(r))return
    profile(r.id).skills=[];G.persist()
  }
  function dress(r,item,make=false){
    if(!rows.includes(r))return false
    const ok=make==='stow'?stow(G,book,r,item):fit(G,book,r,item,make)
    if(ok){
      const a=group.find(a=>a.row===r)
      if(a){a.swing=a.enemy=null;a.think=0}
    }
    return ok
  }
  function transfer(from,to,id){
    const item=piece(id),src=book.worn[from],slot=item?.slot
    if(!item||from===to.id||!rows.includes(to)||!rows.some(r=>r.id===from)||
       src?.[slot]!==id||equipment(to.id)[slot]===id)return false
    const donor=rows.find(r=>r.id===from)
    // Moving an equipped copy never calls the forge or changes stock.
    if(!dress(donor,slot,'stow'))return false
    return dress(to,id)
  }
  function release(id){delete book.worn[id]}
  function tick(a,dt,revive,waiting){
    const p=profile(a.row.id)
    if(p.rescue>0)p.rescue=Math.max(0,p.rescue-dt)
    if(p.aid>0)p.aid=Math.max(0,p.aid-dt)
    const d=a.lastTrail?.distanceTo(G.p)||0
    if(!a.lastTrail)a.lastTrail=G.p.clone()
    else a.lastTrail.copy(G.p)
    if(waiting||G.ui.modal||G.player.dead||G.rooms?.active)return
    if(d>0&&d<=dt*25&&G.player.speed>.5&&a.pos.distanceTo(G.p)<16&&a.speed>.25){
      p.steps+=d
      if(p.steps>=40){p.steps-=40;award(a.row.id,a.row.job==='escort'?'escort':'walk')}
    }
    if(a.supportAt>G.t||a.swim>.55||a.swing)return
    a.supportAt=G.t+.4
    const close=b=>!b.hidden&&a.pos.distanceTo(b.pos)<=7
    if(!p.rescue&&knows(p,'rescue')){
      const down=group.find(b=>!b.row.hp&&close(b))
      if(down){
        p.rescue=45;revive(down);award(a.row.id,'rescue')
        G.hud.toast(nameOf(a.row.id)+' rescued '+nameOf(down.row.id));return
      }
    }
    if(!p.aid&&knows(p,'aid')){
      let low=50,target
      if(G.stats.health>0&&a.pos.distanceTo(G.p)<=7&&G.stats.health/G.stats.maxHealth<.5){
        low=100*G.stats.health/G.stats.maxHealth;target=G
      }
      for(const b of group)if(b.row.hp>0&&b.row.hp<low&&close(b)){low=b.row.hp;target=b}
      if(!target)return
      if(target===G)G.heal(18)
      else target.row.hp+=18
      p.aid=25;G.fx.seal(target===G?G.p:target.pos,0x82e9bb,1.1)
      G.hud.toast(nameOf(a.row.id)+' · First aid +18 HP');award(a.row.id,'aid')
    }
  }
  return {book,profile,enlist,equipment,trained,sheet,award,learn,reset,dress,transfer,release,tick}
}
