import { loader } from '../ape/scene.js'
// The public client never proxies or bundles character GLBs.
const root = document.querySelector('meta[name="local-cast"]')
  ? './local-cast/'
  : 'https://cdn.meebco.com/meebco-site/glb/'
function file(id) {
  if (!Number.isInteger(id) || id < 1 || id > 20000) throw Error('missing')
  return root + String(id).padStart(5, '0') + '.glb'
}
// Only the colour picture is drawn, so the other maps are dropped before the
// loader spends time and memory on them.
export async function read(id) {
  const r = await fetch(file(id), {
    credentials: 'omit',
    cache: 'force-cache',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(11000)
  })
  if (!r.ok) throw Error(r.status === 404 ? 'missing' : 'offline')
  const b = await r.arrayBuffer(),
    v = new DataView(b)
  if (v.getUint32(0, true) !== 0x46546c67) throw Error('missing')
  const n = v.getUint32(12, true),
    j = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, n)))
  if ([...(j.buffers || []), ...(j.images || [])].some((entry) => entry.uri && !entry.uri.startsWith('data:')))
    throw Error('external asset')
  for (const m of j.materials || []) {
    delete m.normalTexture
    delete m.occlusionTexture
    delete m.emissiveTexture
    if (m.pbrMetallicRoughness) delete m.pbrMetallicRoughness.metallicRoughnessTexture
  }
  let s = JSON.stringify(j)
  const raw = new TextEncoder().encode(s),
    k = (raw.length + 3) & ~3,
    rest = new Uint8Array(b, 20 + n),
    out = new Uint8Array(20 + k + rest.length).fill(32),
    w = new DataView(out.buffer)
  w.setUint32(0, 0x46546c67, true)
  w.setUint32(4, 2, true)
  w.setUint32(8, out.length, true)
  w.setUint32(12, k, true)
  w.setUint32(16, 0x4e4f534a, true)
  out.set(raw, 20)
  out.set(rest, 20 + k)
  return loader.parseAsync(out.buffer, '')
}
