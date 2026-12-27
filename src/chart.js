// The street atlas uses the actual building transforms and compass coordinates.
import { wards, stamps } from './wards.js'
const { cos, sin, PI, hypot, round } = Math
export const span = 268
const hex = (n) => '#' + n.toString(16).padStart(6, '0')
export function atlas(G) {
  const n = stamps(G.save)
  const rows = wards
    .map(({ name, trade, color, id, x, z }, i) => {
      const done = G.save.seen.includes(id),
        marked = G.marker?.id === id
      return `<button data-do="pinWard" data-v="${i}" class="${marked ? 'on' : ''}">
      <b style="--guild:${hex(color)}">${done ? '✓' : i + 1}</b>
      <span>${name}<small>${trade} · ${i % 2 ? 'Workbench' : 'Cooking fire'}</small></span>
      <small>${round(hypot(G.p.x - x, G.p.z - z))} m</small></button>`
    })
    .join('')
  return `<div class="mapwrap chart"><canvas id="mapc" width="1024" height="1024" aria-label="Map of Lanternrest"></canvas>
    <aside class="list"><h3>Lanternrest <small>${n} / 8</small></h3>
      <p class="dim">${n === 8 ? 'Guild circuit complete.' : 'Mark a pier, then press E under its sign. Collect all eight seals for 120 coins.'}</p>
      ${G.net.online ? '<div class="chart-key"><span>You</span><span>Party</span><span>Down</span></div>' : ''}
      <div class="ward-list">${rows}</div>
      <div class="acts"><button data-do="atlas">World map</button>${G.marker ? '<button data-do="unmark">Clear marker</button>' : ''}</div>
    </aside></div>`
}
export function drawAtlas(G, c) {
  const g = c.getContext('2d'),
    scale = c.width / span
  g.save()
  g.translate(512, 512)
  g.scale(scale, scale)
  const disk = (x, y, r, col, stroke, w = 0.4) => {
    g.beginPath()
    g.arc(x, y, r, 0, PI * 2)
    if (col) {
      g.fillStyle = col
      g.fill()
    }
    if (stroke) {
      g.lineWidth = w
      g.strokeStyle = stroke
      g.stroke()
    }
  }
  const ink = '#102526',
    gold = '#eac880',
    light = '#fff2d2'
  const occupied = []
  function text(label, x, y, size, color = light) {
    g.font = 'bold ' + size + 'px Georgia'
    occupied.push({ x, y, half: g.measureText(label).width / 2 + 1.25 })
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.lineWidth = 1.4
    g.strokeStyle = ink
    g.strokeText(label, x, y)
    g.fillStyle = color
    g.fillText(label, x, y)
  }
  g.fillStyle = ink
  g.fillRect(-134, -134, 268, 268)
  for (let i = -128; i <= 128; i += 16) {
    g.fillStyle = '#ffffff09'
    g.fillRect(i, -134, 0.2, 268)
    g.fillRect(-134, i, 268, 0.2)
  }
  disk(0, 0, 121, '#273c34', '#8f865d', 0.6)
  disk(0, 0, 114, '#524b38', gold, 1.4)
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4
    g.save()
    g.rotate(a)
    g.fillStyle = '#ac9465'
    g.fillRect(0, -2.8, i % 2 ? 108 : 123, 5.6)
    g.restore()
  }
  for (const r of [93, 79, 59, 36, 26]) disk(0, 0, r, null, '#938459', 5)
  disk(0, 0, 69.5, null, '#267884', 10.6)
  for (const [key, t] of G.town.pieces.types) {
    if (
      !/^(home-|loft-|hall|stall-|townhall|barracks|conservatory|wayhouse|shop|shipyard|tower|arch|pier|rose-tree|lime-tree)/.test(
        key
      )
    )
      continue
    for (const { m } of t.list) {
      const e = m.elements
      if (hypot(e[12], e[14]) > 117) continue
      g.save()
      g.translate(e[12], e[14])
      g.rotate(Math.atan2(e[2], e[0]))
      if (key.endsWith('tree')) disk(0, 0, 2.2, key === 'rose-tree' ? '#c57e78' : '#769452')
      else {
        const w = t.box.max.x - t.box.min.x,
          h = t.box.max.z - t.box.min.z
        g.fillStyle = key.startsWith('stall') ? '#e2b976' : key.startsWith('loft') ? '#b86e4e' : '#826546'
        g.strokeStyle = '#302d23'
        g.lineWidth = 0.6
        g.fillRect(-w / 2, -h / 2, w, h)
        g.strokeRect(-w / 2, -h / 2, w, h)
      }
      g.restore()
    }
  }
  for (let i = 0; i < 8; i++) {
    g.save()
    g.rotate((i * PI) / 4)
    g.fillStyle = '#b89b67'
    g.fillRect(62, -2.4, 15, 4.8)
    g.strokeStyle = ink
    g.lineWidth = 0.6
    g.strokeRect(62, -2.4, 15, 4.8)
    g.restore()
  }
  disk(0, 0, 17, '#393b2b', gold, 0.65)
  text('MARKET', 0, 0, 5.3, gold)
  for (const [i, dir] of ['E', 'S', 'W', 'N'].entries())
    text(dir, cos((i * PI) / 2) * 128, sin((i * PI) / 2) * 128, 6, gold)
  wards.forEach(({ x, z, angle: a, name, id, color }, i) => {
    disk(x, z, 5.7, hex(color), light, 0.7)
    text(G.save.seen.includes(id) ? '✓' : String(i + 1), x, z + 0.25, 6)
    text(name, cos(a) * 90, sin(a) * 90, 5.3)
  })
  if (G.marker && hypot(G.marker.x, G.marker.z) < 129) disk(G.marker.x, G.marker.z, 7.8, null, '#85f6ff', 1.5)
  // Project distant players onto the rim. Stagger labels when friends
  // stand on the same pier, keeping all names inside the canvas.
  for (const peer of G.net.peers.values()) {
    if (!peer.d) continue
    const { x, z } = peer.pos
    const distance = hypot(x, z)
    const factor = Math.min(1, 119 / (distance || 1))
    const px = x * factor, pz = z * factor
    const color = peer.dead ? '#ff997b' : '#8fe3ff'
    disk(px, pz, 3.2, color, ink, 0.9)
    const name = peer.name
    g.font = 'bold 5.6px Georgia'
    const half = g.measureText(name).width / 2 + 1.5
    const left = Math.max(-132 + half, Math.min(132 - half, px))
    const y = [-8, 9, -16, 17, -24, 25].map(offset => pz + offset).find(y =>
      Math.abs(y) < 130 && occupied.every(l => Math.abs(y - l.y) > 7 || Math.abs(left - l.x) > half + l.half)
    )
    text(name, left, y ?? pz - Math.sign(pz || 1) * 8, 5.6, color)
  }
  const p = G.p,
    d = hypot(p.x, p.z),
    f = Math.min(1, 119 / (d || 1))
  disk(p.x * f, p.z * f, 3.1, '#fff', ink, 1)
  if (d > 119) text('YOU · ' + round(d) + ' m', -97, 125, 4.4)
  g.restore()
}
