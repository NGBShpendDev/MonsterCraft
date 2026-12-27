import * as T from 'three'
import { Builder, L, barrel, basket, crate } from './kit.js'
const { PI, sin, cos, hypot } = Math
const oak = { l: L.plank, c: 0xa36c47 },
  rim = { l: L.metal, c: 0xd5994c }

// Reed shutters hang behind the valance, clear of the counter and its goods.
export function shopHours(G, people) {
  const b = new Builder(24),
    stalls = []
  const merchants = people.filter((h) => h.life && h.role === 'vendor')
  for (const [kind, type] of G.town.pieces.types) {
    if (!kind.startsWith('stall-')) continue
    for (const { m } of type.list) {
      const e = m.elements
      const seller = merchants.find((h) => hypot(h.home.x - e[12], h.home.z - e[14]) < 0.65)
      if (seller) stalls.push({ m, seller })
    }
  }
  for (let i = 0; i < 15; i++)
    b.box(0, -0.091 * (i + 1), 0, 3.25, 0.088, 0.05, { ...oak, c: i % 2 ? 0x83543b : 0x946646, b: 0.005 })
  for (const s of [-1, 1]) b.box(s * 1.29, -1.37, 0.036, 0.1, 1.37, 0.023, { l: L.cloth, c: 0x314c51 })
  b.box(0, -1.4, 0.01, 3.35, 0.06, 0.12, rim)
  b.box(0, -0.87, 0.078, 0.34, 0.34, 0.034, { ...rim, rz: PI / 4 })
  b.box(0, -0.79, 0.11, 0.18, 0.18, 0.026, { ...oak, rz: PI / 4 })
  const mesh = new T.InstancedMesh(b.geometry(), G.kit, stalls.length)
  mesh.name = 'Reed shutters'
  mesh.frustumCulled = false
  mesh.receiveShadow = true
  mesh.castShadow = true
  G.scene.add(mesh)
  const local = new T.Matrix4(),
    placed = new T.Matrix4()
  return (clock) => {
    let n = 0
    for (const { seller, m } of stalls) {
      const { night, start, stop } = seller.life
      const hour = (clock * 24 + (night ? 12 : 0)) % 24
      const drop = T.MathUtils.smoothstep(Math.max(start - hour, hour - stop), 0, 0.105)
      if (!drop) continue
      local.makeScale(1, drop, 1).setPosition(0, 2.32, 1.23)
      mesh.setMatrixAt(n++, placed.multiplyMatrices(m, local))
    }
    mesh.count = n
    if (n) mesh.instanceMatrix.needsUpdate = true
  }
}
export function handcart(b) {
  b.box(0, 0.6, 0, 1.13, 0.14, 2, oak)
  for (const s of [-1, 1]) {
    b.box(0.54 * s, 0.67, 0, 0.08, 0.46, 2, oak)
    b.beam([s * 0.45, 0.65, 0.75], [s * 0.45, 0.45, 2.27], 0.085, oak)
    b.box(0.48 * s, 0.01, 1, 0.11, 0.65, 0.11, oak)
    for (let j = 0; j < 14; j++) {
      const p = (j, r) => [s * 0.72, 0.58 + r * cos((j * PI) / 7), r * sin((j * PI) / 7)]
      if (j % 2 === 0) b.beam(p(j, 0), p(j, 0.54), 0.06, oak)
      b.beam(p(j, 0.53), p(j + 1, 0.53), 0.094, oak)
      b.beam(p(j, 0.59), p(j + 1, 0.59), 0.045, rim)
    }
    b.ball(0.73 * s, 0.58, 0, 0.145, rim)
  }
  b.box(0, 0.72, -0.95, 1.09, 0.4, 0.08, oak)
  barrel(b, 0, 0.76, -0.55)
  crate(b, 0, 0.75, 0.39, 0.83, 0, 'veg')
  basket(b, 0.19, 1.58, 0.27, 0.25, 'berry')
  return { solids: [{ x: 0, z: 0, w: 0.74, d: 1.02, top: 1.5 }] }
}
