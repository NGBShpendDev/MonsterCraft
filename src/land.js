// Inverse of tools/encode-land.mjs. Accumulate the slope across each row,
// then add the previous row. Typed array stores wrap at the sample bit depth.
export function unpackHeights(bytes, width, output) {
  const n = width * width
  if (bytes.length !== 2*n) throw Error('Unexpected height map size')
  const samples = output ?? new Uint16Array(n)
  if (!(samples instanceof Uint16Array) || samples.length !== n) throw Error('Unexpected height buffer size')
  for (let row = 0; row < n; row += width) {
    let sum = 0
    for (let i = row; i < row+width; i++) {
      const z = bytes[i] | (bytes[n+i] << 8)
      sum += (z >> 1) ^ -(z & 1)
      samples[i] = sum + (row ? samples[i-width] : 0)
    }
  }
  return samples
}

export function unpackMask(bytes, width) {
  const n = width * width
  if (bytes.length !== 4*n) throw Error('Unexpected terrain mask size')
  const rgba = new Uint8Array(bytes.length)
  for (let channel = 0; channel < 4; channel++) {
    for (let row = 0; row < n; row += width) {
      let sum = 0
      for (let i = row; i < row+width; i++) {
        sum += bytes[channel*n+i]
        const k = 4*i + channel
        rgba[k] = sum + (row ? rgba[k-4*width] : 0)
      }
    }
  }
  return rgba
}
