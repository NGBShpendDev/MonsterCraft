// City schedules are sampled from the shared clock, including after a sleep,
// rejoin or long trip away from town. Routes use the actual door transforms.
import { nearby, height } from './world.js'
import { onWharf } from './boroughs.js'
import { villages } from './layout.js'
import { hash } from './noise.js'
const { hypot, cos, sin, atan2, abs, min, max, floor, round, PI } = Math
const W = 305,
  half = 152,
  key = (x, z) => (z + half) * W + x + half
const point = (k) => ({ x: (k % W) - half, z: floor(k / W) - half })
const distance = (a, b) => hypot(a.x - b.x, a.z - b.z)
const facing = (a, b) => atan2(b.x - a.x, b.z - a.z)
const steps = [1, -1, W, -W, W + 1, W - 1, 1 - W, -1 - W]
function bridge(x, z) {
  const r = hypot(x, z),
    a = (atan2(z, x) * 4) / PI
  return ((abs(a - round(a)) * PI) / 4) * r < 1.73
}
function pier(x, z) {
  const r = hypot(x, z),
    a = (atan2(z, x) * 4) / PI
  return r < 67.74 && ((abs(a - floor(a) - 0.5) * PI) / 4) * r < 2.36
}
function feet(town, x, z) {
  const r = hypot(x, z)
  if (onWharf(x, z) || (r > 62.8 && pier(x, z))) return 1.78
  if (r > 62.6 && r < 76.6 && bridge(x, z)) return town.deck(r)
  return r < 111 ? 1.72 : height(x, z)
}
function streets(town, village) {
  const ox = village?.x || 0,
    oz = village?.z || 0,
    radius = village ? 41 : 145
  const open = new Uint8Array(W * W),
    doors = new Map(),
    seen = new Int32Array(W * W)
  const depth = new Uint16Array(W * W),
    q = new Int32Array(W * W),
    from = new Int32Array(W * W),
    list = []
  let epoch = 0
  for (let z = -radius; z <= radius; z++)
    for (let x = -radius; x <= radius; x++) {
      const r = hypot(x, z),
        dock = onWharf(x, z)
      if (
        village
          ? r > 40 || r < 2
          : r < 15.5 || (r > 120 && !dock) || (r > 63.4 && r < 75.5 && !bridge(x, z) && !pier(x, z))
      )
        continue
      const y = village ? height(x + ox, z + oz) : feet(town, x, z)
      if (y < 0.65) continue
      const solid = nearby(x + ox, z + oz, 1, list).some((s) => {
        if (s.deck || s.top < y + 0.4 || s.bottom > y + 1.8) return false
        const u = x + ox - s.x,
          v = z + oz - s.z
        if (s.grid && abs(u) < 3.5 && abs(v) < 3.5 && r > 108 && r < 116 && !village) return false
        if (!s.w) return hypot(u, v) < s.r + 0.35
        return abs(u * s.c - v * s.s) < s.w + 0.32 && abs(u * s.s + v * s.c) < s.d + 0.32
      })
      if (!solid) open[key(x, z)] = 1
    }
  function nearest(p) {
    let best = -1,
      d = Infinity
    for (let j = -3; j <= 3; j++)
      for (let i = -3; i <= 3; i++) {
        const x = round(p.x) + i,
          z = round(p.z) + j,
          k = key(x - ox, z - oz)
        if (!open[k]) continue
        const score = (x - p.x) ** 2 + (z - p.z) ** 2
        if (score < d) {
          best = k
          d = score
        }
      }
    return best
  }
  for (const [name, type] of town.pieces.types) {
    const door = town.made.get(name)?.door
    if (!door || !/^(home-|loft-|terrace-|stilt-|stone-)/.test(name)) continue
    for (const { m } of type.list) {
      const e = m.elements,
        p = { x: e[12] + door.x * e[0] + door.z * e[8], z: e[14] + door.x * e[2] + door.z * e[10] }
      if (hypot(p.x - ox, p.z - oz) > radius + 7) continue
      const k = nearest(p)
      if (k >= 0) doors.set(k, p)
    }
  }
  function paths(h) {
    const work = h.home,
      start = nearest(work),
      options = [],
      walk = h.role === 'walk'
    if (start < 0) return null
    // A short breadth-first search finds several reachable doorways, and
    // a second destination down a different street for a daily walk.
    let a = 0,
      b = 1,
      end = start,
      best = 0
    epoch++
    seen[start] = epoch
    q[0] = start
    from[start] = -1
    depth[start] = 0
    const angle = hash(h.uid, 86, 11) * PI * 2,
      dx = cos(angle),
      dz = sin(angle)
    while (a < b && a < 7200) {
      const k = q[a++]
      if (doors.has(k) && (!options.length || depth[k] <= depth[options[0]] + 12)) options.push(k)
      if (options.length && (!walk || a > 1350) && (options.length >= 5 || depth[k] > depth[options[0]] + 12))
        break
      const x = (k % W) - half + ox - work.x,
        z = floor(k / W) - half + oz - work.z
      if (walk && x * x + z * z < 34 * 34 && x * dx + z * dz > best) {
        best = x * dx + z * dz
        end = k
      }
      for (const step of steps) {
        const next = k + step
        if (!open[next] || seen[next] === epoch) continue
        if (abs(step) > W / 2 && abs(step) !== W) {
          const row = step > 0 ? W : -W
          if (!open[k + row] || !open[k + step - row]) continue
        }
        seen[next] = epoch
        from[next] = k
        depth[next] = depth[k] + 1
        q[b++] = next
      }
    }
    if (!options.length) return null
    function trace(k, last) {
      const ps = []
      if (last) ps.push(last)
      for (let n = k; n >= 0; n = from[n]) {
        const p = point(n)
        ps.push({ x: p.x + ox, z: p.z + oz })
      }
      ps.reverse()
      if (walk) {
        work.x = ps[0].x
        work.z = ps[0].z
      } else ps.unshift({ x: work.x, z: work.z })
      const path = [{ x: ps[0].x, z: ps[0].z, d: 0 }]
      for (const p of ps.slice(1)) {
        const prev = path.at(-1),
          dist = distance(prev, p)
        if (dist > 0.01) path.push({ ...p, d: prev.d + dist })
      }
      return path
    }
    const door = options[floor(hash(h.uid, 41, 9) * min(5, options.length))]
    return { home: trace(door, doors.get(door)), walk: walk ? trace(end) : null }
  }
  return paths
}
function sample(h, path, d, back) {
  let i = 1
  while (i < path.length - 1 && path[i].d < d) i++
  const a = path[i - 1],
    b = path[i] || a,
    u = min(1, max(0, (d - a.d) / (b.d - a.d || 1)))
  h.x = a.x + (b.x - a.x) * u
  h.z = a.z + (b.z - a.z) * u
  return facing(a, b) + (back ? PI : 0)
}
export function cityLife(town, people) {
  const city = people.filter((h) => h.town !== 'wild')
  const searches = new Map([['city', streets(town)], ...villages.map((v) => [v.id, streets(town, v)])])
  const sellers = city.filter((h) => h.role === 'vendor')
  const chats = []
  for (const h of city) {
    let route = searches.get(h.town)?.(h)
    if (!route && h.vx) {
      // A village ring can land inside a stilt-house foundation. Move its stop to the green.
      h.home.x = h.vx.x + 8 * cos(h.a)
      h.home.z = h.vx.z + 8 * sin(h.a)
      route = searches.get(h.town)(h)
    }
    if (!route) continue
    const post = h.role === 'vendor',
      night =
        !h.station &&
        ((h.role === 'guard' && h.uid % 2 === 0) ||
          (post && sellers.indexOf(h) % 5 === 1) ||
          (h.role === 'walk' && h.uid % 5 === 0) ||
          (h.role === 'chat' && hash(floor(h.uid / 2), 33, 7) < 0.17))
    const start = h.role === 'guard' || night ? 6 : post ? 7 : 6 + 2 * h.seed,
      stop = h.role === 'guard' ? 18 : night ? 19 : post ? 18 : 17.4 + 3.4 * hash(h.uid, 7, 22)
    h.life = { ...route, night, start, stop, speed: 1.18 + 0.37 * h.seed }
    h.address = route.home.at(-1)
    if (h.role === 'chat' || h.role === 'buyer') chats.push(h)
  }
  searches.clear()
  for (const h of chats) {
    const shop = h.role === 'buyer'
    let best = shop ? 3.9 : 3,
      friend
    for (const j of shop ? sellers : chats) {
      if (j === h || !j.life || j.partner || j.life.night !== h.life.night || (!shop && j.role !== 'chat'))
        continue
      const d = distance(h.home, j.home)
      if (d < best) {
        best = d
        friend = j
      }
    }
    if (friend && !h.partner) {
      h.partner = friend
      friend.partner = h
    }
  }
  function place(h, clock) {
    const r = h.life,
      journey = r.home.at(-1).d
    const hour = (clock * 24 + (r.night ? 12 : 0)) % 24
    const daytime = hour >= r.start && hour < r.stop
    const returning = hour >= r.stop
    const seconds = (returning ? hour - r.stop : r.start - hour) * (r.night ? 36 : 47)
    const d = seconds * r.speed
    h.asleep = !daytime && d >= journey
    h.onDuty = daytime
    h.x = h.home.x
    h.z = h.home.z
    h.aim = h.home.yaw
    h.motion = null
    if (!daytime) {
      h.aim = sample(h, r.home, d, !returning)
      h.activity = h.asleep ? 'At home' : returning ? 'Walking home' : 'Heading to work'
      h.motion = 'walk'
    } else if (r.walk) {
      const l = r.walk.at(-1).d,
        t = ((hour - r.start) * 48 * r.speed) % (l * 2 + 12)
      const back = t > l + 6
      h.aim = sample(h, r.walk, back ? 2 * l + 6 - t : t, back)
      h.motion = t < l || (back && t < 2 * l + 6) ? (h.uid % 2 ? 'walk2' : 'stroll') : 'look'
      h.activity = h.motion === 'look' ? 'Taking a break' : r.night ? 'Night rounds' : 'Out for a walk'
    } else {
      h.activity =
        { guard: 'On watch', vendor: 'Serving customers', buyer: 'Shopping', sit: 'Resting' }[h.role] ||
        'Meeting friends'
    }
    if (h.motion === 'walk' || h.motion === 'walk2' || h.motion === 'stroll') {
      // Keep to the right on narrow bridges. Merge back into the doorway.
      const lane = 0.19 * min(1, distance(h, h.address), distance(h, h.home))
      h.x -= cos(h.aim) * lane
      h.z += sin(h.aim) * lane
    }
    h.y = h.town === 'city' ? feet(town, h.x, h.z) : height(h.x, h.z)
  }
  function socialize(h, clock) {
    const p = h.partner
    if (!p?.onDuty || !h.onDuty) return
    const pair = min(h.uid, p.uid),
      beat = floor(clock * 420 + pair)
    const speaker = (beat % 2 === 0) === h.uid < p.uid
    h.aim = facing(h, p)
    if (h.role === 'vendor') h.motion = speaker ? (beat % 3 ? 'sell' : 'sell2') : 'listen'
    else if (h.role === 'buyer') h.motion = speaker ? 'point' : 'listen'
    else h.motion = speaker ? (floor(beat / 2) % 4 === 0 ? 'laugh' : 'talk') : beat % 5 ? 'listen' : 'wave'
    h.activity =
      h.role === 'vendor'
        ? 'Serving ' + p.name
        : h.role === 'buyer'
          ? 'Ordering from ' + p.name
          : 'Talking with ' + p.name
  }
  return (clock, talking) => {
    for (const h of city) if (h.life && h !== talking) place(h, clock)
    for (const h of chats) {
      socialize(h, clock)
      if (h.partner?.role === 'vendor') socialize(h.partner, clock)
    }
  }
}
