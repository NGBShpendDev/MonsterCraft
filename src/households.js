// One address per physical entrance. Upper flats keep the same household
// across clock jumps, graphics changes and multiplayer sessions.
const { hypot, atan2, cos, sin, PI } = Math
const trades = [
  ['The Gilded Pear', 'fruit', 0xb55134, 'Sorting fruit'],
  ['Tideglass', 'pots', 0x267c8b, 'Glazing pots'],
  ['Flour & Finch', 'egg', 0xcd852e, 'Preparing provisions'],
  ['Silk & Spindle', 'cloth', 0xa33c66, 'Folding silk'],
  ['Mint & Moss', 'herbs', 0x397a51, 'Blending herbs']
]
export function addresses(town) {
  const list = []
  let store = 0
  for (const [type, t] of town.pieces.types) {
    const shop = type === 'shop',
      d = town.made.get(type)?.door
    if (!shop && (!d || !/^(home-|loft-|terrace-|stilt-|stone-)/.test(type))) continue
    for (const { m } of t.list) {
      const e = m.elements,
        yaw = atan2(e[8], e[10]) + (shop ? PI / 2 : 0)
      const id = list.length,
        terrace = type.startsWith('terrace-')
      const commercial = shop || terrace || /^home-[acdi]$/.test(type)
      const [name, kind, color, task] = commercial
        ? trades[terrace ? Number(type.slice(8)) % 5 : store++ % 5]
        : ['House ' + (id + 1), null, [0x386566, 0x825049, 0x364d72][id % 3], 'Keeping house']
      const front = shop ? t.box.max.x : d.z,
        side = shop ? 0 : d.x
      const x = e[12] + side * cos(yaw) + front * sin(yaw),
        z = e[14] - side * sin(yaw) + front * cos(yaw)
      list.push({
        roof: [e[12], e[13] + t.box.max.y, e[14]],
        type,
        id,
        x,
        z,
        y: e[13],
        yaw,
        name,
        kind,
        color,
        task,
        flats: [],
        rise: d?.rise || 0,
        depth: shop ? 0 : d.z - d.wall
      })
    }
  }
  return list
}
export function settle(list, people, names) {
  for (const a of list) {
    const uid = people.length + a.id
    a.owner = {
      uid,
      role: a.kind ? 'vendor' : 'chat',
      kind: a.kind,
      name: names[(uid * 17) % names.length],
      x: a.x,
      z: a.z,
      y: a.y,
      inside: true
    }
    a.flats = [[a.owner]]
  }
  for (const h of people) {
    if (!h.address) continue
    const a = list.find((a) => hypot(h.address.x - a.x, h.address.z - a.z) < 0.04)
    if (!a) continue
    if (a.flats.at(-1).length >= 3) a.flats.push([])
    a.flats.at(-1).push(h)
  }
}
export function routine(a, h, clock) {
  let hour = clock * 24
  if (h === a.owner) {
    if (hour < 5.75 || hour >= 22) return 'sleep'
    if (hour < 7 || (hour >= 12 && hour < 13) || (hour >= 19 && hour < 20.5)) return 'eat'
    return hour < 19 ? 'work' : 'relax'
  }
  if (!h.asleep) return 'out'
  if (h.life.night) hour = (hour + 12) % 24
  if (hour < 4.8 || hour >= 22) return 'sleep'
  return hour < 9 || (hour < 20.7 && hour >= 16) ? 'eat' : 'relax'
}
export function stepInside(p, dx, dz, blocks) {
  const allowed = (x, z) =>
    Math.abs(x) < 4.52 &&
    Math.abs(z) < 4.45 &&
    !blocks.some(([u, v, w, d]) => Math.abs(x - u) < w / 2 + 0.27 && Math.abs(z - v) < d / 2 + 0.27)
  if (allowed(p.x + dx, p.z)) p.x += dx
  if (allowed(p.x, p.z + dz)) p.z += dz
}
