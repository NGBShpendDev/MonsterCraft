import {size} from './layout.js'
import {span} from './chart.js'

// Transform the actual canvas, so its bounds still describe the whole world for pin placement.
export function createChartView(G,menu){
  let state
  function mount(city){
    const canvas=menu.querySelector('#mapc')
    if(!canvas)return
    if(!menu._open||menu._pg!=='map'||!!city!==state?.city)state={city:!!city,x:0,z:0,zoom:1}
    const width=city?span:size,limit=city?4:6
    const view=document.createElement('section')
    view.className='cartography'
    canvas.before(view)
    view.innerHTML=`<div class="map-window" tabindex="0" aria-label="Map. Arrow keys pan. Plus and minus zoom.">
      <div class="chart-mask"></div></div><div class="map-tools">
      <button data-zoom="out" aria-label="Zoom out">−</button><button data-zoom="reset" title="Show whole map"></button>
      <button data-zoom="in" aria-label="Zoom in">+</button><button data-zoom="me">Find me</button>
      <output>Scroll to zoom · Drag to pan</output></div>`
    const mask=view.querySelector('.chart-mask'),pane=view.firstChild,out=view.querySelector('output')
    mask.append(canvas)
    const clamp=(n,b)=>Math.max(-b,Math.min(b,n))
    function paint(){
      const z=state.zoom,b=(z-1)*.5
      state.x=clamp(state.x,b);state.z=clamp(state.z,b)
      canvas.style.transform=`translate(${state.x*100}%,${state.z*100}%) scale(${z})`
      view.querySelector('[data-zoom="reset"]').textContent=Math.round(z*100)+'%'
      view.querySelector('[data-zoom="out"]').disabled=z<=1
      view.querySelector('[data-zoom="in"]').disabled=z>=limit
      view.querySelector('[data-zoom="me"]').disabled=Math.max(Math.abs(G.p.x),Math.abs(G.p.z))>width/2
    }
    function zoom(n,x=0,y=0){
      const old=state.zoom
      state.zoom=Math.min(limit,Math.max(1,n))
      state.x=x+(state.x-x)*state.zoom/old
      state.z=y+(state.z-y)*state.zoom/old
      paint()
    }
    function adjust(k){
      if(k==='me'){state.zoom=city?2:3;state.x=-G.p.x*state.zoom/width;state.z=-G.p.z*state.zoom/width;paint()}
      else zoom(k==='reset'?1:state.zoom*(k==='in'?Math.SQRT2:1/Math.SQRT2))
    }
    view.addEventListener('click',e=>{if(e.target.dataset.zoom)adjust(e.target.dataset.zoom)})
    pane.onkeydown=e=>{
      const k=e.key
      if(k==='+'||k==='=')adjust('in')
      else if(k==='-')adjust('out')
      else if(k==='0')adjust('reset')
      else if(k.startsWith('Arrow')){
        state.x+=k==='ArrowLeft'?.12:k==='ArrowRight'?-.12:0
        state.z+=k==='ArrowUp'?.12:k==='ArrowDown'?-.12:0
        paint()
      }else return
      e.preventDefault();e.stopPropagation()
    }
    mask.addEventListener('wheel',e=>{
      e.preventDefault()
      const r=mask.getBoundingClientRect()
      zoom(state.zoom*(e.deltaY<0?1.2:1/1.2),(e.clientX-r.left)/r.width-.5,(e.clientY-r.top)/r.height-.5)
    },{passive:false})
    let start,moved=false
    canvas.onpointerdown=e=>{
      if(e.button!==0)return
      moved=false
      start={x:e.clientX,y:e.clientY,a:state.x,b:state.z}
      canvas.setPointerCapture(e.pointerId)
    }
    canvas.onlostpointercapture=()=>{start=null;mask.classList.remove('panning')}
    canvas.addEventListener('click',e=>{if(moved){e.stopPropagation();moved=false}})
    canvas.onpointermove=e=>{
      if(start){
        const dx=e.clientX-start.x,dy=e.clientY-start.y
        if(Math.hypot(dx,dy)>4){
          moved=true
          mask.classList.add('panning')
          state.x=start.a+dx/mask.clientWidth
          state.z=start.b+dy/mask.clientHeight
          paint()
        }
      }
      const r=canvas.getBoundingClientRect()
      const dx=((e.clientX-r.left)/r.width-.5)*width-G.p.x
      const dz=((e.clientY-r.top)/r.height-.5)*width-G.p.z
      const dir=['N','NE','E','SE','S','SW','W','NW'][(Math.round(Math.atan2(dx,-dz)*4/Math.PI)+8)%8]
      out.textContent=Math.round(Math.hypot(dx,dz))+' m · '+dir
    }
    canvas.onpointerleave=()=>out.textContent='Scroll to zoom · Drag to pan'
    paint()
  }
  return {mount}
}
