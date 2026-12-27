// Boardwalks flanking the four causeways. Local +z points out of the city.
const { PI, cos, sin } = Math
export const boroughs = [
  ['Honey Mill', 'fruit', 0xcd702c],
  ['Glass Row', 'pots', 0x318486],
  ['Flour Wharf', 'egg', 0xcd952e],
  ['Silk Exchange', 'cloth', 0xa63565],
  ['Forge End', 'arms', 0xac483c],
  ['Ink House', 'ore', 0x44669b],
  ['Mint Mill', 'herbs', 0x4b8753],
  ['Salt Exchange', 'fish', 0x32747c]
].map(([name, goods, color], i) => {
  const yaw = PI / 2 - (Math.floor(i / 2) * PI) / 2,
    side = i % 2 ? 1 : -1
  const at = (u, v) => [u * side * cos(yaw) + v * sin(yaw), v * cos(yaw) - u * side * sin(yaw)]
  const [x, z] = at(26, 132)
  return { id: 'wharf-' + i, i, name, goods, color, yaw, side, at, x, z }
})
export function onWharf(x, z, pad = 0) {
  const a = Math.abs(x),
    b = Math.abs(z),
    r = Math.max(a, b),
    t = Math.min(a, b)
  return (
    r >= 116 - pad &&
    r <= 144 + pad &&
    t >= 10 - pad &&
    t <= 42 + pad &&
    (r >= 120 - pad || Math.abs(t - 26) <= 4 + pad)
  )
}
