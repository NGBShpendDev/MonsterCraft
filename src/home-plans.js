// Shared with room validation. Never reorder a shipped pattern, as save IDs
// are the plan instance followed by the index of its individual piece.
function game(id,name,cost,desc,reach=1.9){
  return {id,name,cost,desc,reach,free:true,cat:'Games',ownIcon:true}
}
export const homeTrim=[
  {id:'oriel',name:'Oriel window',cat:'Walls',cost:{wood:4,resin:2,ore:1},ownIcon:true,desc:'An angled bay window framed in walnut and brass. Replaces one wall panel.'},
  {id:'cupola',name:'Lantern cupola',cat:'Roofs',cost:{wood:5,ore:3,resin:2},ownIcon:true,desc:'A glass lookout lantern with a sweeping copper spire. Caps a roof tile.'},
  {id:'patina',name:'Verdigris ridge',cat:'Roofs',cost:{wood:3,ore:1},ownIcon:true,desc:'A folded copper roof with standing seams and brass gutters. Caps one tile.'},
  {id:'portico',name:'Lantern porch',cat:'Base',cost:{wood:7,fibre:2,resin:1},ownIcon:true,desc:'Snap to the front of a floor. A covered ramp with hanging lanterns and a copper canopy.'}
]
export const games=[
  game('boxing','Boxing ring',{wood:12,fibre:10,hide:3,ore:2},'Step onto the canvas and press E. Spar for 60 seconds against a training partner. Fits a 6 × 6 m floor.',3.1),
  game('frogshow','Frog frenzy',{wood:5,clay:3,petal:2},'A mechanical carnival game. Press E to tap the rising frogs before they vanish. Catch gold for a bonus.'),
  game('springcap','Bounce mushroom',{wood:2,fibre:4,resin:1},'Stand on the cap and press E for a big bounce. Give it headroom in an open hall or garden.',1.1),
  game('heavybag','Heavy bag',{wood:5,ore:3,hide:4,fibre:3},'A hanging leather bag. Press E to practise combinations. Leave the mat and the front of the stand clear.',2.25),
  game('starvault','Pocket galaxy',{ore:2,resin:2,crystal:1},'A brass planetarium. Press E to fill your room with a moving spiral of stars. Press again to put them away.')
]
export function homePlans(t){
  const plan=(id,name,desc,tiles,reach)=>({id,name,cat:'Homes',ownIcon:true,tiles,desc,reach,standoff:Math.max(...tiles.map(t=>Math.hypot(t.x,t.z)))+2.4})
  // Parallel ridges allow extensions in either direction. The manor has an
  // open atrium over the canvas and a stairwell leading to the east gallery.
  function hall(cols,rows,levels,doorX){
    const a=[],w=1.5*cols,d=1.5*rows
    for(let x=1.5-w;x<w;x+=3){
      for(let z=1.5-d;z<d;z+=3){
        const spire=z===d-1.5&&(levels>1?Math.abs(x)===w-1.5:cols>3&&x===doorX)
        a.push(t('foundation',x,z),t(spire?'cupola':'patina',x,z,0,2.8*levels))
        if(levels>1&&x>0&&!(x===7.5&&z===1.5))a.push(t('floor',x,z,0,2.8))
      }
      for(let i=0;i<levels;i++){
        const bay=Math.abs(x)===w-1.5
        a.push(t(x===doorX&&!i?'door':bay?'oriel':i&&x===doorX?'wall':'leaded',x,d,0,i*2.8),
          t(i?'leaded':'window',x,-d,2,i*2.8))
      }
    }
    for(let z=1.5-d;z<d;z+=3)for(const s of [-1,1]){
      const r=s>0?1:3
      for(let i=0;i<levels;i++)a.push(t(i||z>0?'window':'wall',s*w,z,r,i*2.8))
      a.push(t('pediment',s*w,z,r,2.8*levels))
    }
    a.push(t('portico',doorX,d+1.5))
    return a
  }
  const cabin=hall(3,2,1,0)
  cabin.push(t('hearth',-3.87,-1.4,1),t('table',-1.82,-.96),t('sunrug',-1.82,-.96),
    t('bed',2.72,-2.18),t('screen',1,-1.69,1),t('books',4.06,.08,3),t('chest',2.73,-.78),
    t('runner',2.75,.36),t('lamp',1.35,.05),t('sofa',2.7,2.39,2),t('bench',-2.96,2.24,2))
  const club=hall(4,3,1,1.5)
  club.push(t('boxing',-2.62,0),t('bed',3.98,-3.55),t('books',1.47,-4),t('runner',3.7,-2.48),
    t('lamp',5.4,-2.68),t('starvault',1.06,-2.44),t('frogshow',5.35,-.33,3),
    t('sofa',4.08,3.85,2),t('sunrug',3.96,2.74),t('chest',.92,.07),
    t('torch',-5.52,3.88),t('torch',-5.52,-3.88))
  const manor=hall(6,4,2,1.5)
  manor.push(t('boxing',-4.62,0),t('springcap',-1.43,-3.64),t('starvault',-5.46,-4.91),
    t('frogshow',-7,5.31,2),t('sofa',-3.52,5.38,2),t('sunrug',-3.52,4.45),
    t('stairs',7.5,1.5),t('hearth',3,-5.36),t('table',3,-3.15),t('sunrug',3,-3.15),
    t('bench',6.94,-5.3),t('chest',.8,-4.99),t('loom',4.65,5.37,2),t('planter',.59,2.44,1),
    t('bed',2.42,-5.16,0,2.8),t('lamp',.53,-5.3,0,2.8),t('books',4.21,-5.38,0,2.8),
    t('runner',2.88,-4,0,2.8),t('screen',3,-2.7,0,2.8),t('bath',7.28,-4.58,0,2.8),
    t('sofa',2.6,4.99,2,2.8),t('iris',2.6,2.38,0,2.8),t('bonsai',.72,4.85,0,2.8),
    t('half',6,1.5,3,2.8),t('half',7.5,3,0,2.8))
  for(const z of [-4.5,-1.5,1.5,4.5])manor.push(t('half',0,z,3,2.8))
  for(const z of [-3,0,3])manor.push(t('pillar',0,z))
  for(const z of [-5.33,5.33])for(const x of [-8.4,-.67])manor.push(t('torch',x,z))
  // Leave a clear lane from the door to the sleeping alcove and a full
  // camera bay on the audience side of both training stations.
  const gym=hall(5,4,1,0)
  gym.push(t('boxing',-4.17,-1),t('heavybag',3.3,-2.86),t('bed',6.13,-5.2),
    t('screen',4.53,-4.91,1),t('chest',6.1,-3.69),t('lamp',6.87,-4.55),
    t('bath',.84,-5.09),t('bench',-3.32,-5.3),t('torch',-6.97,-4.47),
    t('torch',-.62,-4.47),t('frogshow',6.86,.02,3),t('starvault',-6.63,4.73),
    t('hearth',6.89,3.32,3),t('table',4.21,3.51),t('sunrug',4.21,3.51),
    t('sofa',-3.63,5.35,2),t('books',2.1,5.49,2),t('runner',0,4.42))
  return [
    plan('lanternhouse','Lantern house','9 × 6 m · A private sleeping nook, lit kitchen, workbench and storage. Use the bed to claim home.',cabin,13),
    plan('fightclub','Ringside lodge','12 × 9 m · A complete boxing gym, mechanical frogs, planetarium and furnished sleeping corner.',club,15),
    plan('highmanor','Stargazer manor','18 × 12 m · Two storeys with a gallery suite, bath, workshop, dining room and double-height games hall.',manor,18),
    plan('boxinghall','Copperbell gym','15 × 12 m · Spar in the ring, train on the heavy bag and recover in a private bath. Includes a kitchen, workbench and arcade.',gym,17)
  ]
}
