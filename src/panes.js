import * as T from 'three'
import { noiseGLSL } from './gfx.js'

// Parallax between the near roofline and the hills on the other shore.
export function glazing(seed) {
  return new T.ShaderMaterial({
    uniforms: { night: { value: 0 }, seed: { value: seed } },
    vertexShader: `varying vec3 ray;
 void main(){
  ray=position-(vec4(cameraPosition-modelMatrix[3].xyz,0.)*modelMatrix).xyz;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
    fragmentShader:
      noiseGLSL +
      `
 varying vec3 ray;
 uniform float night,seed;
 void main(){
  vec2 p=ray.xy/max(.24,-ray.z);
  float hill=vfbm(vec2(p.x*4.+seed,seed))*.42-.17;
  vec3 c=mix(vec3(2.,1.85,1.12),vec3(.33,.78,1.32),smoothstep(.01,.72,p.y));
  c=mix(c,vec3(.037,.064,.163),night);
  if(p.y<hill)c=mix(vec3(.34,.57,.48),vec3(.014,.027,.066),night);
  vec2 q=p+vec2(.087*ray.x,.03*ray.y);
  float x=q.x*3.9+seed,id=floor(x),u=fract(x),ridge=.09*hash12(vec2(id,seed))-.044;
  float gable=ridge-abs(u-.5)*.23;
  if(q.y<gable){
    vec3 tile=vec3(.55,.26,.16)*(.78+.28*fract(49.*q.y));
    c=mix(q.y<gable-.04?vec3(.9,.69,.43):tile,vec3(.026,.018,.036),night);
    if(q.y<ridge-.142&&q.y>ridge-.223&&abs(fract(u*3.)-.5)<.23)
      c=mix(vec3(.19,.27,.31),vec3(1.65,.74,.14),night);
  }
  gl_FragColor=vec4(c+vec3(.16,.15,.13)*(1.-night),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`
  })
}
