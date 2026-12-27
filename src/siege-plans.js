// Permanent modular works. Use ordinary parts, so founders can move the
// equipment and other players can operate it with familiar controls.
export function fortPlans(t){
  const gatehouse=[],battery=[],citadel=[]
  for(const x of [-3,0,3]){
    gatehouse.push(t('foundation',x),t('floor',x,0,0,2.8),
      t(x?'stonewall':'gate',x,1.5),t('parapet',x,1.5,0,2.8))
    for(const z of [-4.5,-1.5,1.5,4.5])citadel.push(t('foundation',x,z))
    citadel.push(t(x?'stonewall':'gate',x,6),t('stonewall',x,-6,2),t('floor',x,-4.5,0,2.8),t('parapet',x,-6,2,2.8))
  }
  gatehouse.push(t('stairs',-3,-3,2),t('foundation',-3,-3),t('foundation',3,-3),t('spikes',3,-4.5,2),
    t('ballista',0,-.09,0,2.8),t('quiver',3.57,-.77,3,2.8),t('wardrum',2.9,-.12))
  // Rear stairs reach the deck without crossing the parapet.
  for(const s of [-1,1]){
    gatehouse.push(t('bastion',s*4.5,1.5,s>0?0:3))
    for(const z of [-4.5,-1.5,1.5,4.5])citadel.push(t('stonewall',s*4.5,z,s>0?1:3))
    citadel.push(t('bastion',s*4.5,-6,s>0?1:2),t('bastion',s*4.5,6,s>0?0:3),
      t('ballista',s*2.8,-4.4,2,2.8),t('stonewall',s*3,3),t('torch',s*1.28,5.48),t('spikes',s*3,4.48))
    for(const z of [-1.5,1.5]){
      battery.push(t('foundation',s*1.5,z),t('half',s*3,z,1))
    }
    battery.push(t('parapet',s*1.5,3),t('ballista',s*1.5,1.34),t('torch',s*2.53,2.52))
  }
  battery.push(t('quiver',-2.19,-2.2,1),t('chest',2.14,-2.18),t('bench',0,-2.32))
  citadel.push(t('gate',0,3),t('standard'),t('stairs',-3,-1.5),t('quiver',0,-5.3,0,2.8),
    t('wardrum',3,-1.7),t('chest',-3.5,1.38,1),t('runner',0,1.58),t('banner',3.7,1.84))
  return [
    {id:'barbican',name:'Reed gatehouse',desc:'9 × 6 m · A gate and two towers, with stairs to a bolt platform. Sound the drum below.',tiles:gatehouse},
    {id:'battery',name:'Twin battery',desc:'6 × 6 m · Two ballistas, a workbench, a chest and an arrow rack for a firing line.',tiles:battery},
    {id:'citadel',name:'Tide citadel',desc:'9 × 12 m · Two gates and a spike court guard the standard. Use the rear stairs for twin ballistas.',tiles:citadel}
  ].map(p=>({...p,cat:'Plans',ownIcon:true}))
}
