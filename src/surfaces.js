import {layers} from './terrain.js'
let cached
export async function loadSurfaces(){
  if(cached)return cached
  const [map,normal,ground,groundN]=await Promise.all([layers('./textures/surface.webp',10,true),layers('./textures/surface_n.webp',10,false),layers('./textures/ground.webp',5,true),layers('./textures/ground_n.webp',5,false)])
  return cached={map,normal,ground,groundN}
}
