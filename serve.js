// The game's own server: files over HTTP, worlds over a WebSocket.
import http from 'node:http'
import {createReadStream,statSync,existsSync,readFileSync,writeFileSync,renameSync,mkdirSync,readdirSync,unlinkSync} from 'node:fs'
import {networkInterfaces} from 'node:os'
import {WebSocketServer} from 'ws'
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
  const mb=/^\/models\/meebits\/(\d{5})\.glb$/.exec(p);if(mb&&!existsSync(file))return void meebit(mb[1]).then(()=>give(q,r,file),e=>{r.writeHead(e.message==='missing'?404:502);r.end(e.message)})
  if(!open.test(p)||p.includes('..')||!file.startsWith(root)||!existsSync(file)||!statSync(file).isFile()){r.writeHead(404);return r.end('Not found')}
  give(q,r,file)
})
function give(q,r,file){
  const s=statSync(file),tag=`"${s.size}-${s.mtimeMs|0}"`
  if(q.headers['if-none-match']===tag){r.writeHead(304);return r.end()}
  r.writeHead(200,{'content-type':types[extname(file)]||'application/octet-stream','content-length':s.size,etag:tag,'cache-control':'no-cache'})
  if(q.method==='HEAD')return r.end()
  createReadStream(file).pipe(r)
}
// ---- Meebits. A number the game has not met yet comes from MeebCo's own
// server, the same place the Meebits kit uses, and stays here afterwards.
const dir=join(root,'models/meebits'),asked=new Map(),line=[],KEEP=600;let busy=0
const shipped=new Set(Object.keys(JSON.parse(readFileSync(join(root,'models/crowd.json'),'utf8')).files))
function meebit(id){
  if(+id<1||+id>20000)return Promise.reject(Error('missing'));if(asked.has(id))return asked.get(id)
  const job=(async()=>{if(busy>=4)await new Promise(go=>line.push(go));else busy++
    try{let a;try{a=await fetch(`https://cdn.meebco.com/meebco-site/glb/${id}.glb`,{signal:AbortSignal.timeout(20000)})}catch{throw Error('offline')}
      if(a.status===403||a.status===404)throw Error('missing');if(!a.ok||+a.headers.get('content-length')>2e7)throw Error('offline')
      const b=Buffer.from(await a.arrayBuffer().catch(()=>{throw Error('offline')}));if(b.length>2e7||b.toString('latin1',0,4)!=='glTF'||b.readUInt32LE(8)!==b.length)throw Error('offline')
      mkdirSync(dir,{recursive:true});const to=join(dir,id+'.glb');writeFileSync(to+'.part',b);renameSync(to+'.part',to)
      const l=readdirSync(dir).filter(f=>/^\d{5}\.glb$/.test(f)&&!shipped.has(f.slice(0,5)));if(l.length>KEEP)for(const f of l.map(f=>[statSync(join(dir,f)).mtimeMs,f]).sort((a,b)=>a[0]-b[0]).slice(0,l.length-KEEP))unlinkSync(join(dir,f[1]))
    }finally{const go=line.shift();if(go)go();else busy--}})()
  asked.set(id,job);job.catch(()=>{}).finally(()=>asked.delete(id));return job}
// ---- worlds. Up to four players share one; a save file per world code.
const saves=join(root,'saves'),rooms=new Map(),clean=s=>String(s||'').replace(/[^\p{L}\p{N} _'-]/gu,'').trim().slice(0,18)
function room(code,create,given){
  let r=rooms.get(code);if(r)return r;const file=join(saves,code+'.json');let world
  if(existsSync(file))try{world=JSON.parse(readFileSync(file,'utf8'))}catch{return null}
  if(!world){if(!create)return null;world={...freshWorld(clean(given?.name)||'Mirewild'),pvp:!!given?.pvp}}
  r={code,file,world:{...freshWorld(),...world},players:new Map(),next:1,dirty:true};rooms.set(code,r);return r}
function store(r){if(!r.dirty)return;r.dirty=false;mkdirSync(saves,{recursive:true});const tmp=r.file+'.tmp';writeFileSync(tmp,JSON.stringify(r.world));renameSync(tmp,r.file)}
const send=(p,m)=>{if(p.ws.readyState===1&&p.ws.bufferedAmount<2e6)p.ws.send(typeof m==='string'?m:JSON.stringify(m))},tell=(r,m,not)=>{const s=JSON.stringify(m);for(const p of r.players.values())if(p!==not)send(p,s)}
const wss=new WebSocketServer({server,path:'/world',maxPayload:512*1024,verifyClient:({origin,req})=>{if(!origin)return true;try{return new URL(origin).host===req.headers.host}catch{return false}}})
wss.on('connection',ws=>{
  let me=null,r=null,budget=300,last=Date.now();const no=why=>{ws.send(JSON.stringify({t:'no',why}));ws.close()}
  ws.on('message',(raw,binary)=>{
    const now=Date.now();budget=Math.min(300,budget+(now-last)*.12);last=now;if(--budget<0)return
    let m;try{m=JSON.parse(raw)}catch{return}if(!m||typeof m.t!=='string')return
    if(!me){if(m.t!=='join')return;const code=String(m.code||'').toUpperCase();if(!/^[A-Z0-9]{4,8}$/.test(code))return no('World codes are 4 to 8 letters or numbers');r=room(code,!!m.create,m.world);if(!r)return no('No world with that code');if(r.players.size>=4)return no('That world already has four players')
      me={ws,pid:r.next++,name:clean(m.name)||'Ape',look:m.look||{},pos:null,hits:0,hitAt:0};if(!r.players.size)r.host=me.pid;r.players.set(me.pid,me)
      send(me,{t:'welcome',pid:me.pid,host:r.host,code,world:r.world,peers:[...r.players.values()].filter(p=>p!==me).map(p=>({pid:p.pid,name:p.name,look:p.look}))});tell(r,{t:'peer',pid:me.pid,name:me.name,look:me.look},me);return}
    const host=r.host===me.pid,out={...m,from:me.pid}
    switch(m.t){
      case 'me':if(Array.isArray(m.d)&&m.d.length<40){me.pos=m.d;tell(r,out,me)}break
      case 'mon':case 'atk':case 'ev':if(host)tell(r,out,me);break
      case 'clock':if(host){for(const k of ['clock','day','rainAim'])if(Number.isFinite(m[k]))r.world[k]=m[k];r.dirty=true;tell(r,out,me)}break
      case 'hit':{if(!Number.isFinite(m.n)||m.n<0||m.n>4000)break;const h=r.players.get(r.host);out.by=me.pid;if(h)send(h,out);break}
      case 'pvp':{const t=r.players.get(m.to);if(!r.world.pvp||!t||t===me||!t.pos||!me.pos||!Number.isFinite(m.n))break;if(now-me.hitAt>1000){me.hitAt=now;me.hits=0}if(++me.hits>9||Math.hypot(t.pos[0]-me.pos[0],t.pos[2]-me.pos[2])>42)break;out.n=Math.max(1,Math.min(140,m.n));send(t,out);break}
      case 'pets':if(Array.isArray(m.l)&&m.l.length<=2){me.pets=m.l;tell(r,out,me)}break
      case 'op':if(checkOp(m.o)&&!(m.o.k==='build'&&r.world.builds.length>4000)&&!(m.o.k==='pvp'&&!host)){applyOp(r.world,m.o);r.dirty=true;tell(r,out,me)}break
      case 'look':me.look=m.look||{};tell(r,out,me);break
      case 'help':{const t=r.players.get(m.to);if(t)send(t,out);break}
      case 'chat':out.text=String(m.text||'').slice(0,160);if(out.text)tell(r,out);break
      case 'act':case 'ping':case 'down':case 'up':case 'sleep':tell(r,out,me)}
  })
  ws.on('close',()=>{if(!me)return;r.players.delete(me.pid);if(!r.players.size){store(r);rooms.delete(r.code);return}if(r.host===me.pid)r.host=Math.min(...r.players.keys());tell(r,{t:'left',pid:me.pid,host:r.host})})
  ws.on('error',()=>{})
})
setInterval(()=>{for(const r of rooms.values())store(r)},15000).unref()
for(const s of ['SIGINT','SIGTERM'])process.on(s,()=>{for(const r of rooms.values())store(r);process.exit(0)})
if(process.argv[1]===fileURLToPath(import.meta.url))server.listen(port,()=>{console.log(`Mirewild is running at http://localhost:${port}`);for(const l of Object.values(networkInterfaces()).flat())if(l.family==='IPv4'&&!l.internal)console.log(`Friends on your Wi-Fi can join at http://${l.address}:${port}`)})
