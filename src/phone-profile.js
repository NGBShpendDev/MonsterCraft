// Physical pixel and shadow budgets stay independent of the current input.
// A phone with a Bluetooth controller still needs the smaller render targets.
export function handheld(nav,view){
  // A touch-first WebKit viewport can report zero physical contacts.
  return !!view?.matchMedia?.('(pointer:coarse)').matches ||
    !!nav?.maxTouchPoints && Math.min(view?.screen?.width,view?.screen?.height)<=600
}
export const phone=handheld(globalThis.navigator,globalThis.window)
export const defaultQuality=phone?1:2
export const pixels=(q,small=phone)=>(small?[410000,620000,840000,1120000]:[1250000,1900000,2700000,4200000])[q]
export const shadow=(q,i,small=phone)=>small?
  [[512,384,256],[768,512,384],[1024,768,512],[1280,1024,768]][q][i]:
  [1024,1280,i?2048:1536,2048][q]

export function stickMotion(x,y,radius,running,auto=true){
  const length=Math.hypot(x,y),r=length/radius
  if(r<.12)return {x:0,z:0,sprint:false}
  const gain=Math.min(1,(r-.12)/.72)/length
  return {x:x*gain,z:-y*gain,sprint:auto&&r>=(running ? .88 : 1.09)}
}

export function fitFrame(w,h,dpr,limit,scale){
  const ratio=Math.min(dpr,Math.sqrt(limit/(w*h)))*scale
  // Keep the same aspect ratio at the minimum scale in portrait too.
  const even=n=>Math.max(2,Math.round(n*ratio/2)*2)
  return [even(w),even(h)]
}
