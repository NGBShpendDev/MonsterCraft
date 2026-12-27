import * as T from 'three'
import { addresses, routine, settle, stepInside } from './households.js'
import { gardens } from './canal-gardens.js'
import { shopfronts } from './shopfronts.js'
import { furnish, seats, bedX } from './furnish.js'
const { PI, sin, cos, hypot, min, max } = Math
// Keep world coordinates at the entrance for saves, navigation and network
// snapshots. Only this camera and its local movement use room coordinates.
export function interiors(G, people, names) {
  const list = addresses(G.town),
    cam = new T.PerspectiveCamera(72, 1, 0.035, 30)
  shopfronts(G, list)
  const outside = gardens(G, list)
  let room,
    a,
    floor = 0,
    steps = 0
  const hud = document.querySelector('#hud')
  const actors = new Map(),
    p = { x: 0, z: 0, yaw: 0, pitch: 0 }
  const near = (x, z) => hypot(p.x - x, p.z - z)
  function clear() {
    for (const f of actors.values()) f.body?.off()
    actors.clear()
    room?.dispose()
    room = null
  }
  function leave() {
    if (!room) return
    clear()
    delete hud.dataset.room
    delete hud.dataset.doors
    G.input.clear()
  }
  function enter(addr, level = 0) {
    clear()
    a = addr
    floor = level
    room = furnish(G, a, floor)
    Object.assign(p, { x: 0, z: 3.53, yaw: -0.17, pitch: 0.111 })
    G.input.clear()
    G.combat.lock = null
    hud.dataset.room = a.name + (floor ? '  ·  Flat ' + (floor + 1) : '')
    hud.dataset.doors =
      (a.flats.length > 1 ? 'Stairs by the counter    ·    ' : '') + 'Leave through the street door'
    if (!floor && a.kind) G.hud.toast('Trading hours  ·  7 am – noon and 1 – 7 pm')
  }
  function visit() {
    const addr = list.find((a) => a.type === 'terrace-2')
    G.player.reset(addr.x + 1.22 * sin(addr.yaw), addr.z + 1.22 * cos(addr.yaw), -addr.yaw, addr.y)
  }
  function entry(at) {
    let best,
      dist = 2.28
    for (const a of list) {
      const dx = at.x - a.x,
        dz = at.z - a.z,
        d = hypot(dx, dz),
        out = dx * sin(a.yaw) + dz * cos(a.yaw)
      if (Math.abs(at.y - a.y) > 2.4 + a.rise) continue
      if (d < dist && out > -0.98) {
        best = a
        dist = d
      }
      if (a.rise && out < 0 && out > -a.depth && Math.abs(dx * cos(a.yaw) - dz * sin(a.yaw)) < 1.04) best = a
    }
    if (best) return { label: 'Enter ' + best.name, run: () => enter(best) }
  }
  function prompt() {
    if (near(0, 4.75) < 1.53) return { label: 'Return to the street', run: leave }
    if (a.flats.length > 1 && p.z > 2.32 && near(-2.85, 2.48) < 1.48) {
      const level = (floor + 1) % a.flats.length
      return {
        label: level ? 'Visit flat ' + (level + 1) + ' of ' + a.flats.length : 'Return downstairs',
        run: () => enter(a, level)
      }
    }
    let hit,
      dist = 2.57
    for (const f of actors.values()) {
      const d = near(f.x, f.z)
      if (f.action !== 'sleep' && f.action !== 'walking' && d < dist) {
        dist = d
        hit = f
      }
    }
    if (hit) {
      const trade = hit.action === 'work' && hit.h.kind && hit.h === a.owner
      const h = hit.h,
        activity = { work: a.task, eat: 'Having a meal', relax: 'Resting' }[hit.action]
      const n = {
        name: h.name,
        role: trade ? 'vendor' : 'chat',
        kind: h.kind,
        x: a.x,
        y: a.y,
        z: a.z,
        wear: { id: hit.body?.id || h.mb },
        activity,
        lines: [
          trade
            ? 'I keep the counter open until seven. We stop for lunch at noon.'
            : hit.action === 'eat'
              ? 'Join us. The stew is still hot.'
              : 'The best part of this house is the sound of rain on the roof.'
        ]
      }
      return { label: (trade ? 'Trade with ' : 'Talk to ') + h.name, run: () => G.ui.talk(n) }
    }
    if (near(3.52, -3.3) < 1.88) return { label: 'Cook at the hearth', run: () => G.ui.open('craft', 'fire') }
    return null
  }
  function tick(dt, I) {
    if (G.player.dead || G.player.mount || !G.playing) {
      leave()
      return
    }
    if (G.ui.modal || G.talking) return
    const k = 0.0022 * I.sensitivity
    p.yaw += I.dx * k
    p.pitch = min(1.36, max(-1.28, p.pitch + I.dy * k * (I.invert ? -1 : 1)))
    const speed = (dt * 3.24) / max(1, hypot(I.x, I.z))
    const x = p.x,
      z = p.z
    const blocks = room.blocks.slice()
    for (const f of actors.values())
      if (f.action === 'work' && near(f.x, f.z) > 0.83) blocks.push([f.x, f.z, 0.56, 0.56])
    stepInside(
      p,
      speed * (sin(p.yaw) * I.z + cos(p.yaw) * I.x),
      speed * (sin(p.yaw) * I.x - cos(p.yaw) * I.z),
      blocks
    )
    steps += hypot(p.x - x, p.z - z) * 9
  }
  async function body(f) {
    const crowd = G.folk.crowd,
      id = f.h.mb
    let model = await crowd.figure(id)
    if (!model && crowd.kit && crowd.kinds.length)
      model = await crowd.figure(crowd.kinds[f.h.uid % crowd.kinds.length].id)
    if (actors.get(f.h) !== f) {
      model?.off()
      return
    }
    if (model) {
      f.body = model
      room.scene.add(model.mesh)
    }
  }
  function pose(h, i, dt) {
    const action = routine(a, h, R.clock)
    room.covers[i].visible = action === 'sleep'
    let f = actors.get(h)
    if (action === 'out' || (f && f.id !== h.mb)) {
      if (f) {
        f.body?.mesh.removeFromParent()
        f.body?.off()
        actors.delete(h)
      }
      if (action === 'out') return
      f = null
    }
    if (!f) {
      f = { h, id: h.mb }
      actors.set(h, f)
      body(f)
    }
    const t = G.t + i * 2.61
    // Walk between the counter, table and bed when a shift changes in
    // front of the player. A clock jump goes straight to the new activity.
    const continuous = f.last != null && Math.abs(R.clock - f.last) < 0.001
    if (!continuous) f.path = null
    else if (h === a.owner && f.target !== action) {
      const end = { sleep: [-3.92, -1.63], work: [-2.72, 0.01], eat: [1.35, 0.4], relax: [1.35, 0.4] }
      const from = end[f.target],
        to = end[action]
      if (from[0] !== to[0]) {
        f.x = from[0]
        f.z = from[1]
        f.path = [[-0.47, from[1]], [-0.47, to[1]], to]
      }
    }
    f.last = R.clock
    f.target = action
    f.action = action
    let x,
      z,
      ry,
      rx = 0,
      y = 0,
      clip
    if (action === 'sleep') {
      x = bedX(i)
      z = -2.67
      y = 0.914 + 0.009 * sin(t * 2)
      ry = 0
      rx = -PI / 2 + 0.15
      clip = 'idle'
    } else if (action === 'work') {
      x = -2.71 + 0.29 * sin(t * 0.55)
      z = 0.1
      ry = sin(t * 1.42) * 0.23
      clip = sin(t * 0.81) > 0 ? 'sell' : 'sell2'
    } else {
      ;[x, z, ry] = seats[i]
      clip = action === 'eat' ? 'eat' : 'bench'
    }
    if (f.path?.length) {
      const [u, v] = f.path[0],
        dx = u - f.x,
        dz = v - f.z,
        d = hypot(dx, dz),
        k = min(1, (dt * 1.53) / (d || 1))
      if (d < 0.04 || k === 1) f.path.shift()
      x = f.x + dx * k
      z = f.z + dz * k
      ry = Math.atan2(dx, dz)
      y = rx = 0
      f.action = 'walking'
      clip = 'walk'
      room.covers[i].visible = false
    }
    f.x = x
    f.z = z
    if (!f.body) return
    const m = f.body.mesh
    m.position.set(x, y, z)
    m.rotation.set(rx, ry, 0, 'YXZ')
    m.scale.setScalar(1.8 / f.body.h)
    f.body.animate(clip, action === 'sleep' ? dt * 0.15 : dt)
  }
  function draw(dt) {
    a.flats[floor].forEach((h, i) => pose(h, i, dt))
    room.update(G.t, G.gfx.state.night)
    const r = G.gfx.renderer
    if (cam.aspect !== G.camera.aspect) {
      cam.aspect = G.camera.aspect
      cam.updateProjectionMatrix()
    }
    cam.position.set(p.x, 1.63 + 0.021 * sin(steps), p.z)
    cam.rotation.set(-p.pitch, -p.yaw, 0, 'YXZ')
    const old = r.toneMapping,
      exposure = r.toneMappingExposure
    r.setRenderTarget(null)
    r.info.reset()
    r.clear()
    r.toneMapping = T.ACESFilmicToneMapping
    r.toneMappingExposure = 1.2
    r.render(room.scene, cam)
    r.toneMapping = old
    r.toneMappingExposure = exposure
  }
  const R = {
    outside,
    list,
    p,
    actors,
    entry,
    enter,
    visit,
    leave,
    prompt,
    draw,
    tick,
    clock: 0,
    settle: () => settle(list, people, names),
    cast(ids) {
      for (const a of list) a.owner.mb = ids[a.id % ids.length]
    },
    get active() {
      return room ? a : null
    },
    get floor() {
      return floor
    }
  }
  return R
}
