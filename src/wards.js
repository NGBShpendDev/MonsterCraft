// Eight guild landings, clockwise from the east road. The chart, shop signs,
// beacons and discovery stamps all refer to these same locations.
export const wards = [
  ['Orchard Quay', 'fruit', 0xe36947, 'Orchard'],
  ['Netters’ Reach', 'fish', 0x2db1aa, 'Fishery'],
  ['Saffron Steps', 'egg', 0xe7a331, 'Kitchen'],
  ['Dyers’ Bend', 'cloth', 0xbf5378, 'Weavers'],
  ['Ironbank', 'arms', 0x4679bb, 'Armoury'],
  ['Copper Wharf', 'ore', 0xc66539, 'Foundry'],
  ['Violet Kiln', 'pots', 0x9870bd, 'Pottery'],
  ['Mintwater', 'herbs', 0x82b557, 'Herbalist']
].map(([name, goods, color, trade], i) => {
  const angle = ((i + 0.5) * Math.PI) / 4
  return { name, goods, color, trade, angle, x: 66 * Math.cos(angle), z: 66 * Math.sin(angle), id: 'quay-' + i }
})
export const stamps = (save) => wards.filter((w) => save.seen.includes(w.id)).length
