import * as T from 'three'
import { L, barrel, crate, lamp } from './kit.js'
import { sky } from './gfx.js'
const { sin, cos, PI } = Math
const wood = { l: L.beam, c: 0x72442b },
  brass = { l: L.metal, c: 0xdc9848 }
export const wakes = { value: Array.from({ length: 4 }, () => new T.Vector4(0, 0, 0, 0)) }

function dhow(b, color) {
  // Clinker planking and sheer raised toward the bow and stern.
  const edge = (i, s, y) => [
    s * (1.14 - 0.98 * (i / 5) ** 2) * (0.74 + 0.26 * y),
    y - 0.56 + 0.57 * (i / 5) ** 2,
    i * 0.8
  ]
  for (let i = -5; i < 5; i++) {
    b.box(
      0,
      0.08 + 0.54 * ((i + 0.5) / 5) ** 2,
      i * 0.8 + 0.4,
      1.95 - 1.72 * ((i + 0.5) / 5) ** 2,
      0.12,
      0.82,
      { l: L.plank, c: 0xb3885c }
    )
    for (const s of [-1, 1]) {
      for (let j = 0; j < 5; j++)
        b.beam(edge(i, s, 0.22 * j), edge(i + 1, s, 0.22 * j), 0.26, {
          l: L.plank,
          c: j === 4 ? color : 0xa16a43
        })
      b.beam(edge(i, s, 1.07), edge(i + 1, s, 1.07), 0.12, brass)
    }
  }
  b.cyl(0, 0.18, 0, 0.13, 0.075, 6.14, wood)
  b.beam([0, 6.1, -2.7], [0, 5.3, 2.8], 0.095, wood)
  b.beam([0, 1.4, -2.7], [0, 1.4, 1.9], 0.08, wood)
  for (const s of [-1, 1]) b.beam([0, 5.45, 0], [s, 0.47, -1.2], 0.025, wood)
  for (let i = 0; i < 5; i++) {
    const low = i / 5,
      high = (i + 1) / 5
    const p = (u, f) => [
      0.84 * sin(u * PI) * (0.42 + 0.56 * sin(PI * f)),
      1.44 + u * (4.63 - 0.79 * f),
      -2.68 + (4.48 + u) * f
    ]
    for (let j = 0; j < 5; j++) {
      const l = j / 5,
        r = (j + 1) / 5
      b.cloth(p(high, l), p(high, r), p(low, r), p(low, l), 0.012, {
        n: 2,
        m: 2,
        c: i === 1 || i === 4 ? color : 0xffebbd,
        wave: 0.003
      })
    }
  }
  b.cloth([0, 6.31, 0], [0, 6.22, -1.55], [0, 6.15, -1.54], [0, 5.78, 0], 0.08, { c: color, flutter: 1 })
  barrel(b, 0, 0.24, 1.48)
  crate(b, 0, 0.31, -2, 0.79, 0.13, 'fruit')
  lamp(b, 0, 1.7, 3.2)
  b.cyl(0, 0.43, 3.2, 0.045, 0.04, 1.09, wood)
}

// Hinged primaries flap faster than the folded outer wing when gliding.
function flock(G) {
  const verts = [],
    tints = [],
    idx = []
  function pair(x, y, z, w, c) {
    for (const k of [-1, 1]) {
      verts.push(x, y, z + w * k)
      tints.push(c, c, c * 0.95)
    }
    const a = verts.length / 3 - 2
    if (a) idx.push(a - 2, a - 1, a, a, a - 1, a + 1)
  }
  for (const i of [-1, 1]) {
    pair(i * 0.9, 0.04, -0.26, 0.004, 0.13)
    pair(i * 0.68, 0.09, -0.11, 0.105, 0.32)
    pair(i * 0.4, 0.22, 0, 0.14, 0.85)
    pair(i * 0.09, 0.02, 0.01, 0.09, 0.96)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  g.setAttribute('tint', new T.Float32BufferAttribute(tints, 3))
  g.setIndex(idx)
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { time: sky.time, mood: sky.skyMood },
    vertexShader: `uniform float time;attribute vec3 tint;varying vec3 shade;
      void main(){
        float p=float(gl_InstanceID)*2.85;
        float swing=sin(time*6.6+p)*smoothstep(-.32,.65,sin(time*.89+p));
        vec3 q=position;
        q.y+=abs(q.x)*swing*.68+q.x*.19;
        q.x*=1.-.22*abs(swing);
        shade=tint*(.55+.3*swing);
        gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(q,1.);
      }`,
    fragmentShader: `uniform vec4 mood;varying vec3 shade;void main(){gl_FragColor=vec4(shade*(1.-.94*mood.x),1.);}`
  })
  const birds = new T.InstancedMesh(g, mat, 36)
  birds.frustumCulled = false
  birds.name = 'Lagoon gulls'
  G.scene.add(birds)
  const m = new T.Matrix4()
  return (t) => {
    birds.visible = G.gfx.state.night < 0.88
    if (!birds.visible) return
    for (let i = 0; i < 36; i++) {
      const a = (Math.floor(i / 6) * PI) / 3 + t * 0.062 + (i % 6) * 0.045,
        r = 81 + (Math.floor(i / 6) % 3) * 26 + sin(i * 83) * 5 + sin(a * 6 + i) * 2
      m.makeRotationY(-a).setPosition(r * cos(a), 17 + sin(i) * 2 + sin(t * 0.56 + i) * 1.4, r * sin(a))
      birds.setMatrixAt(i, m)
    }
    birds.instanceMatrix.needsUpdate = true
  }
}

// The outer waterway is deep along these arcs, with room to turn at both ends.
export function harbor(G, type, put) {
  type('rust-sail', (b) => dhow(b, 0xaf4034), { lite: false, range: 300 })
  type('jade-sail', (b) => dhow(b, 0x247b73), { lite: false, range: 300 })
  const fleet = wakes.value.map((_, i) => put(i % 2 ? 'rust-sail' : 'jade-sail', 0, 0, 0, 0))
  const birds = flock(G),
    tilt = new T.Matrix4()
  return (t) => {
    birds(t)
    fleet.forEach((h, i) => {
      const q = t * 0.044 + i * 1.61,
        a = PI / 4 + (i * PI) / 2 + 0.431 * sin(q),
        r = 137 + 3 * cos(q)
      const x = r * cos(a),
        z = r * sin(a),
        v = r * 0.431 * cos(q),
        u = -3 * sin(q)
      const yaw = Math.atan2(u * cos(a) - v * sin(a), u * sin(a) + v * cos(a))
      h.m
        .makeRotationY(yaw)
        .multiply(tilt.makeRotationZ(0.06 * sin(q * 29)))
        .setPosition(x, 0.06 * sin(t * 1.72 + i), z)
      h.c.copy(h.t.c).applyMatrix4(h.m)
      wakes.value[i].set(x, z, sin(yaw), cos(yaw))
    })
  }
}
