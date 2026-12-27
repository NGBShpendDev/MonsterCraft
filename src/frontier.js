// Points on the high trail. Shared by the terrain baker, charts and world.
// Directions use the game grid, with -Z pointing north.
export const heart=1536
export const extent=3584
export const passes=[
  ['cloudbreak','Cloudbreak Ridge',  68,-1360,68,3,0x395b79],
  ['amber','Amber Steps',1080,-1100,38,3,0xb55c31],
  ['glasswater','Glasswater Marsh',1384, -144,1.7,2,0x197869],
  ['tern','Tern Cay',1152,1056,3.6,2,0x347996],
  ['firefly','Firefly Sound',-214,1368,2.1,0,0xad7530],
  ['blackroot','Blackroot Hollow',-1130,1108,4,4,0x6c4479],
  ['fernveil','Fernveil Basin',-1376,46,12,1,0x268365],
  ['giantbough','Giantbough Rise',-1120,-1112,50,1,0x8c4148]
].map(([id,name,x,z,y,biome,colour],i)=>({id,name,x,z,y,biome,colour,i,r:19,icon:'pin'}))
export function nearestPass(x,z){
  let best,dist=Infinity
  for(const p of passes){
    const d=(p.x-x)**2+(p.z-z)**2
    if(d<dist){best=p;dist=d}
  }
  return best
}
export function region(x,z){
  return Math.max(Math.abs(x),Math.abs(z))>760?nearestPass(x,z):null
}
// A continuous outer circuit with eight spurs from the old island.
export const trails=[
  [[-225,-643],[-268,-803],[-167,-1064],[105,-1244],0],
  [[473,-554],[535,-603],[654,-785],[865,-871],1],
  [[616,-104],[832,-76],[970,-237],[1209,-225],2],
  [[360,430],[450,540],[684,748],[803,933],[1040,965],3],
  [[-306,465],[-345,553],[-390,761],[-382,1017],[-242,1144],4],
  [[-533,355],[-516,506],[-766,746],[-958,842],5],
  [[-609,-104],[-754,-65],[-906,21],[-1120,-75],6],
  [[-514,-467],[-576,-536],[-738,-718],[-971,-802],7],
  [0,[388,-1280],[632,-1390],[878,-1170],1,[1160,-850],[1299,-734],[1266,-513],2,
    [1240,180],[1338,420],[1180,752],3,[840,1167],[676,1345],[354,1302],[99,1414],4,
    [-556,1274],[-735,1370],[-881,1206],5,[-1226,853],[-1409,683],[-1300,390],6,
    [-1305,-233],[-1388,-485],[-1160,-780],7,[-838,-1270],[-559,-1229],[-342,-1393],0]
].map(line=>line.map(p=>Number.isInteger(p)?[passes[p].x,passes[p].z]:p))

// Individual drainage basins open into the sea. Shoals are crossed by the high trail.
export const channels=[
  [18,[[-70,706],[66,901],[-80,1070],[155,1290],[88,1530],[215,1800]]],
  [21,[[700,170],[945,241],[1190,112],[1470,246],[1800,131]]],
  [15,[[-711,90],[-910,193],[-1170,124],[-1436,262],[-1800,158]]],
  [13,[[535,1351],[596,1032],[791,741],[676,538],[845,349],[945,241]]],
  [19,[[-1540,284],[-1250,492],[-949,613],[-800,891],[-601,1106],[-771,1600],[-880,1800]]],
  [12,[[1483,-997],[1356,-620],[1421,-406],[1596,-307],[1800,-382]]]
]

// The road builder and scenery clearance use exactly the same spline.
export function samples(points){
  const out=[]
  for(let i=1;i<points.length;i++){
    const a=points[i-2]||points[i-1],b=points[i-1],c=points[i],d=points[i+1]||c
    const count=Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1]))
    for(let j=0;j<count;j++){
      const t=j/count
      out.push(b.map((v,k)=>v+.5*t*((c[k]-a[k])+t*(2*a[k]-5*v+4*c[k]-d[k]+t*(3*(v-c[k])+d[k]-a[k])))))
    }
  }
  out.push(points.at(-1))
  return out
}
