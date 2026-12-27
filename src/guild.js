// An addition to the piece catalogue. Keep plan names and tile ordering
// stable. A placed plan expands into ordinary independently editable pieces.
const piece=(id,name,cat,cost,desc,free=true)=>({id,name,cat,cost,desc,free})
export const guild=[
  piece('leaded','Sunburst window','Walls',{wood:3,resin:2,ore:1},'Amber panes, a brass sun and a carved transom. A closed wall that lets light through.',false),
  piece('hearth','Stone hearth','Living',{stone:8,clay:3,wood:2},'Cook under a copper hood. Use E to open the campfire recipes.'),
  piece('bath','Spring basin','Living',{stone:5,clay:3,petal:2},'Bathe with one Bogmint to cure ailments and recover health. Comfort improves healing.'),
  piece('loom','Weaving loom','Living',{wood:6,fibre:4},'Weave six swamp fibres and one lantern petal into silk with E.'),
  piece('sofa','Velvet settle','Decor',{wood:4,hide:2,fibre:3},'A carved bench with tufted cushions and embroidered pillows.'),
  piece('iris','Iris fountain','Decor',{stone:5,petal:2,clay:2},'Three tiers of luminous blue glaze and an illuminated lotus.'),
  piece('bonsai','Garden cypress','Decor',{clay:2,herb:2,wood:1},'An evergreen grown in a banded ceramic bowl.'),
  piece('clockcase','Moon clock','Decor',{wood:3,ore:1,resin:1},'A moonlit dial in a tall carved case. Adds warmth to a study.'),
  piece('quiver','Fletcher’s rack','Castle',{wood:4,fibre:2},'Use E with one timber and one fibre to fletch twelve wooden arrows beside your defenses.'),
  piece('wardrum','Thunder drum','Castle',{wood:5,hide:2,bone:2},'Host only during a siege. Stun and wound raiders within 12 m. Each beat costs one resin.'),
  piece('nightfire','Ember beacon','Castle',{stone:5,ore:2,crystal:1},'Start Nightwatch with E. Three elite waves, more brutes and a higher bounty.')
]
export function guildPlans(t){
  const hall=[],garden=[],battery=[]
  for(const x of [-1.5,1.5]){
    for(const z of [-1.5,1.5]){
      hall.push(t('foundation',x,z),t('roof',x,z,z>0?0:2,2.8),t(z>0&&x<0?'door':'leaded',x,Math.sign(z)*3,z>0?0:2))
      battery.push(t('foundation',x,z),t('stonewall',Math.sign(x)*3,z,x>0?1:3))
    }
    hall.push(t('wall',x*2,1.5,1),t('wall',x*2,-1.5,1),t('gable',x*2,0,1,2.8))
    garden.push(t('foundation',x),t('leaded',x,-1.5,2),t('ridge',x,0,0,2.8),t('pediment',x*2,0,1,2.8),t('half',x*2,0,1))
    battery.push(t('stonewall',x,-3,2),t('floor',x,-1.5,0,2.8),t('parapet',x,-3,2,2.8),t('bastion',x*2,-3,x>0?1:2))
  }
  hall.push(t('hearth',-2.36,-1.73,1),t('table',-.22,-.70,1),t('sunrug',-.22,-.70,1),t('sofa',1.45,2.36,2),t('clockcase',2.47,-2.36,3),t('books',-2.61,1.13,1),t('lamp',.14,2.47))
  garden.push(t('loom',-2.03,-.58),t('bath',1.99,-.46),t('planter',0,-.92),t('bonsai',2.42,.93),t('lily',-2.46,.97),t('runner',0,.63))
  battery.push(t('gate',1.5,3),t('stonewall',-1.5,3),t('stairs',-1.5,1.5),t('ballista',.98,-1.5,2,2.8),t('quiver',-1.62,-2.36,0,2.8),t('wardrum',2.37,-1.67),t('nightfire',.84,-.65))
  return [
    {id:'feast',name:'Banquet hall',cat:'Plans',tiles:hall,desc:'6 × 6 m · A covered dining room with stained glass, a working hearth and seating.'},
    {id:'bower',name:'Silk garden',cat:'Plans',tiles:garden,desc:'6 × 3 m · Weave silk, tend herbs and bathe beside a sheltered garden.'},
    {id:'outpost',name:'Ember redoubt',cat:'Plans',tiles:battery,desc:'6 × 6 m · A siege outpost with a raised ballista, ammunition rack, drum and elite beacon.'}
  ]
}
