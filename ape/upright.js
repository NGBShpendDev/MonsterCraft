import { MathUtils } from 'three'
const { damp, smoothstep, lerp } = MathUtils
const { sin, cos, PI, max, min, abs } = Math
// Distance per full stride. Foot locks and contact audio share this clock.
// The low input is a short, bent-knee step for bipedal characters.
export function uprightMotion() {
  const mode = { weight: 0, low: 0, effort: 0 }
  function begin(dt, state, enabled) {
    const speed = state.speed || 0
    const low = enabled && state.wild?.run > 0.98 && speed < 3.1
    mode.low = enabled ? damp(mode.low, low ? 1 : 0, 13, dt) : 0
    mode.weight = enabled ? damp(mode.weight, 1, 18, dt) : 0
    mode.effort = smoothstep(speed, 2.25, 8.7) * (1 - mode.low)
  }
  function stride(length, speed) {
    const natural = 1.49 + 0.323 * min(speed, 10.5)
    return lerp(length, lerp(natural, 1.23 + 0.17 * speed, mode.low), mode.weight)
  }
  function stance(value, lateral) {
    return lerp(value, (0.746 + 0.159 * mode.effort - 0.146 * mode.low) * (1 - 0.38 * lateral), mode.weight)
  }
  function leg(u, heel, gait, forward, lateral, foot) {
    const w = mode.weight * gait
    if (w < 0.001) return
    const run = mode.effort,
      low = mode.low
    // Heel folds behind the knee first, then the shin extends for landing.
    const fold = heel * (1.18 + 0.74 * cos(PI * u))
    const drive = sin(2 * PI * u) * sin(PI * u)
    foot.z -= w * (0.034 + 0.11 * run) * drive * forward
    const rise = (0.076 + 0.295 * run - 0.02 * low) * fold * (1 - 0.5 * lateral)
    foot.y = lerp(foot.y, 0.112 + gait * rise, mode.weight)
    const toe = (0.26 + 0.58 * run) * fold - 0.19 * smoothstep(u, 0.61, 0.79) * (1 - smoothstep(u, 0.84, 1))
    foot.pitch = lerp(foot.pitch, gait * toe * forward, mode.weight)
  }
  function arms(mix, stride, gait, forward, lateral, stow, empty) {
    const { weight, effort, low } = mode
    const amount = weight * max(gait, low * 0.72)
    if (amount < 0.001) return
    const pendulum = cos(stride - 0.24 + 0.95 * effort) * forward * (1 - 0.37 * abs(lateral))
    for (const s of [-1, 1]) {
      const side = s === 1 ? 'l' : 'r'
      const push = s * pendulum
      // The shoulder opposite the leading knee swings forward. Leave a
      // carried weapon on its original socket until it reaches the harness.
      const k = amount * (empty ? 1 : stow)
      const pitch = 0.14 + 0.19 * effort + push * (0.35 + 0.48 * effort) - 0.17 * low
      const bend = -0.48 - 0.83 * effort + 0.23 * push - 0.38 * low
      mix(
        'upperarm_' + side,
        k,
        pitch,
        -s * (0.09 + 0.11 * effort),
        -s * (PI / 2 - 0.142 - 0.066 * effort - 0.095 * low),
        'XYZ'
      )
      mix('lowerarm_' + side, k, bend, -s * 0.17)
      mix('hand_' + side, k, 0.068 + 0.046 * push, 0, -s * 0.076)
    }
  }
  return { mode, begin, stride, stance, leg, arms }
}
