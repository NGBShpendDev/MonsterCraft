// Keyboard, mouse and gamepad become one set of named actions.
import {stick,standardPad} from '../ape/gamepad.js'
export const keymap={KeyW:'forward',ArrowUp:'forward',KeyS:'back',ArrowDown:'back',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'jump',ShiftLeft:'sprint',ShiftRight:'sprint',KeyC:'low',KeyQ:'dodge',KeyE:'use',KeyF:'vine',KeyX:'guard',KeyR:'quick',KeyV:'eat',Tab:'lock',KeyB:'build',KeyI:'bag',KeyJ:'craft',KeyK:'skills',KeyM:'map',KeyL:'hunts',KeyH:'help',KeyG:'school',KeyT:'tame',KeyY:'whistle',KeyU:'ride',KeyO:'beasts',KeyP:'town',KeyN:'ping',Digit1:'m1',Digit2:'m2',Digit3:'m3',Digit4:'m4',Digit5:'ult',KeyZ:'ult',Enter:'chat',Escape:'menu',Backquote:'stats'}
const padmap=['jump','dodge','use','m1','guard','lock','low','light','map','menu','sprint','school','m2','m4','bag','m3']
export function createInput(canvas){
  const held=new Set(),pressed=new Set(),released=new Set()
  const I={held,pressed,released,dx:0,dy:0,wheel:0,x:0,z:0,locked:false,enabled:true,pad:false,sensitivity:1,invert:false,
    down:a=>held.has(a),hit:a=>pressed.has(a),up:a=>released.has(a),
    end(){pressed.clear();released.clear();I.dx=I.dy=I.wheel=0},clear(){held.clear();I.end();I.x=I.z=0;I.drag=false},
    grab(){if(!I.pad&&canvas.requestPointerLock&&!document.pointerLockElement)canvas.requestPointerLock()?.catch?.(()=>{})},free(){if(document.pointerLockElement)document.exitPointerLock()}}
  const press=a=>{if(!held.has(a))pressed.add(a);held.add(a)},lift=a=>{if(held.delete(a))released.add(a)}
  addEventListener('keydown',e=>{
    if(I.menuOpen?.())return
    if(/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName))return
    // Keep normal keyboard navigation while a menu owns the pointer.
    if(e.code==='Tab'&&document.querySelector('#title:not([hidden]),#dead:not([hidden])'))return
    if(e.target.closest?.('button,a')&&['Space','Enter'].includes(e.code))return
    const a=keymap[e.code];if(!a)return
    if(e.code==='Tab'||e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()
    if(e.repeat||e.metaKey||e.ctrlKey)return
    I.pad=false;press(a)})
  addEventListener('keyup',e=>{const a=keymap[e.code];if(a)lift(a)})
  addEventListener('blur',()=>I.clear())
  document.addEventListener('pointerlockchange',()=>{I.locked=!!document.pointerLockElement;if(!I.locked){held.delete('light');held.delete('aim');I.onfree?.()}})
  canvas.addEventListener('mousedown',e=>{if(!I.enabled)return;if(!I.locked){I.grab();if(I.everLocked!==false&&!I.drag){I.drag=true}}
    press(e.button===2?'aim':e.button===1?'lock':'light')})
  addEventListener('mouseup',e=>{I.drag=false;lift(e.button===2?'aim':e.button===1?'lock':'light')})
  addEventListener('mousemove',e=>{if(I.locked||I.drag){I.dx+=Math.max(-120,Math.min(120,e.movementX));I.dy+=Math.max(-120,Math.min(120,e.movementY))}})
  canvas.addEventListener('wheel',e=>{I.wheel+=Math.sign(e.deltaY);e.preventDefault()},{passive:false})
  canvas.addEventListener('contextmenu',e=>e.preventDefault())
  let before=0
  I.poll=dt=>{
    I.x=(held.has('right')?1:0)-(held.has('left')?1:0);I.z=(held.has('forward')?1:0)-(held.has('back')?1:0)
    const p=[...(navigator.getGamepads?.()||[])].find(standardPad);if(!p){return}
    const [x,y]=stick(p.axes[0],p.axes[1]),[a,b]=stick(p.axes[2],p.axes[3])
    if(x||y||a||b)I.pad=true
    if(x||y){I.x=x;I.z=-y}
    I.dx+=a*dt*900;I.dy+=b*dt*620
    let bits=0;for(let i=0;i<16;i++){const on=p.buttons[i].pressed||p.buttons[i].value>.4;if(on)bits|=1<<i;const was=before>>i&1;if(on&&!was){I.pad=true;press(padmap[i])}else if(!on&&was)lift(padmap[i])}
    before=bits
  }
  return I
}
