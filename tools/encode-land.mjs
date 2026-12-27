// Subtract the previous row's horizontal slope from this one. The residuals
// are small, so gzip works much better on separate byte planes. No rounding.
export function packHeights(samples, width) {
  const n = samples.length
  const out = new Uint8Array(n * 2)
  for (let i = 0; i < n; i++) {
    const left = i % width !== 0
    const slope = samples[i] - (left ? samples[i-1] : 0)
    const above = i < width ? 0 : samples[i-width] - (left ? samples[i-width-1] : 0)
    // Wrap as int16 before zigzag encoding, including at topographic extremes.
    const d = (slope - above) << 16 >> 16
    const z = (d << 1) ^ (d >> 15)
    out[i] = z
    out[n+i] = z >> 8
  }
  return out
}

export function packMask(rgba, width) {
  const out = new Uint8Array(rgba.length)
  const stride = width * 4
  for (let i = 0; i < rgba.length; i++) {
    const left = i % stride >= 4
    const slope = rgba[i] - (left ? rgba[i-4] : 0)
    const above = i < stride ? 0 : rgba[i-stride] - (left ? rgba[i-stride-4] : 0)
    out[(i % 4) * (rgba.length / 4) + (i >> 2)] = slope - above
  }
  return out
}
