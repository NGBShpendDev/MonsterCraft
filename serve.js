// The game's own server: files over HTTP, worlds over a WebSocket.
import http from 'node:http'
import {createGzip} from 'node:zlib'
import {pipeline} from 'node:stream'
import {createReadStream,statSync,existsSync,readFileSync,writeFileSync,renameSync,mkdirSync} from 'node:fs'
import {networkInterfaces} from 'node:os'
import {WebSocketServer} from 'ws'
import {sieges} from './siege-room.js'
import {validParty,forageClaim} from './src/party-rules.js'
import {advanceGarden,gardenRequest} from './src/garden-rules.js'
import {fortKinds,allowFort} from './src/fort-rules.js'
import {applyOp,checkOp,freshWorld} from './src/rules.js'
import {extname,join,normalize,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
const root=dirname(fileURLToPath(import.meta.url)),port=+(process.env.PORT||4310)
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.glb':'model/gltf-binary','.bin':'application/octet-stream','.svg':'image/svg+xml','.woff2':'font/woff2'}
const open=/^\/(index\.html|view\.html|mv2?\.html|style\.css|src\/|ape\/|vendor\/|models\/|textures\/|data\/|icons\/|fonts\/)/
export const server=http.createServer((q,r)=>{
  let p;try{p=decodeURIComponent(new URL(q.url,'http://x').pathname)}catch{r.writeHead(400);return r.end()}
  if(p==='/')p='/index.html'
  const file=normalize(join(root,p))
  if(/^\/models\/meebits(?:\/|$)/i.test(p)){r.writeHead(404);return r.end('Not found')}
  if(!open.test(p)||p.includes('..')||!file.startsWith(root)||!existsSync(file)||!statSync(file).isFile()){r.writeHead(404);return r.end('Not found')}
  give(q,r,file)
})
function give(q,r,file){
  const s=statSync(file),ext=extname(file)
  // Compress text on the LAN. Grids already use their own gzip stream and
  // must reach the terrain decoder unchanged.
  const compressible=s.size>=1024&&/^(?:\.m?js|\.css|\.html|\.json|\.svg)$/.test(ext)
  const gzip=/(?:^|,)\s*gzip\s*(?:;\s*q=([\d.]+)\s*)?(?=,|$)/i.exec(q.headers['accept-encoding']||'')
  const compress=compressible&&gzip&&Number(gzip[1]??1)>0
  const tag=`"${s.size}-${s.mtimeMs|0}${compress?'-gz':''}"`
  if(compressible)r.setHeader('Vary','Accept-Encoding')
  r.setHeader('ETag',tag)
  r.setHeader('Cache-Control','no-cache')
  if(q.headers['if-none-match']===tag){r.writeHead(304);return r.end()}
  r.setHeader('Content-Type',types[ext]||'application/octet-stream')
  if(compress)r.setHeader('Content-Encoding','gzip')
  else r.setHeader('Content-Length',s.size)
  if(q.method==='HEAD')return r.end()
  const streams=[createReadStream(file)]
  if(compress)streams.push(createGzip({level:4}))
  pipeline(...streams,r,err=>{if(err)r.destroy()})
}
// ---- worlds. Up to four players share one; a save file per world code.
const saves=join(root,'saves'),rooms=new Map(),clean=s=>String(s||'').replace(/[^\p{L}\p{N} _'-]/gu,'').trim().slice(0,18)
function room(code,create,given){
  let r=rooms.get(code);if(r)return r;const file=join(saves,code+'.json');let world
  if(existsSync(file))try{world=JSON.parse(readFileSync(file,'utf8'))}catch{return null}
  if(!world){if(!create)return null;world={...freshWorld(clean(given?.name)||'Mirewild'),pvp:!!given?.pvp}}
  r={code,file,world:{...freshWorld(),...world},players:new Map(),next:1,dirty:true};r.sieges=sieges(r.world,m=>tell(r,m));rooms.set(code,r);return r}
function store(r){if(!r.dirty)return;r.dirty=false;mkdirSync(saves,{recursive:true});const tmp=r.file+'.tmp';writeFileSync(tmp,JSON.stringify(r.world));renameSync(tmp,r.file)}
const send=(p,m)=>{if(p.ws.readyState===1&&p.ws.bufferedAmount<2e6)p.ws.send(typeof m==='string'?m:JSON.stringify(m))},tell=(r,m,not)=>{const s=JSON.stringify(m);for(const p of r.players.values())if(p!==not)send(p,s)}
import {mayHelp,flareReady} from './src/rescue.js'
import {wildEncoder} from './src/wild-stream.js'
import {nextHost,presence} from './src/seat.js'
const wss=new WebSocketServer({server,path:'/world',maxPayload:512*1024,verifyClient:({origin,req})=>{if(!origin)return true;try{return new URL(origin).host===req.headers.host}catch{return false}}})
wss.on('connection',ws=>{
  let me=null,r=null,budget=300,last=Date.now();const no=why=>{ws.send(JSON.stringify({t:'no',why}));ws.close()}
  ws.on('message',(raw,binary)=>{
    const now=Date.now();budget=Math.min(300,budget+(now-last)*.12);last=now;if(--budget<0)return
    let m;try{m=JSON.parse(raw)}catch{return}if(!m||typeof m.t!=='string')return
    if(!me){if(m.t!=='join')return;const code=String(m.code||'').toUpperCase();if(!/^[A-Z0-9]{4,8}$/.test(code))return no('World codes are 4 to 8 letters or numbers');r=room(code,!!m.create,m.world);if(!r)return no('No world with that code');if(r.players.size>=4)return no('That world already has four players')
      me={ws,smooth:m.smooth===1,pid:r.next++,name:clean(m.name)||'Ape',look:m.look||{},pos:null,hits:0,hitAt:0};if(!r.players.size)r.owner=r.host=me.pid;r.players.set(me.pid,me)
      r.stream??=wildEncoder()
      if(me.smooth)r.stream.reset()
      send(me,{t:'welcome',smooth:me.smooth?1:undefined,pid:me.pid,host:r.host,owner:r.owner,code,world:r.world,peers:[...r.players.values()].filter(p=>p!==me).map(p=>({pid:p.pid,name:p.name,look:p.look}))});r.sieges.join(m=>send(me,m));tell(r,{t:'peer',pid:me.pid,name:me.name,look:me.look},me);return}
    const host=r.host===me.pid,out={...m,from:me.pid}
    switch(m.t){
      case 'siegeTable':r.sieges.receive(me,m,msg=>send(me,msg));break
      case 'echo':if(me.smooth&&Number.isSafeInteger(m.seq))send(me,{t:'echo',seq:m.seq});break
      case 'presence':{
        const next=presence(r.players,me,m,r.host)
        if(next!==r.host){r.host=next;tell(r,{t:'authority',host:r.host,owner:r.owner})}
        break
      }
      case 'travelers':
        if(validParty(m.l))tell(r,{t:'travelers',from:me.pid,l:m.l},me)
        break
      case 'forage':{
        const result=forageClaim(r.world,me,m)
        if(!result)return
        if(result.ok){
          applyOp(r.world,result.o);r.dirty=true
          tell(r,{t:'op',o:result.o,from:me.pid},me)
        }
        send(me,result)
        break
      }
      case 'garden':{
        const result=gardenRequest(r.world,me,m)
        if(!result)return
        if(result.receipt){
          r.dirty=true
          tell(r,{t:'garden',state:result.state,fx:{op:result.receipt.op,i:result.receipt.i}},me)
        }
        send(me,result)
        break
      }
      case 'me':if(Array.isArray(m.d)&&m.d.length<40){me.pos=m.d;me.inside=m.inside||null;tell(r,out,me)}break
      case 'mon':{
        if(!host||!Array.isArray(m.l)||m.l.length>512||!m.l.every(row=>Array.isArray(row)&&row.length===14))break
        let frame
        for(const p of r.players.values())if(p!==me)send(p,p.smooth?(frame??=r.stream.encode(out)):out)
        break
      }
      case 'atk':case 'ev':if(host)tell(r,out,me);break
      case 'clock':if(host){for(const k of ['clock','day','rainAim'])if(Number.isFinite(m[k]))r.world[k]=m[k];advanceGarden(r.world);r.dirty=true;tell(r,out,me)}break
      case 'hit':{if(!Number.isFinite(m.n)||m.n<0||m.n>4000)break;const h=r.players.get(r.host);out.by=me.pid;if(h)send(h,out);break}
      case 'pvp':{const t=r.players.get(m.to);if(!r.world.pvp||!t||t===me||!t.pos||!me.pos||!Number.isFinite(m.n))break;if(now-me.hitAt>1000){me.hitAt=now;me.hits=0}if(++me.hits>9||Math.hypot(t.pos[0]-me.pos[0],t.pos[2]-me.pos[2])>42)break;out.n=Math.max(1,Math.min(140,m.n));send(t,out);break}
      case 'pets':if(Array.isArray(m.l)&&m.l.length<=2){me.pets=m.l;tell(r,out,me)}break
      case 'op':if(checkOp(m.o)&&(!fortKinds.has(m.o.k)||allowFort(m.o,r.world,host))&&!(m.o.k==='build'&&(r.world.builds.length>=4000||r.world.builds.some(b=>b.id===m.o.o.id)))&&!(m.o.k==='pvp'&&me.pid!==r.owner)){applyOp(r.world,m.o);if(m.o.k!=='siege')r.dirty=true;tell(r,out,me)}break
      case 'look':me.look=m.look||{};tell(r,out,me);break
      case 'flare':if(!r.world.pvp&&flareReady(me,now))tell(r,{t:'flare',from:me.pid},me);break
      case 'help':{const t=r.players.get(m.to);if(mayHelp(me,t))send(t,out);break}
      case 'chat':out.text=String(m.text||'').slice(0,160);if(out.text)tell(r,out);break
      case 'act':case 'ping':case 'down':case 'up':case 'sleep':tell(r,out,me)}
  })
  ws.on('close',()=>{if(!me)return;r.players.delete(me.pid);r.sieges.depart(me.pid);if(!r.players.size){store(r);rooms.delete(r.code);return}r.host=nextHost(r.players,r.host);if(me.pid===r.owner)r.owner=r.host;tell(r,{t:'left',pid:me.pid,host:r.host,owner:r.owner})})
  ws.on('error',()=>{})
})
setInterval(()=>{for(const r of rooms.values())store(r)},15000).unref()
for(const s of ['SIGINT','SIGTERM'])process.on(s,()=>{for(const r of rooms.values())store(r);process.exit(0)})
if(process.argv[1]===fileURLToPath(import.meta.url))server.listen(port,()=>{console.log(`Mirewild is running at http://localhost:${port}`);for(const l of Object.values(networkInterfaces()).flat())if(l.family==='IPv4'&&!l.internal)console.log(`Friends on your Wi-Fi can join at http://${l.address}:${port}`)})
