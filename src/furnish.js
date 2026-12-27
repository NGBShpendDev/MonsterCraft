import * as T from 'three'
import { Builder, L, doorAt, crate, barrel, pots, sack } from './kit.js'
import { glazing } from './panes.js'
import { enamel } from './shopfronts.js'
const { sin, cos, PI } = Math
export const seats = [
  [2, 0.4, PI / 2],
  [4, 0.4, -PI / 2],
  [3, -0.65, 0]
]
export const bedX = (i) => -3.94 + i * 1.61
const wood = { l: L.beam, c: 0xac7249 },
  dark = { l: L.beam, c: 0x6a3a26 },
  gold = { l: L.metal, c: 0xffbe52 },
  cream = { l: L.cloth, c: 0xffebc0 },
  rock = { l: L.temple, c: 0xc5af99, b: 0.038 }
function goods(b, x, y, z, kind) {
  if (!kind && y < 2.45 && x > -2 && b.r() < 0.62) {
    // Gilt spines, linen bindings and a few gaps in domestic bookcases.
    for (let i = 0; i < 4; i++) {
      const h = b.r(0.265, 0.42),
        u = x - 0.155 + i * 0.098
      b.box(u, y, z, 0.091, h, 0.26, {
        l: L.cloth,
        c: b.pick([0x396061, 0xb04531, 0x284e77, 0xc59248, 0x775134])
      })
      for (const k of [0.05, h - 0.06]) b.box(u, y + k, z + 0.132, 0.083, 0.013, 0.01, gold)
    }
    return
  }
  const c = b.pick([0xe98d36, 0xde4736, 0xc4b441, 0x4f9687, 0x657595])
  if (kind === 'cloth') {
    for (let i = 0; i < 3; i++)
      b.box(x, y + 0.086 * i, z, 0.4, 0.088, 0.32, {
        ...cream,
        c: i % 2 ? 0xf3d79f : c,
        b: 0.03,
        ry: b.r(-0.13, 0.13)
      })
  } else if (kind === 'fruit' || kind === 'egg') {
    b.cyl(x, y, z, 0.135, 0.23, 0.13, { ...wood, n: 13 })
    for (let i = 0; i < 5; i++)
      b.ball(x + 0.117 * sin(i * 1.26), y + 0.17, z + 0.117 * cos(i * 1.26), 0.086, {
        ...cream,
        c: kind === 'egg' ? 0xffd194 : c,
        sy: kind === 'egg' ? 1.36 : 1
      })
  } else {
    const h = b.r(0.23, 0.39)
    b.cyl(x, y, z, 0.103, 0.083, h, { ...cream, c, bulge: 0.57, n: 12 })
    b.cyl(x, y + h, z, 0.103, 0.097, 0.046, gold)
    b.cyl(x, y + h + 0.01, z, 0.08, 0.08, 0.059, dark)
    if (kind === 'herbs')
      for (let i = 0; i < 7; i++)
        b.beam([x, y + h, z], [x + 0.14 * sin(i), y + h + 0.22 + b.r(0, 0.23), z + 0.14 * cos(i)], 0.065, {
          l: L.leaf,
          c: 0x71ad50
        })
  }
}
function bed(b, x, cloth) {
  const z = -3.49
  b.box(x, 0.22, z, 1.43, 0.21, 2.64, dark)
  b.box(x, 0.43, z, 1.34, 0.23, 2.48, { ...cream, b: 0.06 })
  b.box(x, 0.66, z - 0.85, 0.96, 0.16, 0.5, { ...cream, b: 0.075 })
  b.box(x, 0.65, z + 0.49, 1.39, 0.095, 1.56, cloth)
  for (let j = -2; j <= 2; j++)
    b.box(x + 0.26 * j, 0.746, z + 0.5, 0.16, 0.013, 1.5, { ...cloth, c: j % 2 ? 0xf1b565 : 0xf5dcaf })
  b.box(x, 0.735, z - 0.27, 1.42, 0.092, 0.3, { ...cream, b: 0.03 })
  for (const s of [-1, 1]) {
    b.box(x, 0.28, z + s * 1.27, 1.46, s === 1 ? 0.43 : 0.97, 0.1, wood)
    for (const u of [-1, 1]) {
      const h = s === 1 ? 0.8 : 1.35
      b.box(x + u * 0.675, 0, z + s * 1.26, 0.115, h, 0.115, dark)
      b.ball(x + u * 0.675, h, z + s * 1.26, 0.094, gold)
    }
  }
}
function table(b, x, z, w, d, h) {
  b.box(x, h - 0.1, z, w, 0.1, d, wood)
  b.box(x, h - 0.21, z, w - 0.1, 0.12, d - 0.1, dark)
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      const u = x + s * (w / 2 - 0.13),
        v = z + t * (d / 2 - 0.13)
      b.cyl(u, 0, v, 0.07, 0.079, h - 0.1, { ...dark, bulge: 0.25 })
      b.cyl(u, 0.13, v, 0.09, 0.09, 0.043, gold)
    }
}
function rug(b, x, z, w, d, cloth) {
  b.box(x, 0.005, z, w, 0.021, d, cloth)
  for (const k of [-1, 1]) {
    for (const t of [0.08, 0.19]) {
      b.box(x + k * (w / 2 - t), 0.026, z, 0.036, 0.008, d - 0.15, cream)
      b.box(x, 0.026, z + k * (d / 2 - t), w - 0.16, 0.008, 0.04, cream)
    }
    for (let i = -7; i <= 7; i++)
      b.box(x + (w * i) / 16, 0.012, z + k * (d / 2 + 0.05), 0.035, 0.01, 0.135, cream)
  }
  for (let i = -1; i <= 1; i++) {
    b.box(x, 0.027, z + i * d * 0.28, 0.77, 0.01, 0.77, { ...cream, c: 0xe9af63, ry: PI / 4 })
    b.box(x, 0.038, z + i * d * 0.28, 0.6, 0.01, 0.6, { ...cloth, ry: PI / 4 })
    b.box(x, 0.05, z + i * d * 0.28, 0.24, 0.01, 0.24, { ...cream, ry: PI / 4 })
  }
}
export function furnish(G, a, floor) {
  const b = new Builder(713 + a.id * 313 + floor),
    scene = new T.Scene(),
    blocks = [],
    cloth = { l: L.cloth, c: a.color },
    kind = floor ? null : a.kind
  const panes = glazing(a.id),
    covers = [],
    owned = [],
    glow = new T.MeshBasicMaterial({ color: 0xffce75 })
  function mesh(g, m, x, y, z, ry = 0) {
    const o = new T.Mesh(g, m)
    o.position.set(x, y, z)
    o.rotation.y = ry
    scene.add(o)
    owned.push(o)
    return o
  }
  const plaque = (text, x, y, z, ry = 0) =>
    mesh(new T.PlaneGeometry(1.77, 0.37), enamel(text, a.color), x, y, z, ry)
  const walls = b.pick([0xffe1b6, 0xe4c3a5, 0xe7dab6, 0xeec593])
  for (let i = 0; i < 25; i++) {
    b.box(0, -0.17, (i - 12) * 0.4, 10, 0.17, 0.399, {
      l: L.plank,
      c: b.pick([0xc78c65, 0xbc8253, 0xd49a68]),
      b: 0.006
    })
  }
  b.box(0, 4.25, 0, 10.5, 0.2, 10.5, dark)
  for (let i = -2; i <= 2; i++) b.box(i * 2, 3.97, 0, 0.22, 0.32, 10, wood)
  for (let i = 0; i < 4; i++) {
    const angle = (i * PI) / 2
    b.at(0, 0, 0, angle, 0, 0, 1, () => {
      b.box(0, 0, -5.12, 10.4, 4.4, 0.25, { l: L.earth, c: walls })
      b.box(0, 0, -4.93, 10, 1.04, 0.13, wood)
      for (let j = -6; j <= 6; j++) b.box(j * 0.78, 0.08, -4.84, 0.7, 0.82, 0.072, { l: L.plank, c: a.color })
      for (const y of [0, 0.98, 3.76]) b.box(0, y, -4.81, 10, 0.17, 0.22, dark)
      for (const x of [-4.83, -2.43, 0, 2.43, 4.83]) b.box(x, 0, -4.81, 0.18, 4.2, 0.21, dark)
      if (i === 2) {
        doorAt(b, 0, 0.05, -4.77, 0, { c: a.color })
        return
      }
      const x = i === 0 ? 1.2 : i === 1 ? -1.2 : 1.2
      mesh(
        new T.PlaneGeometry(1.8, 2.02),
        panes,
        x * cos(angle) - 4.78 * sin(angle),
        2.25,
        -x * sin(angle) - 4.78 * cos(angle),
        angle
      )
      for (const s of [-1, 0, 1]) {
        b.box(x + s * 0.93, 1.17, -4.7, s ? 0.11 : 0.055, 2.14, 0.13, wood)
        b.box(x, 2.2 + s * 1.02, -4.7, 2, s ? 0.12 : 0.05, 0.14, wood)
        if (s)
          b.cloth(
            [x + s * 1.12, 3.45, -4.53],
            [x + s * 0.28, 3.45, -4.59],
            [x + s * 0.89, 1.11, -4.48],
            [x + s * 1.14, 1.11, -4.42],
            0.12,
            { ...cloth, stripe: a.id % 2 ? 0xf0ca86 : a.color }
          )
      }
      b.box(x, 1.06, -4.59, 2.21, 0.13, 0.48, wood)
      pots(b, x, 1.19, -4.56, 2)
    })
  }
  plaque('Street', 0, 2.68, 4.62, PI)
  rug(b, 0, 0.49, 2.19, 5.87, cloth)
  for (let i = 0; i < a.flats[floor].length; i++) {
    const x = bedX(i)
    bed(b, x, cloth)
    blocks.push([x, -3.5, 1.45, 2.65])
  }
  // Lift the quilt over occupied beds and tuck the sides under the frame.
  for (let i = 0; i < a.flats[floor].length; i++) {
    const q = new Builder(i + 17)
    for (let j = 0; j < 12; j++) {
      const x = j * 0.126 - 0.756,
        v = x + 0.126,
        h = (u) => 0.73 + 0.49 * Math.sqrt(Math.max(0, 1 - (u / 0.756) ** 4))
      const weave = { ...cloth, c: j % 3 ? cloth.c : 0xf6c376 }
      const points = [
        [x, h(x), -0.32],
        [v, h(v), -0.32],
        [v, h(v) - 0.09, 0.83],
        [x, h(x) - 0.09, 0.83]
      ].map((p) => new T.Vector3(...p))
      q.quad(points[0], points[3], points[2], points[1], weave)
      q.quad(points[3], new T.Vector3(x, 0.72, 0.83), new T.Vector3(v, 0.72, 0.83), points[2], weave)
      q.quad(points[1], new T.Vector3(v, 0.72, -0.32), new T.Vector3(x, 0.72, -0.32), points[0], weave)
    }
    const o = mesh(q.geometry(), G.kit, bedX(i), 0, -3.13)
    o.receiveShadow = true
    covers.push(o)
  }
  const width = a.flats[floor].length
  if (width < 3) {
    const x = bedX(width)
    b.box(x, 0.09, -4.2, 1.4, 2.5, 0.84, dark)
    for (const s of [-1, 1]) {
      b.box(x + s * 0.34, 0.18, -3.77, 0.62, 2.28, 0.09, wood)
      b.ball(x + s * 0.12, 1.26, -3.68, 0.06, gold)
    }
    blocks.push([x, -4.2, 1.4, 1])
    if (width < 2) {
      barrel(b, -0.62, 0, -4.26, 1.22)
      sack(b, -1.1, 0, -3.6)
      blocks.push([-0.8, -4, 0.95, 1.25])
    }
  }
  // Counter, inlaid panels and trade-specific stock
  table(b, -2.76, 0.89, 2.92, 0.83, 1)
  blocks.push([-2.76, 0.89, 2.92, 0.83], [-4.47, -0.18, 0.79, 3.38])
  if (kind) {
    b.box(-2.76, 0.02, 1.23, 2.87, 0.88, 0.13, cloth)
    for (let i = -1; i <= 1; i++) {
      b.box(-2.76 + i * 0.91, 0.07, 1.31, 0.83, 0.72, 0.07, wood)
      b.box(-2.76 + i * 0.91, 0.22, 1.37, 0.32, 0.32, 0.04, { ...gold, rz: PI / 4 })
    }
    plaque(a.name, -2.76, 0.5, 1.42)
  } else {
    b.box(-2.7, 1, 0.84, 0.67, 0.04, 0.53, cream)
    for (let i = 0; i < 5; i++) b.box(-2.7, 1.04, 0.7 + i * 0.06, 0.45, 0.005, 0.012, dark)
  }
  for (const x of [-3.85, -3.33, -1.69]) goods(b, x, 1, 0.91, kind)
  b.at(-4.47, 0, -0.14, PI / 2, 0, 0, 1, () => {
    b.box(0, 0, -0.23, 3.38, 2.98, 0.16, dark)
    for (const x of [-1.69, 1.69]) b.box(x, 0, 0, 0.12, 3, 0.59, wood)
    for (let j = 0; j < 5; j++) {
      b.box(0, j * 0.59, 0, 3.44, 0.085, 0.6, wood)
      for (let n = -3; n <= 3; n++) goods(b, n * 0.46, j * 0.59 + 0.09, 0.06, kind)
    }
  })
  for (let j = 0; j < 3; j++)
    crate(b, 3.99 - j * 0.81, 0, 4.13, 0.74, 0.09 * j, kind === 'fruit' ? 'fruit' : 'veg')
  barrel(b, 2.56, 0, 3.35)
  sack(b, 3.22, 0, 3.24)
  blocks.push([3.31, 3.83, 2.35, 1.62])
  if (a.flats.length > 1) {
    for (let j = 0; j < 9; j++) b.box(-3.73, 0, 2.12 + 0.31 * j, 1.8, 0.3 + j * 0.34, 0.32, wood)
    b.beam([-2.83, 0.87, 2.11], [-2.83, 3.68, 4.61], 0.1, dark)
    for (let j = 0; j < 9; j++) b.box(-2.83, 0.26 + j * 0.34, 2.13 + 0.31 * j, 0.067, 0.7, 0.067, dark)
    plaque('Flats', -3.75, 2.93, 4.23, PI)
    blocks.push([-3.73, 3.4, 1.86, 2.67])
  } else {
    barrel(b, -4, 0, 3.35, 1.27)
    crate(b, -3.25, 0, 3.73)
    blocks.push([-3.63, 3.6, 1.71, 1.42])
  }
  // Stone oven, iron grate, stacked logs and kettle
  blocks.push([3.55, -4, 2.48, 1.78])
  b.box(3.55, 0, -4.36, 2.19, 4.31, 1, rock)
  b.box(3.55, 0.19, -3.83, 1.6, 1.35, 0.13, { c: 0x301b1c, l: L.brick })
  b.box(3.55, 0, -3.74, 2.43, 0.22, 1.09, rock)
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++) b.box(3.55 + s * 0.92, 0.22 + i * 0.235, -3.76, 0.43, 0.233, 0.62, rock)
  b.box(3.55, 1.53, -3.7, 2.46, 0.24, 0.87, wood)
  pots(b, 3.44, 1.77, -3.7, 5)
  for (let j = 0; j < 3; j++)
    b.box(3.54, 0.23 + j * 0.063, -3.52, 1.36, 0.12, 0.16, { ...dark, ry: (j - 1) * 0.37 })
  b.beam([3.52, 0.92, -3.55], [3.52, 1.56, -3.55], 0.025, gold)
  b.cyl(3.52, 0.83, -3.55, 0.21, 0.24, 0.31, { ...gold, c: 0x594440, bulge: 0.42 })
  table(b, 3, 0.4, 1.26, 1.38, 0.79)
  blocks.push([3, 0.4, 1.26, 1.38])
  b.box(3, 0.795, 0.4, 0.44, 0.016, 1.4, cloth)
  for (const [x, z, yaw] of seats) {
    table(b, x, z, 0.61, 0.61, 0.49)
    blocks.push([x, z, 0.61, 0.61])
    const u = x + 0.55 * sin(yaw),
      v = z + 0.55 * cos(yaw)
    b.cyl(u, 0.817, v, 0.117, 0.178, 0.104, { ...cream, n: 14, top: { c: 0xd27433 } })
    b.ball(u + 0.046, 0.923, v, 0.04, { c: 0x90b336 })
  }
  b.cyl(3, 0.811, 0.64, 0.13, 0.092, 0.28, { ...cream, bulge: 0.37 })
  for (let i = 0; i < 8; i++) {
    const x = 3 + 0.19 * sin(i),
      z = 0.64 + 0.2 * cos(i),
      y = b.r(1.26, 1.53)
    b.beam([3, 1, 0.64], [x, y, z], 0.015, { c: 0x438631 })
    b.ball(x, y, z, 0.069, { ...cream, c: i % 2 ? 0xff9966 : 0xffdc53 })
  }
  const flame = []
  for (let j = 0; j < 11; j++)
    flame.push(
      mesh(
        new T.OctahedronGeometry(0.14),
        new T.MeshBasicMaterial({ color: j % 2 ? 0xffad24 : 0xff5827 }),
        2.98 + j * 0.111,
        0.52,
        -3.44 + 0.1 * sin(j)
      )
    )
  // An oil lantern suspended from a timber crossbeam
  b.cyl(0, 3, 0, 0.024, 0.024, 1, gold)
  for (const y of [2.67, 3.1]) b.cyl(0, y, 0, 0.28, 0.22, 0.095, gold)
  for (const x of [-0.14, 0.14]) for (const z of [-0.14, 0.14]) b.box(x, 2.73, z, 0.03, 0.39, 0.03, dark)
  mesh(new T.CylinderGeometry(0.19, 0.19, 0.42, 12), glow, 0, 2.94, 0)
  const shell = mesh(b.geometry(), G.kit, 0, 0, 0)
  shell.castShadow = shell.receiveShadow = true
  const fire = new T.PointLight(0xff8a3c, 11, 6),
    lamp = new T.PointLight(0xffce88, 24, 10),
    sky = new T.HemisphereLight(0xffeddf, 0xc6a5a0, 1.7)
  fire.position.set(3.49, 0.73, -3.09)
  lamp.position.set(0.03, 2.56, 0)
  const key = new T.SpotLight(0xffe5bd, 95, 14, 1.19, 0.63)
  key.position.set(1.2, 2.9, -4.37)
  key.target.position.set(-1, 0, 0.8)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.normalBias = 0.024
  const fill = new T.PointLight(0xffd59a, 14, 6)
  fill.position.set(-2.63, 2.43, 1.51)
  scene.add(fire, lamp, sky, key, key.target, fill)
  const dust = new Float32Array(480),
    particles = new T.BufferGeometry()
  particles.setAttribute('position', new T.BufferAttribute(dust, 3))
  const motes = new T.Points(
    particles,
    new T.PointsMaterial({ color: 0xffeac4, size: 0.017, transparent: true, opacity: 0.64, depthWrite: false })
  )
  motes.frustumCulled = false
  scene.add(motes)
  return {
    scene,
    blocks,
    covers,
    update(t, night) {
      const sun = 1 - night
      panes.uniforms.night.value = night
      sky.intensity = 1.06 + sun * 1.24
      key.intensity = 12 + sun * 106
      key.color.set(night > 0.5 ? 0x709dff : 0xffe5bc)
      lamp.intensity = 14 + sun * 9
      fill.intensity = 7 + sun * 10
      flame.forEach((f, i) => {
        f.scale.y = 1.44 + 0.68 * sin(t * 9 + i * 32) + 0.34 * sin(i + t * 12)
        f.rotation.z = 0.23 * sin(i + t * 6)
      })
      fire.intensity = 11 + sin(11 * t) + 0.51 * sin(24 * t)
      for (let i = 0; i < 160; i++) {
        const ember = i < 24,
          u = (t * (ember ? 0.62 : 0.083) + i * 0.35771) % 1
        dust[i * 3] = ember ? 3.55 + 0.49 * cos(i) + 0.114 * sin(t * 4 + i) : 1.1 + 1.6 * sin(i * 16 + t * 0.14)
        dust[i * 3 + 1] = ember ? 0.42 + 0.97 * u : u * 3.5
        dust[i * 3 + 2] = ember ? -3.35 + 0.11 * sin(t * 2 + i) : -2.33 + 1.9 * cos(i * 12 + t * 0.19)
      }
      particles.attributes.position.needsUpdate = true
    },
    dispose() {
      key.shadow.dispose()
      particles.dispose()
      motes.material.dispose()
      for (const m of owned) {
        m.geometry.dispose()
        if (m.material !== G.kit) {
          m.material.map?.dispose()
          m.material.dispose()
        }
      }
    }
  }
}
