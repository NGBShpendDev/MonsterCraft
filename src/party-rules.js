import {validKit} from './party-equipment.js'
// Saved choices live with the character. Orders, targets and positions last
// only for this expedition. The two room servers share the wire checks below.
export const limit=3
export const arms={
  ironsword:{title:'Sword',school:'blade',range:1.65,delay:1.24,damage:10,skill:3,move:'Slash · Cleave',hint:'Quick cuts. Every third strike hits harder and stuns.'},
  ironspear:{title:'Spear',school:'spear',range:2.55,delay:1.52,damage:13,skill:3,move:'Thrust · Pin',hint:'Keeps a little distance. Every third thrust slows the target.'},
  longbow:{title:'Bow',school:'bow',range:16,delay:2.08,damage:15,skill:0,move:'Shot · Volley',hint:'Backs away to shoot. Every third draw fires a second arrow.'},
  ironaxe:{title:'Axe',school:'brawn',range:1.75,delay:2.15,damage:19,skill:2,move:'Chop · Sweep',hint:'Heavy chops. Every third swing hits nearby enemies too.'}
}
export const jobs={
  gather:['Gather','Collect plants, logs and stone nearby and put them in your Pack.'],
  farm:['Farm','Pick, rotate crops and water beds while you’re at Honeybell Garden.'],
  scout:['Scout','Range ahead and point out unopened treasure within 30 m.'],
  escort:['Escort','Stay close and watch your back.']
}
export const tactics={
  assist:['Assist','Join your attacks and defend against nearby threats.'],
  guard:['Guard','Stay near you and intercept close threats. Take less damage.'],
  hunt:['Hunt','Engage nearby wild enemies first. Leave idle bosses alone.'],
  peace:['Passive','Avoid combat, even on a focus order.']
}
export const volunteers=[
  [314,'Flint','ironsword','gather','assist'],[776,'Mina','longbow','scout','assist'],
  [2233,'Bram','ironspear','farm','guard'],[4444,'Ember','ironaxe','escort','hunt'],
  [5210,'Fern','longbow','gather','guard'],[7623,'Kai','ironsword','farm','assist']
]
export const validId=id=>Number.isInteger(id)&&id>=1&&id<=20000
export const nameOf=id=>volunteers.find(r=>r[0]===id)?.[1]||'Meeb #'+id
export function recruit(id){
  const [,,weapon='ironsword',job='escort',stance='assist']=volunteers.find(r=>r[0]===id)||[]
  return {id,weapon,job,stance,hp:100,rest:0}
}
export function partySave(s){
  const members=[]
  for(const row of Array.isArray(s?.members)?s.members:[]){
    if(!validId(row?.id)||members.some(r=>r.id===row.id))continue
    const r=recruit(row.id)
    for(const [key,choices] of [['weapon',arms],['job',jobs],['stance',tactics]]){
      if(typeof row[key]==='string'&&Object.hasOwn(choices,row[key]))r[key]=row[key]
    }
    if(Number.isFinite(row.hp))r.hp=Math.max(0,Math.min(100,row.hp))
    if(!r.hp)r.rest=Math.min(35,Math.max(1,Number.isFinite(row.rest)?row.rest:35))
    members.push(r)
    if(members.length===limit)break
  }
  return {members,formation:['trail','wide','close'].includes(s?.formation)?s.formation:'close'}
}
export function duty(w,id,player){
  if(id===player)return 'Your avatar'
  if(w.garrison?.crew?.some(h=>h.mb===id))return 'Castle team'
  if(w.helpers?.members?.some(h=>h.id===id&&h.job&&h.job!=='idle'))return 'Helper on shift'
  if(w.folk?.some(h=>h.id===id&&h.job))return 'Town duty'
  for(const d of Object.values(w.properties||{})){
    if(d.staff===id||d.manager?.mb===id||d.inbound?.mb===id||d.visit?.mb===id||
      d.homebound?.some(h=>h.mb===id)||
      d.crew?.some(h=>h.mb===id)||d.depot?.drivers?.some(h=>h.mb===id))return 'Shop duty'
  }
  return ''
}
export function validParty(rows){
  if(!Array.isArray(rows)||rows.length>limit)return false
  const seen=new Set()
  // id, weapon, xyz, yaw, pace, hp, action, progress, swim, special, sequence
  for(const r of rows){
    if(!Array.isArray(r)||![13,17,18].includes(r.length)||!validId(r[0])||seen.has(r[0])||
       typeof r[1]!=='string'||!Object.hasOwn(arms,r[1])||!r.slice(2).every(Number.isFinite))return false
    if(r.length===18&&!validKit(r[17],r[1]))return false
    if(r.length>=17&&(!Number.isInteger(r[13])||r[13]<0||r[13]>8||
       Math.abs(r[14])>1.15||Math.abs(r[15])>1||Math.abs(r[16])>1))return false
    seen.add(r[0])
    if(r.slice(2,5).some(x=>Math.abs(x)>2000)||Math.abs(r[5])>7||r[6]<0||r[6]>24||r[7]<0||r[7]>100||
       ![0,1,2,3,4].includes(r[8])||r[9]<0||r[9]>1||r[10]<0||r[10]>1||![0,1].includes(r[11])||
       !Number.isInteger(r[12])||r[12]<0||r[12]>65535)return false
  }
  return true
}
// Only the first claim can pay out. Use the ordinary take operation for
// replication so manual harvesting, regrowth and rejoining see the same world.
export function forageClaim(w,me,m,blocked=false){
  const {id,x,z,ticket}=m,p=me.pos
  if(!Number.isSafeInteger(ticket)||ticket<=0||!Number.isInteger(id)||id<0||id>=256*256*160||
     ![x,z].every(n=>Number.isInteger(n)&&Math.abs(n)<2000))return
  const ok=!!(!blocked&&!me.inside&&p&&!p[5]&&!p[14]&&!p[24]&&Math.hypot(x-p[0],z-p[2])<=14&&
     (!Object.hasOwn(w.take,id)||w.day-w.take[id]>=2))
  return {t:'forage',ticket,ok,o:{k:'take',id,x,z}}
}
