// Near-shore planting leaves the navigation channel and all bridge ramps clear.
import * as T from 'three'
import { Builder, L } from './kit.js'
const { cos, sin, PI } = Math
function bed(b) {
  for (let i = 0; i < 10; i++) {
    const x = b.r(-1.7, 1.7),
      z = b.r(-0.56, 0.56),
      s = b.r(0.16, 0.37),
      y = 0.042 + 0.012 * i
    b.cyl(x, y, z, s, s, 0.014, { l: L.leaf, c: b.pick([0x4d8649, 0x76a542, 0x398158]), n: 13, v: 0.18 })
    if (i % 3) continue
    const count = 9
    for (let k = 0; k < count; k++) {
      const angle = (k * 2 * PI) / count
      b.at(x, y + 0.055, z, angle, 0, 0, 1, () => {
        b.beam([0, 0, 0], [0, 0.076, 0.135], 0.069, { l: L.cloth, c: k % 2 ? 0xff9cae : 0xffe9ca, b: 0.021 })
      })
    }
    b.ball(x, y + 0.158, z, 0.071, { l: L.cloth, c: 0xffb224 })
  }
  for (let i = 0; i < 18; i++) {
    const x = b.r(-1.95, 1.95),
      z = b.r(-0.58, -0.31),
      h = b.r(0.41, 1.18)
    b.beam([x, -0.18, z], [x + 0.06, h, z], 0.022, { l: L.leaf, c: 0x91a249 })
    if (i % 3 === 0) b.cyl(x + 0.06, h - 0.13, z, 0.043, 0.035, 0.24, { l: L.bark, c: 0xd58547 })
    for (const s of [-1, 1])
      b.beam([x, 0, z], [x + s * 0.17, h * 0.68, z + b.r(0.05, 0.33)], 0.046, { l: L.leaf, c: 0x71a745 })
  }
}
function flowerpot(b) {
  b.cyl(0, 0, 0, 0.2, 0.335, 0.33, { l: L.brick, c: 0xd38454, bulge: 0.16, n: 12 })
  b.cyl(0, 0.29, 0, 0.36, 0.36, 0.065, { l: L.metal, c: 0xffc866, n: 12 })
  for (let i = 0; i < 18; i++) {
    const x = 0.31 * sin(i * 2.4),
      z = 0.31 * cos(i * 2.4),
      h = b.r(0.33, 0.63)
    b.beam([0, 0.31, 0], [x, h, z], 0.077, { l: L.leaf, c: b.pick([0x386935, 0x699438]) })
    b.ball(x, h, z, 0.094, { l: L.leaf, c: b.pick([0xff5976, 0xffad31, 0xffecaf]), sy: 0.84 })
    if (i % 3 === 0) b.beam([0, 1.22, 0], [x, 0.31, z], 0.017, { l: L.metal, c: 0xd4a568 })
  }
  b.box(0, 1.2, -0.24, 0.064, 0.059, 0.63, { l: L.beam, c: 0x70462e })
}
function carp(b) {
  const patina = { l: L.metal, c: 0x66a799 },
    brass = { l: L.metal, c: 0xffca65 }
  b.cyl(0, -0.65, 0, 0.053, 0.032, 1.82, brass)
  b.ball(0, 1.17, 0, 0.118, brass)
  b.box(0, 0.25, 0, 2.16, 0.047, 0.046, brass)
  for (let i = -3; i <= 3; i++)
    b.box(
      i * 0.155,
      0.65 - Math.sqrt(16 - i * i) * 0.089,
      0,
      0.161,
      Math.sqrt(16 - i * i) * 0.178,
      0.085,
      i % 2 ? patina : brass
    )
  for (const s of [-1, 1]) {
    b.beam([0.51, 0.65, 0], [0.89, 0.65 + s * 0.28, 0], 0.17, patina)
    b.beam([-1.05, 0.28, 0], [-0.79, 0.28 + s * 0.14, 0], 0.077, brass)
    b.ball(-0.35, 0.77, s * 0.055, 0.056, { l: L.stone, c: 0x251d18 })
  }
}
export function gardens(G, list) {
  const P = G.town.pieces,
    vanes = [],
    bugs = []
  for (const [name, make, range] of [
    ['lotus', bed, 94],
    ['cascade', flowerpot, 49],
    ['carp', carp, 161],
    [
      'skimmer',
      (b) => {
        b.box(0, 0, 0, 0.041, 0.045, 0.29, { l: L.metal, c: 0x31ede5 })
        b.ball(0, 0.02, 0.151, 0.044, { l: L.metal, c: 0x147787 })
        for (const s of [-1, 1])
          for (const k of [-1, 1])
            b.beam([0, 0.02, 0.05], [s * 0.195, 0.082, 0.05 + k * 0.067], 0.032, {
              c: 0x92fff1,
              l: L.cloth,
              glow: 0.7
            })
      },
      34
    ]
  ]) {
    const b = new Builder(619)
    make(b)
    P.define(name, [[b.geometry(), G.kit]], null, { range, cast: false })
  }
  for (const a of list) {
    if (a.type === 'shop') continue
    const y = a.yaw,
      off = 0.54 - a.depth
    P.add(
      'cascade',
      new T.Matrix4()
        .makeRotationY(y)
        .setPosition(a.x - 1.4 * cos(y) + off * sin(y), a.y + 1.27 + a.rise, a.z + 1.4 * sin(y) + off * cos(y))
    )
    if (a.id % 3 !== 1) continue
    const [x, h, z] = a.roof
    vanes.push(P.add('carp', new T.Matrix4().setPosition(x, h + 0.24, z)))
  }
  for (let i = 0; i < 48; i++) {
    const u = ((Math.floor(i / 6) + (i % 6 < 3 ? 1 : -1) * (0.105 + 0.131 * (i % 3))) * PI) / 4
    const r = i % 2 ? 65.69 : 73.39,
      x = r * cos(u),
      z = r * sin(u)
    P.add('lotus', new T.Matrix4().makeRotationY(PI / 2 - u + (i % 2 ? 0 : PI)).setPosition(x, 0, z))
    bugs.push({ p: P.add('skimmer', new T.Matrix4().setPosition(x, 1, z)), x, z })
  }
  return () => {
    const t = G.t
    for (const [i, p] of vanes.entries())
      p.m
        .makeRotationY(0.43 + 0.5 * sin(t * 0.17) + sin(t * 0.89 + i) * (0.082 + 0.31 * (G.rain || 0)))
        .setPosition(p.c.x, p.c.y - p.t.c.y, p.c.z)
    for (const [i, { p, x, z }] of bugs.entries()) {
      const u = t * 1.91 + i * 3.71
      p.m
        .makeRotationY(u + 1.57)
        .setPosition(x + cos(u) * 0.93, 0.83 + 0.33 * sin(1.21 * u) + 0.12 * sin(t * 11), z + sin(u) * 0.93)
      p.hidden = G.night > 0.6 || G.rain > 0.54
    }
  }
}
