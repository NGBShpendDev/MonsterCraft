// The red heart frames, with a moving sky reflection in the dark lenses.
export function lens(material){
  material.roughness=.39
  material.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 reflectedSky=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float glass=1.-smoothstep(.045,.18,diffuseColor.r);
      float horizon=smoothstep(-.02,.19,reflectedSky.y);
      float sliver=1.-smoothstep(.01,.045,abs(reflectedSky.y-.27+reflectedSky.x*.15));
      outgoingLight+=glass*(vec3(.045,.114,.142)*horizon+vec3(.16,.19,.17)*sliver);
      #include <opaque_fragment>`)}
}
