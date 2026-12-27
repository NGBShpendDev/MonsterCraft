// Bake an arm reach over a seated clip once for each of the three skeletons.
// Preserve the shoulder and both bone lengths as the wrist moves towards
// the bowl and then the chin. The elbow pole is outside the torso.
import * as T from 'three'
const { fromHalfFloat: read, toHalfFloat: pack } = T.DataUtils
const V = T.Vector3,
  M = T.Matrix4
const offset = (j, frame, stride) => 12 * (frame * stride + j)
function load(buf, i) {
  const row = Array.from(buf.subarray(i, i + 12), read)
  return new M().set(...row, 0, 0, 0, 1)
}
function rotate(a, b, c, d) {
  const q = new T.Quaternion().setFromUnitVectors(b.clone().sub(a).normalize(), d.clone().sub(c).normalize())
  return new M()
    .makeRotationFromQuaternion(q)
    .setPosition(c)
    .multiply(new M().makeTranslation(-a.x, -a.y, -a.z))
}
export function bakeMeal(tab, at, fps) {
  if (tab.clips.eat) return
  const { names, t, joints, clips } = tab,
    base = clips.bench
  const n = Math.round(fps * 3.6) + 1,
    buf = t.image.data,
    y = t.image.height - n
  const arm = ['upperarm_r', 'lowerarm_r', 'hand_r'],
    rest = arm.map(at)
  for (let i = 0; i < n; i++) {
    const frame = base.y + (i % (base.n - 1)),
      out = offset(0, y + i, joints),
      start = offset(0, frame, joints)
    buf.copyWithin(out, start, start + joints * 12)
    const [a, b, c] = arm.map((key, j) =>
      rest[j].clone().applyMatrix4(load(buf, out + 12 * names.indexOf(key)))
    )
    const side = Math.sign(a.x) || -1,
      u = 0.5 - 0.5 * Math.cos((i / (n - 1)) * Math.PI * 2)
    const upper = a.distanceTo(b),
      lower = b.distanceTo(c)
    const axis = new V(side * (0.16 - 0.068 * u), 0.96 + u * 0.32, 0.45 - u * 0.186).sub(a)
    const reach = T.MathUtils.clamp(axis.length(), Math.abs(upper - lower) + 0.002, upper + lower - 0.001)
    axis.normalize()
    const wrist = a.clone().addScaledVector(axis, reach)
    const mid = (upper * upper - lower * lower + reach * reach) / (2 * reach)
    const elbow = new V(side, -1, -0.27)
      .projectOnPlane(axis)
      .normalize()
      .multiplyScalar(Math.sqrt(Math.max(0, upper * upper - mid * mid)))
      .addScaledVector(axis, mid)
      .add(a)
    const up = rotate(a, b, a, elbow),
      lo = rotate(b, c, elbow, wrist)
    for (let j = names.indexOf(arm[0]); j < names.indexOf('thigh_l'); j++) {
      const k = out + 12 * j,
        m = load(buf, k)
          .premultiply(names[j].startsWith('upperarm') ? up : lo)
          .transpose()
      for (let l = 0; l < 12; l++) buf[k + l] = pack(m.elements[l])
    }
  }
  clips.eat = { y, n, loop: true }
  t.needsUpdate = true
}
