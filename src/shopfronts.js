import * as T from 'three'
import { Builder, L } from './kit.js'

// One instanced sign and frame for each trade. The little brass sunrise
// marks a residential door, even under a deep awning.
export function enamel(text, color) {
  const c = document.createElement('canvas')
  c.width = 768
  c.height = 160
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#' + color.toString(16).padStart(6, '0')
  ctx.fillRect(0, 0, 768, 160)
  const grad = ctx.createLinearGradient(0, 0, 0, 160)
  grad.addColorStop(0, '#fff1bb37')
  grad.addColorStop(1, '#120c12a8')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 768, 160)
  ctx.strokeStyle = '#eeb961'
  ctx.lineWidth = 5
  ctx.strokeRect(9, 9, 750, 142)
  ctx.lineWidth = 2
  ctx.strokeRect(16, 16, 736, 128)
  ctx.font = 'bold 76px Georgia'
  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffedbf'
  ctx.fillText(text, 384, 103, 615)
  for (const x of [47, 721]) {
    ctx.save()
    ctx.translate(x, 80)
    ctx.rotate(Math.PI / 4)
    ctx.fillRect(-11, -11, 22, 22)
    ctx.restore()
  }
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.MeshBasicMaterial({ map })
}
export function shopfronts(G, list) {
  const P = G.town.pieces
  for (const a of list) {
    const key = (a.type === 'shop' ? 'kiosk-' : 'entry-') + (a.kind || 'home')
    if (!P.types.has(key)) {
      const b = new Builder(a.id + 17),
        wood = { c: 0x603722, l: L.beam },
        gold = { c: 0xffbc54, l: L.metal }
      const parts = []
      if (a.kind) {
        b.box(0, 2.12, 0.43, 2.14, 0.52, 0.12, wood)
        for (const s of [-1, 1]) {
          b.box(0.83 * s, 2.57, 0.26, 0.065, 0.07, 0.53, gold)
          b.box(0.83 * s, 2.53, 0.43, 0.045, 0.11, 0.055, gold)
          b.ball(s * 1.07, 2.38, 0.43, 0.075, gold)
        }
        parts.push([new T.PlaneGeometry(2.05, 0.43).translate(0, 2.38, 0.496), enamel(a.name, a.color)])
      }
      // Pieced stone mosaics and cast brass door furniture
      for (let i = 0; i < 7; i++)
        b.box((i - 3) * 0.19, -0.043, 0.47, 0.184, 0.046, 0.63, { l: L.temple, c: i % 2 ? 0xcc8b44 : 0x639692 })
      if (a.type !== 'shop')
        b.at(0, 1.36, 0.085, 0, Math.PI / 2, 0, 1, () => b.cyl(0, 0, 0, 0.13, 0.13, 0.048, { ...gold, n: 12 }))
      for (let i = 0; i < 12 && a.type !== 'shop'; i++) {
        const ang = (i * Math.PI) / 6
        b.beam(
          [0.14 * Math.sin(ang), 1.36 + 0.14 * Math.cos(ang), 0.112],
          [0.22 * Math.sin(ang), 1.36 + 0.22 * Math.cos(ang), 0.112],
          0.031,
          gold
        )
      }
      P.define(key, [[b.geometry(), G.kit], ...parts], null, { range: 48, cast: false })
    }
    const off = a.depth
    P.add(
      key,
      new T.Matrix4()
        .makeRotationY(a.yaw)
        .setPosition(
          a.x - off * Math.sin(a.yaw),
          a.y + (a.type === 'shop' ? 0.035 : 0.32) + a.rise,
          a.z - off * Math.cos(a.yaw)
        )
    )
  }
}
