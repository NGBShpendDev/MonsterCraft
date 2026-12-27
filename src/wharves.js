import * as T from 'three'
import { L, house, garland, rail, lamp, windowAt, doorAt } from './kit.js'
import { wisteria } from './waterfront.js'
import { handcart } from './market-life.js'
import { boroughs } from './boroughs.js'
const { sin, cos, PI } = Math,
  Y = 1.78
const timber = { l: L.beam, c: 0x775136 },
  gold = { l: L.metal, c: 0xe2aa51 },
  oak = { l: L.plank, c: 0xb58559 }

function platform(b) {
  const solids = [],
    lamps = []
  // Long weathered boards over mossy cross braces and driven piles.
  const floor = (z, w, d) => {
    solids.push({ x: 0, z, w: w / 2, d: d / 2, top: 0, bottom: -0.35, deck: true })
    b.box(0, -0.33, z, w, 0.24, d, { ...timber, flat: 1 })
    const rows = b.lite ? 1 : Math.round(d / 0.36),
      cols = b.lite ? 1 : w / 8
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const x = ((i + 0.5) * w) / cols - w / 2,
          v = z + ((j + 0.5) * d) / rows - d / 2
        b.box(x, -0.11, v, w / cols - 0.018, 0.11, d / rows - 0.012, {
          ...oak,
          c: b.pick([0xb28a68, 0xc0936c, 0xae8967, 0xaa825f]),
          flat: 1,
          b: 0
        })
        if (!b.lite && j % 2 === 0)
          for (const k of [-1, 1]) b.cyl(x + k * 3.81, 0, v, 0.023, 0.023, 0.006, { ...gold, n: 5 })
      }
  }
  floor(0, 32, 24)
  floor(-14, 8, 4)
  for (const s of [-1, 1]) {
    rail(b, [16 * s, -12], [16 * s, 12], 0)
    rail(b, [4 * s, -12], [16 * s, -12], 0)
    rail(b, [4 * s, -16], [4 * s, -12], 0)
    solids.push({ x: 16 * s, z: 0, w: 0.09, d: 12, top: 1 }, { x: 10 * s, z: -12, w: 6, d: 0.08, top: 1 })
    for (let j = -12; j <= 12; j += 4) {
      b.cyl(16 * s, -4.5, j, 0.26, 0.22, 5.72, { l: L.bark, c: 0x885836 })
      b.cyl(16 * s, 1.13, j, 0.24, 0.24, 0.12, gold)
      b.beam([16 * s, -1.8, j], [16 * s, -0.25, j + 3], 0.21, timber)
    }
    for (const z of [-11, 2, 11]) {
      b.cyl(s * 4.25, 0, z, 0.12, 0.09, 5.65, timber)
      lamp(b, s * 4.25, 4.25, z, lamps, 0.95)
    }
  }
  rail(b, [-16, 12], [16, 12], 0)
  solids.push({ x: 0, z: 12, w: 16, d: 0.09, top: 1 })
  for (const z of [-11, 2, 11]) garland(b, [-4.25, 5.58, z], [4.25, 5.58, z], lamps, { sag: 1.35 })
  for (const z of [-10, 10]) for (let j = -16; j <= 16; j += 4) b.cyl(j, -4, z, 0.2, 0.2, 4, timber)
  return { solids, lamps }
}

// A sail mill or a clock exchange overlooks each public square.
function tower(b, mill) {
  const lamps = []
  b.cyl(0, -0.35, 0, 3.62, 2.42, 12, { l: L.stone, n: 12, c: 0xe3d4ad })
  for (let j = 0; j < 3; j++) {
    const r = 3.58 - j * 0.38
    b.cyl(0, j * 3.8, 0, r + 0.09, r + 0.09, 0.28, timber)
    for (let i = 0; i < 10; i++) {
      const a = (i * PI) / 5,
        x = sin(a) * (r - 0.21),
        z = cos(a) * (r - 0.21)
      if (!j && !i) doorAt(b, 0, 0.14, 3.55, 0, { c: mill ? 0x3d7060 : 0x8b3928 })
      else if (j < 2 || (i > 1 && i < 9))
        b.at(x, 1 + 3.8 * j, z, a, -0.1, 0, 1, () => windowAt(b, 0, 0, 0, 0, 0.86, 1.55))
    }
  }
  b.cyl(0, 11.17, 0, 2.4, 3.35, 0.39, { ...timber, n: 12 })
  b.cyl(0, 11.55, 0, 3.35, 0.18, 4.4, { l: L.plank, c: mill ? 0x366c67 : 0x9a4534, n: 12 })
  for (let i = 0; i < 5; i++) b.cyl(0, 11.6 + i * 0.8, 0, 3.44 - 0.58 * i, 3.4 - 0.58 * i, 0.1, gold)
  b.cyl(0, 15.8, 0, 0.14, 0.03, 1.55, gold)
  b.ball(0, 16.18, 0, 0.39, gold)
  lamp(b, 1.22, 2.48, 3.4, lamps)
  if (!mill)
    b.at(0, 9.3, 2.96, 0, PI / 2, 0, 1, () => {
      b.cyl(0, -0.31, 0, 2.36, 2.36, 0.46, { ...gold, n: 36 })
      b.cyl(0, 0.15, 0, 2.18, 2.18, 0.065, { l: L.earth, c: 0xffda84, glow: 1.1, n: 36 })
      for (let j = 0; j < 12; j++) {
        const a = (j * PI) / 6
        b.beam(
          [1.62 * cos(a), 0.24, 1.62 * sin(a)],
          [2 * cos(a), 0.24, 2 * sin(a)],
          j % 3 ? 0.082 : 0.16,
          timber
        )
      }
    })
  return { lamps, solids: [{ x: 0, z: 0, r: 3.55, h: 12 }] }
}
function rotor(b) {
  for (let i = 0; i < 4; i++)
    b.at(0, 0, 0, 0, 0, (i * PI) / 2, 1, () => {
      b.box(0, 0, 0, 0.2, 6.7, 0.22, timber)
      for (const k of [1.7, 3.4, 5.1]) {
        b.cloth([0, k, 0.02], [1.35, k, 0.32], [1.35, k + 1.62, 0.32], [0, k + 1.62, 0.02], 0.07, {
          c: k === 5.1 ? 0xc85d34 : 0xffe4ad,
          n: 3,
          m: 4
        })
        b.beam([0, k, 0], [1.4, k, 0.32], 0.08, timber)
      }
    })
  b.ball(0, 0, 0.22, 0.45, gold)
}
function hand(b, len) {
  b.box(0, -0.35, 0, 0.16, len, 0.09, { ...timber, c: 0x241f21 })
  b.ball(0, 0, 0.08, 0.22, gold)
}
function entry(b) {
  const lamps = []
  for (const s of [-1, 1]) {
    b.box(s * 3.67, -0.2, 0, 0.25, 5.35, 0.25, timber)
    b.beam([3.67 * s, 3, 0], [2.45 * s, 4.4, 0], 0.16, timber)
    lamp(b, 3.05 * s, 3.63, 0, lamps, 0.52)
  }
  b.box(0, 4.25, 0, 8.44, 0.21, 0.4, timber)
  b.box(0, 5.48, 0, 8.3, 0.18, 0.43, gold)
  b.box(0, 4.42, 0, 7.5, 1.09, 0.19, timber)
  for (const s of [-1, 1]) wisteria(b, 3.28 * s, 4.45, 0.24, 1.68)
  return { lamps, solids: [-1, 1].map((s) => ({ x: 3.67 * s, z: 0, r: 0.18, h: 5 })) }
}
export function raiseWharves({ G, put, type, spots, stations }) {
  type('handcart', handcart, { lod: 42, range: 135 })
  type('wharf', platform, { lod: 84, range: 315 })
  type('entry', entry, { range: 230 })
  type('exchange', (b) => tower(b, false), { range: 380 })
  type('mill', (b) => tower(b, true), { range: 380 })
  type('rotor', rotor, { lite: false, range: 330 })
  type('hours', (b) => hand(b, 1.53), { lite: false, range: 260 })
  type('minutes', (b) => hand(b, 2.11), { lite: false, range: 260 })
  const moving = []
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 128 * 8
  const g = canvas.getContext('2d'),
    map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  const signMaterial = new T.MeshStandardMaterial({
    map,
    roughness: 0.65,
    emissive: 0xffffff,
    emissiveMap: map,
    emissiveIntensity: 0.32
  })
  const signs = []
  for (const { id, name, goods, color, yaw, i, at, side, x, z } of boroughs) {
    const place = (key, u, v, turn = 0, y = Y) => put(key, ...at(u, v), yaw + turn, y)
    place('wharf', 26, 132)
    place('entry', 26, 119, PI)
    g.save()
    g.translate(0, 128 * i)
    g.fillStyle = '#102527'
    g.fillRect(0, 0, 1024, 128)
    g.strokeStyle = '#' + color.toString(16).padStart(6, '0')
    g.lineWidth = 8
    g.strokeRect(9, 8, 1006, 112)
    g.fillStyle = '#ffe4a5'
    g.textAlign = 'center'
    g.font = 'bold 78px Georgia'
    g.fillText('✦   ' + name.toUpperCase() + '   ✦', 512, 89, 956)
    g.restore()
    for (const s of [-1, 1]) {
      const geo = new T.PlaneGeometry(7.2, 1)
      const uv = geo.attributes.uv
      for (let j = 0; j < 4; j++) uv.setY(j, (7 - i + uv.getY(j)) / 8)
      geo.rotateY(yaw + (s < 0 ? PI : 0))
      const [px, pz] = at(26, 119 + s * 0.112)
      geo.translate(px, Y + 4.94, pz)
      signs.push(geo)
    }
    const mill = i % 2 === 0
    place(mill ? 'mill' : 'exchange', 26, 140, PI)
    for (const key of mill ? ['rotor'] : ['hours', 'minutes']) {
      const h = place(key, 26, 140 - (mill ? 3.93 : key === 'hours' ? 3.26 : 3.4), PI, Y + 9.3)
      moving.push({ h, key, yaw: yaw + PI })
    }
    stations.push({ kind: 'market', x, z, r: 3 })
    const key = 'terrace-' + i
    type(
      key,
      (b) => {
        const smoke = []
        return {
          ...house(b, {
            floors: i % 3 === 0 ? 3 : 2,
            w: 8,
            d: 6,
            style: i % 2 ? 'plaster' : 'mixed',
            trim: color,
            roofC: color,
            smoke,
            awning: true,
            clutter: false
          }),
          smoke
        }
      },
      { seed: 973 + i, lod: 64, range: 320 }
    )
    place('handcart', 13, 130, PI * 0.13)
    place('handcart', 39, 135, PI * 1.2)
    for (const u of [16, 36]) {
      place(key, u, 124)
      place('loft-' + i, u, 140, PI)
      place('banner-' + (i % 5), u === 16 ? 11 : 41, 132)
      place('clutter-' + (u === 16 ? 1 : 0), u, 136)
    }
    const resident = (role, u, v, a, extra = {}) => {
      const [x, z] = at(u, v)
      spots.push({ town: 'city', borough: id, role, x, z, y: Y, yaw: yaw + a, ...extra })
    }
    for (const s of [-1, 1]) {
      const kind = s < 0 ? goods : boroughs[(i + 1) % 8].goods
      const u = 26 + s * 4.29,
        dir = (-side * s * PI) / 2
      place('stall-' + kind, u, 125, dir)
      resident('vendor', u + 0.35 * s, 125, dir, { kind, station: s < 0 ? id : null })
      resident('buyer', u - 1.98 * s, 125, dir + PI)
      for (const v of [130, 134]) {
        const j = 26 + s * (v === 130 ? 9.8 : 6)
        for (const k of [-1, 1]) resident('chat', j + k * 0.85, v, (-k * side * PI) / 2)
      }
      for (let k = 0; k < 5; k++) resident('walk', 26 + s * (1.3 + k * 2.56), 132 + 0.5 * s, dir)
    }
  }
  const pos = [],
    tex = [],
    indices = []
  for (const geo of signs) {
    const start = pos.length / 3
    pos.push(...geo.attributes.position.array)
    tex.push(...geo.attributes.uv.array)
    for (const j of geo.index.array) indices.push(start + j)
    geo.dispose()
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(tex, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  G.scene.add(new T.Mesh(geo, signMaterial))
  const v = new T.Vector3(),
    m = new T.Matrix4()
  return (clock, t) => {
    for (const { h, key, yaw } of moving) {
      v.setFromMatrixPosition(h.m)
      const angle = key === 'rotor' ? t * 0.38 : -clock * PI * (key === 'minutes' ? 48 : 4)
      h.m.makeRotationY(yaw).multiply(m.makeRotationZ(angle)).setPosition(v)
    }
  }
}
