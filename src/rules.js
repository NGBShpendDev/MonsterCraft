// World rules shared by the game and its server. No browser code here.
import {fortKinds,validFort,physical,applyFort} from './fort-rules.js'
export const freshWorld=(name='Mirewild')=>({v:1,name,clock:.34,day:1,rain:0,rainAim:0,builds:[],dug:[],fell:{},take:{},chests:{},plots:{},store:{},pvp:false,faces:1+Math.floor(Math.random()*1e9),folk:[],folkOnly:false,garrison:{crew:[]}})
export const checkOp=o=>{const n=v=>Number.isFinite(v)&&Math.abs(v)<2000,s=v=>typeof v==='string'&&/^[\w-]{1,48}$/.test(v)&&!/^(__proto__|constructor|prototype)$/.test(v);if(!o||typeof o!=='object')return false
  if(fortKinds.has(o.k))return validFort(o)
  return {build:()=>o.o&&s(o.o.id)&&physical(o.o.k)&&n(o.o.x)&&n(o.o.y)&&n(o.o.z)&&Number.isInteger(o.o.r)&&o.o.r>=0&&o.o.r<=3&&n(o.o.a??0),unbuild:()=>s(o.id),dig:()=>n(o.x)&&n(o.z)&&o.r>0&&o.r<6&&Math.abs(o.a)<1.1,fell:()=>Number.isInteger(o.id),take:()=>Number.isInteger(o.id),chest:()=>s(o.id),plot:()=>s(o.id)&&n(o.d),store:()=>s(o.id)&&s(o.i)&&Number.isInteger(o.n)&&Math.abs(o.n)<1e4,pvp:()=>true,folk:()=>Number.isInteger(o.id)&&o.id>0&&o.id<=20000&&['stall','walk','guard',''].includes(o.job)&&(o.name==null||typeof o.name==='string'&&/^[\p{L}\p{N} '_-]{0,14}$/u.test(o.name)),folkonly:()=>typeof o.on==='boolean'}[o.k]?.()||false}
export function applyOp(w,o){ // shared with the server
  if(fortKinds.has(o.k))return applyFort(w,o)
  if(o.k==='build')w.builds.push(o.o);else if(o.k==='unbuild'){if(w.garrison?.post===o.id)delete w.garrison.post;const i=w.builds.findIndex(b=>b.id===o.id);if(i>=0)w.builds.splice(i,1);delete w.store[o.id];delete w.plots[o.id]}
  else if(o.k==='fell')w.fell[o.id]=w.day;else if(o.k==='take')w.take[o.id]=w.day;else if(o.k==='chest')w.chests[o.id]=w.day;else if(o.k==='plot')w.plots[o.id]=o.d
  else if(o.k==='folk'){const l=w.folk??=[],i=l.findIndex(f=>f.id===o.id),f={id:o.id,job:o.job,name:o.name||''};if(!o.job){if(i>=0)l.splice(i,1);if(!l.length)w.folkOnly=false}else if(i>=0)l[i]=f;else if(l.length<24)l.push(f)}else if(o.k==='folkonly')w.folkOnly=o.on&&!!w.folk?.length
  else if(o.k==='store'){const s=w.store[o.id]??={};s[o.i]=(s[o.i]||0)+o.n;if(s[o.i]<=0)delete s[o.i]}else if(o.k==='pvp')w.pvp=!!o.on;else if(o.k==='dig')(w.digs??=[]).push([o.x,o.z,o.r,o.a])}
