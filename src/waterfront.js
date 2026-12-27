import * as T from 'three'
import { L, house, garland, barrel, crate, rail, lamp, roof } from './kit.js'
import { wards } from './wards.js'

const { sin, cos, PI, atan2 } = Math
const timber = { l: L.beam, c: 0x72452e },
  brass = { l: L.metal, c: 0xffc260 },
  ivory = 0xffe9b6
const polar = (r, a) => [r * cos(a), r * sin(a)],
  out = (a) => atan2(cos(a), sin(a))

// Each landing is a walkable extension of the quay with open water at its end.
function pier(b) {
  const lamps = [],
    solids = [{ x: 0, z: 2, w: 3, d: 3.2, top: 0.12, bottom: -0.22, deck: true }]
  for (let i = 0; i < 16; i++)
    b.box(0, -0.08, -1 + i * 0.4, 6, 0.2, 0.39, {
      l: L.plank,
      c: b.pick([0xc59e72, 0xb98d61, 0xb99c79]),
      g: 'x'
    })
  for (const s of [-1, 1]) {
    for (const z of [0, 2.4, 4.8]) {
      b.cyl(s * 2.82, -4, z, 0.22, 0.18, 5.1, { l: L.bark, c: 0x977047 })
      b.cyl(s * 2.82, 0.92, z, 0.2, 0.2, 0.12, brass)
      if (z > 4) lamp(b, s * 2.82, 1.36, z, lamps)
    }
    rail(b, [s * 2.8, 0], [s * 2.8, 4.8], 0.12)
    solids.push({ x: s * 2.8, z: 2.4, w: 0.12, d: 2.5, top: 1.2 })
  }
  crate(b, -2, 0.12, 3.7, 0.8, 0.14, 'fruit')
  barrel(b, -2.1, 0.12, 2.7)
  solids.push({ x: -2, z: 3.2, w: 0.48, d: 1, top: 1 })
  return { lamps, solids }
}

// Bell pavilions and guild plaques can be spotted from both banks.
function pavilion(b, c) {
  const lamps = [],
    solids = []
  for (const s of [-1, 1]) {
    b.box(s * 2, 0, 0, 0.22, 4, 0.22, timber)
    for (const y of [0.18, 0.88, 3.5]) b.box(s * 2, y, 0, 0.31, 0.14, 0.31, brass)
    b.beam([s * 2, 2.64, 0], [s * 0.85, 3.8, 0], 0.16, timber)
    lamp(b, s * 1.62, 2.28, 0, lamps, 0.54)
    solids.push({ x: s * 2, z: 0, w: 0.12, d: 0.12, top: 4 })
  }
  b.box(0, 3.7, 0, 5.2, 0.24, 0.32, timber)
  roof(b, 5.5, 2.3, 3.9, 1.36, { kind: 'shingle', c })
  b.box(0, 2.75, 0, 3.5, 0.97, 0.18, timber)
  for (const y of [2.77, 3.64]) b.box(0, y, 0, 3.55, 0.06, 0.21, brass)
  b.cyl(0, 5.25, 0, 0.1, 0.075, 1.98, brass)
  b.ball(0, 7.27, 0, 0.16, { ...brass, glow: 0.8 })
  b.cloth([0, 7.1, 0], [1.9, 6.9, 0], [1.3, 6.35, 0], [0, 6.13, 0], 0.07, { c, wave: 0.08 })
  solids.push({ x: 0, z: 0, w: 2.75, d: 1.15, top: 5.3, bottom: 2.75 })
  return { lamps, solids }
}

function guildSigns(scene) {
  const sheet = document.createElement('canvas'),
    ctx = sheet.getContext('2d')
  sheet.width = 1024
  sheet.height = 2048
  const map = new T.CanvasTexture(sheet)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  const positions = [],
    uv = [],
    indices = []
  wards.forEach(({ name, color, angle: a }, i) => {
    const y = 256 * i
    ctx.fillStyle = '#162a28'
    ctx.fillRect(0, y, 1024, 256)
    ctx.strokeStyle = '#' + color.toString(16).padStart(6, '0')
    ctx.lineWidth = 14
    ctx.strokeRect(14, y + 14, 996, 228)
    ctx.fillStyle = '#ffe4a0'
    ctx.textAlign = 'center'
    ctx.font = 'bold 100px Georgia'
    ctx.fillText(name.toUpperCase(), 512, y + 161, 916)
    for (const s of [-1, 1]) {
      const k = positions.length / 3
      for (const [u, v] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1]
      ]) {
        const r = 64.5 + 0.106 * s,
          t = (0.5 - u) * 3.4 * s
        positions.push(r * cos(a) - t * sin(a), 4.55 + 0.76 * v, r * sin(a) + t * cos(a))
        uv.push(u, 1 - (i + 0.99 - v * 0.98) / 8)
      }
      indices.push(k, k + 1, k + 2, k, k + 2, k + 3)
    }
  })
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  const signs = new T.Mesh(g, new T.MeshBasicMaterial({ map }))
  signs.name = 'Guild signs'
  scene.add(signs)
}

// Bent sprays with a darker underside. Carry the wind weight in the last
// material channel so leaves and timber can share an instanced draw.
function leaf(b, x, y, z, a, len, rise, c, wide = 0.32) {
  const dx = cos(a) * len,
    dz = sin(a) * len
  function point(u, v, h, w, ao) {
    return b.vert(
      x + dx * u - dz * v,
      y + rise * u + len * h,
      z + dz * u + dx * v,
      cos(a) * 0.55 - sin(a) * v,
      1,
      sin(a) * 0.55 + cos(a) * v,
      u,
      v,
      { l: L.leaf, c, ao, v: w }
    )
  }
  const k = point(0, 0, 0, 0, 0.42)
  point(0.42, wide, 0.16, 0.5, 0.85)
  point(1, 0, 0, 1, 1)
  point(0.54, -wide, 0.12, 0.5, 0.95)
  b.x.push(k, k + 1, k + 2, k, k + 2, k + 3, k + 2, k + 1, k, k + 3, k + 2, k)
}

// Cascading racemes at the new gates and on second-storey balconies.
export function wisteria(b,x,y,z,width){
  if(b.lite)return
  for(let i=0;i<width*4;i++){
    const u=x-width/2+i*.25,v=z+b.r(-.12,.12),n=4+Math.floor(b.r(0,11))
    b.beam([u,y,v],[u+.045,y-n*.068,v+.055],.019,{...timber,flat:true})
    for(let j=0;j<n;j++){
      const a=i+j*2.4,len=.25-j/n*.17
      leaf(b,u,y-j*.068,v,a,len,-len*.47,b.pick([0x557329,0x638d47,0x96b351]),.44)
      if(j>n*.4)for(let k=0;k<3;k++)leaf(b,u,y-j*.068,v+.08,a+k*2.09,len*.83,-.13,b.pick([0xa776cc,0xd698d4,0xe5c2ec]),.59)
    }
  }
}
function shadeTree(b, pink) {
  const colors = pink
    ? [0xc74d79, 0xff98ab, 0xffe3cf, 0xed8892, 0xffc6bc]
    : [0x386543, 0x679447, 0x9dba49, 0x507539, 0xc3c958]
  const wood = { l: L.bark, c: 0x957052, flat: 1 }
  b.cyl(0, -0.12, 0, 1.46, 1.39, 0.68, { l: L.stone, c: 0xb9ac95, n: 12 })
  b.cyl(0, 0.56, 0, 1.47, 1.47, 0.14, { l: L.temple, c: 0xe8cc9e, n: 12, top: { c: 0x39261c } })
  b.cyl(0, 0.65, 0, 0.38, 0.12, 4.7, { ...wood, wob: 0.2 })
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4,
      d = 1.96 - i * 0.15,
      x = d * cos(a),
      z = d * sin(a),
      y = 3.75 + i * 0.29
    const crotch = [x * 0.55, 2.94 + i * 0.24, z * 0.45]
    b.beam([0, 2.3 + i * 0.27, 0], crotch, 0.21, wood)
    b.beam(crotch, [x, y, z], 0.125, wood)
    for (let j = 0; j < 10; j++) {
      const t = j * 2.4 + a,
        r = b.r(0.32, 1.48),
        px = x + cos(t) * r,
        pz = z + sin(t) * r,
        py = y + b.r(-0.34, 0.82)
      b.beam([x, y, z], [px, py, pz], 0.052, wood)
      const count = b.lite ? 14 : 58
      for (let n = 0; n < count; n++) {
        const angle = n * 2.4 + t,
          h = b.r(-1, 1),
          radius = Math.sqrt(1 - h * h) * b.r(0.15, 0.64)
        const len = b.lite ? b.r(0.46, 0.72) : b.r(0.16, 0.41)
        leaf(
          b,
          px + radius * cos(angle),
          py + h * 0.44,
          pz + radius * sin(angle),
          angle,
          len,
          len * (h - 0.25),
          b.pick(colors),
          0.42
        )
      }
    }
  }
  for (let i = 0; i < 45; i++) {
    const a = i * 2.4,
      x = cos(a) * 1.06,
      z = sin(a) * 1.06
    for (let j = 0; j < (b.lite ? 3 : 10); j++)
      leaf(b, x, 0.7, z, a + j * 2.4, b.r(0.24, 0.57), b.r(0.03, 0.56), b.pick([0x487433, 0x738834, 0x95b441]))
    const y = b.r(1.02, 1.3)
    for (let j = 0; j < 6; j++) leaf(b, x, y, z, (j * PI) / 3, 0.116, 0.065, i % 2 ? 0xffbd48 : 0xf2828c, 0.46)
  }
  return {
    solids: [
      { x: 0, z: 0, r: 1.4, h: 0.7 },
      { x: 0, z: 0, r: 0.32, h: 4 }
    ]
  }
}

function silk(b, c) {
  const lamps = []
  for (const s of [-1, 1]) {
    for (const x of [-1.62, 1.62]) b.cyl(x, 0, 5 * s, 0.085, 0.065, 6.12, timber)
    b.ball(0, 6.16, 5 * s, 0.17, brass)
    lamp(b, 0, 4.62, 5 * s, lamps, 1.35)
    b.beam([-2.2, 6, 5 * s], [2.2, 6, 5 * s], 0.11, timber)
  }
  for (let i = 0; i < 5; i++) {
    const x = -2.15 + i * 0.86,
      h = 6.04
    b.cloth([x, h, -5], [x + 0.86, h, -5], [x + 0.86, h, 5], [x, h, 5], 1.5, {
      c: i === 1 || i === 3 ? ivory : c,
      n: 6,
      m: 16,
      wave: 0.001
    })
  }
  for (const s of [-1, 1]) {
    garland(b, [s * 2.15, 5.91, -5], [s * 2.15, 5.91, 5], lamps, { sag: 1.22 })
    for (let i = 0; i < 3; i++) {
      const z = (i - 1) * 3
      b.cyl(s * 2.15, 3.96 + 0.44 * (i !== 1), z, 0.18, 0.18, 0.48, {
        l: L.cloth,
        c: 0xff8139,
        glow: 4,
        bulge: 0.45,
        n: 9
      })
      const x = s * 2.15,
        y = 3.96 + 0.44 * (i !== 1)
      b.cyl(x, y + 0.47, z, 0.19, 0.13, 0.075, brass)
      b.cyl(x, y - 0.055, z, 0.13, 0.19, 0.065, brass)
      b.cyl(x, y - 0.13, z, 0.04, 0.035, 0.08, brass)
      for (let k = 0; k < 5; k++) {
        const r = 0.185 + 0.08 * sin((PI * (0.06 + 0.09 * k)) / 0.48)
        b.cyl(x, y + 0.06 + 0.09 * k, z, r, r, 0.012, { ...brass, n: 14 })
        b.cyl(x + (k - 2) * 0.025, y - 0.39 + 0.025 * Math.abs(k - 2), z, 0.021, 0.008, 0.3, {
          l: L.cloth,
          c: 0xac2b17,
          n: 4
        })
      }
      const top = 5.91 - 1.22 * (1 - (z * z) / 25)
      b.cyl(x, y + 0.54, z, 0.011, 0.011, top - y - 0.54, brass)
      lamps.push({ x, y: y + 0.24, z, c: 0xff9545, p: 12 })
    }
  }
  return { lamps }
}

function workshop(b) {
  const lamps = []
  for (const x of [-1, 1]) for (const z of [-0.46, 0.46]) b.box(x, 0, z, 0.17, 0.91, 0.17, timber)
  b.box(0, 0.91, 0, 2.6, 0.14, 1.2, { l: L.plank, c: 0xc49360 })
  b.box(-0.45, 1.05, 0, 0.54, 0.36, 0.34, { l: L.metal, c: 0x525361 })
  b.box(-0.45, 1.41, 0, 1.1, 0.17, 0.42, { l: L.metal, c: 0xb7b6a9 })
  b.cyl(0.68, 1.05, 0, 0.35, 0.32, 0.28, { l: L.stone, c: 0x624432, top: { glow: 5, c: 0xff6c14 } })
  lamp(b, 0.68, 1.35, 0, lamps)
  return { lamps, solids: [{ x: 0, z: 0, w: 1.3, d: 0.6, top: 1.25 }] }
}

export function buildWaterfront({ G, type, put, spots, stations, smokes, lamps }) {
  type('pier', pier, { lod: 70, range: 260 })
  type('workshop', workshop, { range: 150 })
  type('rose-tree', (b) => shadeTree(b, true), { lod: 55, range: 280 })
  type('lime-tree', (b) => shadeTree(b, false), { lod: 55, range: 280 })
  wards.forEach(({ angle: a, goods, color, id }, i) => {
    type('silk-' + i, (b) => silk(b, color), { lite: false, range: 180 })
    type('guild-' + i, (b) => pavilion(b, color), { range: 250, lod: 86 })
    type(
      'loft-' + i,
      (b) => {
        const smoke = []
        const h = house(b, {
          floors: i % 2 ? 4 : 3,
          w: 7.4,
          d: 6,
          style: 'plaster',
          jetty: 0.2,
          roofC: color,
          trim: color,
          sign: true,
          smoke
        })
        wisteria(b,0,4.25,4.53,4.75)
        return { ...h, smoke }
      },
      { seed: 736 + i, lod: 72 }
    )
    const place = (key, r, angle = a, yaw = out(angle), y) => put(key, ...polar(r, angle), yaw, y)
    place('pier', 63, a, out(a), 1.66)
    place('guild-' + i, 64.5, a, out(a), 1.78)
    stations.push({ kind: 'seal', id, x: 66 * cos(a), z: 66 * sin(a), r: 2.2, ward: i })
    place('boat', 69.5, a + 0.235, out(a + 0.235), -0.55)
    place('boat', 69.5, a - 0.235, out(a - 0.235), -0.55)
    for (const side of [-1, 1]) {
      const f = a + (side * PI) / 16
      place('silk-' + i, 26.1, f, out(f), 1.7)
      const ang = a + side * 0.147,
        yaw = out(ang) + PI
      const kind = side === 1 ? goods : wards[(i + 1) % 8].goods
      place('stall-' + kind, 62, ang, yaw)
      const person = (role, r, angle, yaw) =>
        spots.push({ town: 'city', kind, role, x: r * cos(angle), z: r * sin(angle), yaw })
      person('vendor', 62.35, ang, yaw)
      person('buyer', 60.16, ang + 0.014, yaw + PI)
      place(side === 1 ? 'rose-tree' : 'lime-tree', 56.25, a + side * 0.268)
      place(side === 1 ? 'lime-tree' : 'rose-tree', 90.46, a + side * 0.223)
      place('table', 90.55, a + side * 0.113)
      for (const k of [-1, 1])
        person('chat', 90.55, a + side * 0.113 + k * 0.015, out(a + side * 0.113) + (k * PI) / 2)
      place('banner-' + ((i + 2) % 5), 97, a + side * 0.322)
    }
    const heat = i % 2 === 0
    const [x, z] = polar(56.8, a - 0.095)
    put(heat ? 'camp' : 'workshop', x, z, out(a - 0.095))
    stations.push({ kind: heat ? 'cook' : 'bench', x, z, r: 2.3 })
    smokes.push([x, heat ? 2.84 : 3.1, z, heat ? 0.95 : 0.52])
    if (heat) lamps.push({ x, z, y: 2.52, p: 14, c: 0xff8730 })
    place('planter', 56.8, a + 0.095)
    const [px, pz] = polar(56.8, a + 0.095)
    stations.push({ kind: 'planter', built: 'mint-' + i, x: px, z: pz, r: 2.1 })
  })
  guildSigns(G.scene)
}
