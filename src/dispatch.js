import * as T from 'three'
import { boroughs } from './boroughs.js'
// Each market has a trading partner inside the walls. The saved contract
// follows the counter even if a player hires a different shopkeeper.
const cargo = [
  ['Honey cakes', 'a crate of candied pears', 'The millers promised supper to the night watch.'],
  [
    'The cracked lens',
    'a wrapped lighthouse lens',
    'The glassblower can polish out the crack before the next fog.'
  ],
  [
    'A rising loaf',
    'a jar of sourdough starter',
    'Our baker’s starter went cold. This one came from the old ovens.'
  ],
  ['Flying colours', 'a roll of indigo silk', 'The weavers need new colours for the signal flags.'],
  ['The broken bell', 'a bronze bell clapper', 'The west gate has been silent since the last storm.'],
  [
    'An honest ledger',
    'the missing customs ledger',
    'A barge came in without its papers. These should clear the crew.'
  ],
  [
    'The green remedy',
    'a tin of marsh balm',
    'The rope makers are back from the river with hands full of blisters.'
  ],
  ['Salt and smoke', 'a basket of smoked fish', 'Our boat leaves at dawn. We need to provision the crew.']
]
function diamond(scene, color) {
  const marker = new T.Mesh(new T.OctahedronGeometry(0.135), new T.MeshBasicMaterial({ color }))
  marker.scale.y = 1.55
  marker.visible = false
  scene.add(marker)
  return marker
}
export function dispatches(G, people) {
  const sellers = people.filter(
    (h) => h.role === 'vendor' && h.town === 'city' && !h.borough && Math.hypot(h.x, h.z) < 34
  )
  const jobs = boroughs.map(({ id, i, name, x, z }) => {
    const outer = people.find((h) => h.station === id)
    const sorted = sellers.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))
    const inner = sorted.shift()
    inner.station = 'counter-' + i
    const [title, parcel, story] = cargo[i]
    const j = {
      i,
      title,
      parcel,
      story,
      outer,
      inner,
      area: name,
      coins: 32 + 4 * (i % 4),
      marker: diamond(G.scene, 0xffca47)
    }
    outer.contract = inner.contract = i
    return j
  })
  const state = () => {
    const list = (G.save.deliveries ??= {})
    return (list[G.net.code || 'solo'] ??= { done: {} })
  }
  function target(s = state()) {
    const j = jobs[s.active]
    if (!j) return
    const toOuter = s.reverse === !!s.receipt
    const recipient = toOuter ? j.outer : j.inner
    return {
      j,
      recipient,
      x: recipient.home.x,
      z: recipient.home.z,
      name: toOuter ? j.area : 'Central market',
      id: 'delivery-' + j.i
    }
  }
  function available(h, j, s) {
    return h.onDuty && s.active == null && s.done[j.i] !== G.world.day
  }
  function dialogue(h, actions) {
    const j = jobs[h.contract]
    if (!j) return
    const s = state(),
      dest = target(s)
    if (!h.onDuty) return 'My stall is closed. Come by between 7 am and 6 pm.'
    if (available(h, j, s)) {
      actions.push(['accept', 'Take delivery · ' + j.coins + ' coins'])
      return (
        j.story +
        ' Take ' +
        j.parcel +
        ' to ' +
        (h === j.outer ? 'the central market' : j.area) +
        ' and bring back a signed receipt. I’ll mark the counter.'
      )
    }
    if (s.active === j.i) {
      if (dest.recipient === h) {
        actions.push(['deliver', s.receipt ? 'Collect ' + j.coins + ' coins' : 'Hand over parcel'])
        return s.receipt
          ? 'There’s the signature. You’ve earned your pay.'
          : 'Right on time! I’ll sign the receipt for you to take back.'
      }
      actions.push(['route', 'Show the counter'])
      return 'Your next stop is ' + dest.name + '. Look for the blue diamond.'
    }
    if (s.done[j.i] === G.world.day) return 'Thanks for making the run. Come back tomorrow for another.'
  }
  function act(action) {
    const s = state(),
      h = G.talking
    if (action === 'cancel') {
      if (G.marker?.id === target(s)?.id) G.marker = null
      delete s.active
      G.persist()
      G.ui.draw()
      return
    }
    if (action !== 'route') {
      const j = jobs[h?.contract]
      if (!j || !h.onDuty || Math.hypot(h.x - G.p.x, h.z - G.p.z) > 4) return
      if (action === 'accept' && available(h, j, s)) {
        Object.assign(s, { active: j.i, reverse: h === j.outer, receipt: false })
      } else if (action === 'deliver' && target(s)?.recipient === h) {
        if (s.receipt) {
          delete s.active
          s.done[j.i] = G.world.day
          if (G.marker?.id === 'delivery-' + j.i) G.marker = null
          G.coins(j.coins)
          G.xp(28, 'wayfinder')
          G.persist()
          G.ui.close()
          G.hud.banner(j.title + ' complete', j.coins + ' coins · 28 Wayfinder XP')
          return
        }
        s.receipt = true
      } else return
    }
    const dest = target(s)
    if (!dest) return
    const { x, z, name, id } = dest
    G.marker = { x, z, name, id }
    G.persist()
    G.ui.close()
    G.hud.toast((s.receipt ? 'Return the receipt to ' : 'Take the parcel to ') + name)
  }
  function tracker(menu = false) {
    const s = state(),
      dest = target(s)
    if (!dest) return ''
    const { j, name, recipient, x, z } = dest
    const objective = (s.receipt ? 'Receipt' : 'Parcel') + ' → ' + name
    const info = recipient.onDuty ? Math.round(Math.hypot(x - G.p.x, z - G.p.z)) + ' m' : 'Opens at 7 am'
    if (!menu) return '<div><span>' + objective + '</span><small>' + info + '</small></div>'
    return (
      '<div class="job"><b>' +
      j.title +
      '</b><small>' +
      objective +
      ' · ' +
      info +
      ' · ' +
      j.coins +
      ' coins</small><div class="acts"><button data-do="t-route">Mark counter</button><button class="quiet" data-do="cancelRun">Abandon</button></div></div>'
    )
  }
  function tick() {
    if (!G.world) return
    const s = state(),
      dest = target(s)
    for (const j of jobs) {
      const d = (h) => Math.hypot(h.x - G.p.x, h.z - G.p.z)
      const seller = d(j.outer) < d(j.inner) ? j.outer : j.inner
      const h = dest?.recipient || seller,
        m = j.marker
      m.visible = G.playing && h.onDuty && d(h) < (dest ? 42 : 19) && (dest ? dest.j === j : available(h, j, s))
      if (m.visible) {
        m.position.set(h.x, h.y + 2.24 + 0.085 * Math.sin(G.t * 3 + j.i), h.z)
        m.rotation.y = G.t * 1.7
        m.material.color.set(dest ? 0x60f5ff : 0xffca47)
      }
    }
  }
  return { dialogue, act, tracker, target, tick }
}
