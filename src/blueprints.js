// Plans are sent by name and anchor. The server and all players expand the
// same versioned pattern into ordinary pieces that can be edited afterwards.
import {games,homePlans,homeTrim} from './home-plans.js'
import {fortPlans} from './siege-plans.js'
import {guild,guildPlans} from './guild.js'
export const extras=[
  {id:'runner',name:'Reed runner',cat:'Decor',free:1,cost:{fibre:3},desc:'A turquoise woven rug. Furniture can stand on top.'},
  {id:'sunrug',name:'Sun carpet',cat:'Decor',free:1,cost:{fibre:3,petal:1},desc:'A saffron and red carpet with a stepped diamond border.'},
  {id:'books',name:'Map shelf',cat:'Decor',free:1,cost:{wood:4,fibre:2},desc:'Bound journals, rolled maps and a brass lantern.'},
  {id:'lily',name:'Lantern lily',cat:'Decor',free:1,cost:{clay:1,petal:2},desc:'A pot of luminous marsh flowers.'},
  {id:'lamp',name:'Reed lamp',cat:'Decor',free:1,cost:{wood:1,resin:1,fibre:1},desc:'A shaded light for a reading corner or path.'},
  {id:'screen',name:'Silk screen',cat:'Decor',free:1,cost:{wood:2,fibre:2,silk:1},desc:'A folding divider for a private sleeping alcove.'},
  {id:'bastion',name:'Ward tower',cat:'Castle',cost:{stone:7,wood:2,fibre:1},desc:'A lantern tower with a firing platform. Snaps to foundation corners and stands on open ground.'},
  {id:'gate',name:'Portcullis',cat:'Castle',cost:{stone:6,wood:3,ore:1},desc:'Press E to lift or lower the iron grille. Stops raiders and missiles.'},
  {id:'parapet',name:'Battlements',cat:'Castle',cost:{stone:4},desc:'Fire between the high merlons. Snaps to floors and wall tops.'},
  {id:'ballista',name:'Ballista',cat:'Castle',free:1,cost:{wood:8,ore:2,fibre:4},desc:'Press E to fire two basic arrows as one heavy bolt at the nearest visible hostile within 32 m. In a raid, the host can use Shift+E to guard for three shots.'},
  {id:'standard',name:'War standard',cat:'Castle',free:1,cost:{wood:3,fibre:4},desc:'Host a three-wave Castle Wars siege with E. Protect the standard to earn coins and XP.'}
]
const tile=(k,x=0,z=0,r=0,y=0)=>({k,x,z,r,y})
const cottage=[
  tile('foundation'),tile('door',0,1.5),tile('window',1.5,0,1),tile('wall',0,-1.5,2),tile('wall',-1.5,0,3),
  tile('ridge',0,0,1,2.8),tile('pediment',0,1.5,0,2.8),tile('pediment',0,-1.5,2,2.8),
  tile('bed',0,-.79),tile('runner',0,.48),tile('lamp',-1.04,.92)
]
const workshop=[
  ...[-1.5,1.5].flatMap(x=>[tile('foundation',x),tile('window',x,-1.5,2),tile('ridge',x,0,0,2.8)]),
  ...[-1,1].flatMap(s=>[tile('wall',3*s,0,s<0?3:1),tile('pediment',3*s,0,s<0?3:1,2.8)]),
  tile('bench',-1.65,-.79),tile('chest',.5,-.8),tile('planter',2,-.79),tile('lamp',-2.6,1)
]
const court=[]
for(const x of [-3,0,3]){
  for(const z of [-3,0,3])court.push(tile('foundation',x,z))
  court.push(tile('floor',x,-3,0,2.8),tile('parapet',x,-4.5,2,2.8))
  for(const [a,b,r] of [[x,4.5,0],[4.5,x,1],[x,-4.5,2],[-4.5,x,3]])
    court.push(tile(r===0&&!x?'gate':'stonewall',a,b,r))
}
court.push(tile('parapet',-4.5,-3,3,2.8),tile('parapet',4.5,-3,1,2.8),
  tile('stairs',-3),tile('standard'),tile('ballista',2.39,-3.1,2,2.8),tile('torch',-1.86,3.9),tile('torch',1.86,3.9))
extras.push({id:'pediment',name:'Low gable',cat:'Roofs',cost:{wood:1},desc:'Closes the triangular end of a single ridge roof.'})
for(const [x,z,r] of [[4.5,4.5,0],[-4.5,4.5,3],[4.5,-4.5,1],[-4.5,-4.5,2]])court.push(tile('bastion',x,z,r))
extras.push(...guild,...games,...homeTrim)
export const plans=[
  {id:'cottage',name:'Reed cottage',cat:'Plans',tiles:cottage,desc:'3 × 3 m · A furnished cabin with a bed, lamp, rug and window.'},
  {id:'workshop',name:'Craft shed',cat:'Plans',tiles:workshop,desc:'6 × 3 m · An open workshop with a bench, chest and herb planter.'},
  {id:'court',name:'Marsh keep',cat:'Plans',tiles:court,desc:'9 × 9 m · Four towers, a gate, a ballista and a war standard. Bring arrows.'},
  ...guildPlans(tile),...fortPlans(tile),...homePlans(tile)
]
export function expand(plan,{x,y,z,r,id}){
  const c=[1,0,-1,0][r],s=[0,1,0,-1][r],fix=n=>+n.toFixed(2)
  return plan.tiles.map((p,i)=>({id:id+'-'+i,k:p.k,x:fix(x+p.x*c+p.z*s),z:fix(z-p.x*s+p.z*c),y:fix(y+p.y),r:(r+p.r)%4}))
}
export function materials(p,rank,lookup){
  const bill={}
  for(const part of p.tiles||[{k:p.id}]){
    for(const [k,n] of Object.entries(lookup.get(part.k).cost))
      bill[k]=(bill[k]||0)+Math.max(1,Math.ceil(n*(1-.15*rank)))
  }
  return bill
}
