// Spawn weights change with weather, shore and time, but even rare fish
// are available without waiting for a particular clock or learning a perk.
export const species=[
  ['Mudfish','cfa777',31,0,'Reed beds',1],
  ['Glass perch','79e6db',25,1,'Jungle shade',.92],
  ['Coral dart','ff957c',22,2,'Mangrove roots',.92],
  ['Crown carp','f7c45c',63,3,'Highland streams',.81],
  ['Sable barb','b99ae9',42,4,'Fen pools',.83],
  ['Rain skipper','6eaeea',35,-1,'Rain showers',.45],
  ['Sunscale','fff290',76,-1,'Daylight',.28],
  ['Moon ribbon','a1ffde',98,-1,'After dusk',.23]
]
export const sites=[
  [162,90,'Ferryman’s toll','A copper token stamped with the first crossing.'],
  [-613,-73,'Amber lens','A bead of sap holds a wing from the old canopy.'],
  [-667,-480,'Briar key','Its teeth follow the ridgeline above the cove.'],
  [602,-549,'Storm dial','The needle still turns toward the next storm.'],
  [678,332,'Coral flute','The holes sing when the tide comes in.'],
  [-289,680,'Lantern wick','A thread of cold fire from the southern watch.']
].map(([x,z,name,lore],i)=>({x,z,name,lore,id:'salvage-'+i}))

export function fishAt(b,rain,night,lure,roll){
  const weights=species.map((s,i)=>{
    const rarity=lure&&i>=5?2:1
    const habitat=i===5?(rain?6:1):i===6?(!night?3:1):i===7?(night?5:1):(s[3]===b?5:1)
    return s[5]*habitat*rarity
  })
  let pick=roll*weights.reduce((a,n)=>a+n,0)
  return Math.max(0,weights.findIndex(n=>(pick-=n)<0))
}

// Feed in elapsed time rather than a frame count. Shorter darts pull
// more frequently while a larger fish can take longer to tire.
export function reelStep(f,dt,held,braided){
  const size=species[f.kind][2]
  const surge=f.t%(2.1+size*.008)>1.22+size*.005
  f.strain=Math.max(0,f.strain+dt*(held?(surge?.93:.28)*(braided?.7:1):-.8))
  f.progress=Math.min(1,f.progress+dt*(held?surge?.06:.35:0))
  f.surge=surge
  if(f.strain>=1||f.t>14)return 'miss'
  if(f.progress>=1)return 'land'
  return {label:(surge||f.strain>.75?'Release':'Hold')+' · Strain '+Math.round(f.strain*100)+'%',meter:f.progress}
}
