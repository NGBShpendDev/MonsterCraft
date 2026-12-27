// A local acceleration structure only. Placements and removals still flow
// through the world's normal validation and save path.
const cell=x=>Math.floor(x/6)
const key=(i,j)=>i*65536+j

export function buildIndex(tileSize){
  const cells=new Map(),decks=new Map(),order=new WeakMap()
  let serial=0
  function bucket(map,id,p,adding){
    let list=map.get(id)
    if(adding){
      if(!list)map.set(id,list=new Set())
      list.add(p)
    }else if(list){
      list.delete(p)
      if(!list.size)map.delete(id)
    }
  }
  function change(p,adding){
    if(adding)order.set(p,++serial)
    else order.delete(p)
    bucket(cells,key(cell(p.x),cell(p.z)),p,adding)
    if(p.k!=='foundation'&&p.k!=='floor')return
    // Register decks in every cell they touch so each ray step needs one lookup.
    const r=tileSize/2
    for(let i=cell(p.x-r);i<=cell(p.x+r);i++)
      for(let j=cell(p.z-r);j<=cell(p.z+r);j++)bucket(decks,key(i,j),p,adding)
  }
  function surface(x,y,z){
    const list=decks.get(key(cell(x),cell(z)))
    if(list)for(const p of list){
      if(!p.piece.cutaway&&Math.abs(x-p.x)<tileSize/2&&Math.abs(z-p.z)<tileSize/2&&y<p.y&&y>p.y-.35)return p
    }
  }
  // Targeting and snap ties must resolve in the same order as the build Map.
  function nearby(x,z,r,out=[],ordered=false){
    out.length=0
    for(let i=cell(x-r);i<=cell(x+r);i++)for(let j=cell(z-r);j<=cell(z+r);j++){
      const list=cells.get(key(i,j))
      if(list)for(const p of list)if(Math.abs(p.x-x)<=r&&Math.abs(p.z-z)<=r)out.push(p)
    }
    if(ordered)out.sort((a,b)=>order.get(a)-order.get(b))
    return out
  }
  return {add:p=>change(p,true),remove:p=>change(p,false),surface,nearby}
}
