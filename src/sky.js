// A roost gives each species a reliable first encounter as well as the
// regional spawns. Only the room authority creates its occupants.
export const skies={
  moth:{alias:'Moonveil Moth',color:0xffae76,ink:'#ffca92',pet:'Lumen',verb:'Hover',beat:2.15,bank:.56,
    x:-74,z:301,home:'West of camp on the Mossmere road',
    note:'Throw Sweet Bait before it flees. Hold F to stop and hover. Steer sideways while hovering.',
    power:'Hold F to hover and strafe. Dew heals you and your companions.'},
  ray:{alias:'Tide Ray',color:0x4fffe5,ink:'#85f8eb',pet:'Ripple',verb:'Skim',beat:.65,bank:.78,
    x:489,z:318,home:'Southeast of Reedhollow in the shallows',
    note:'Wound it, then offer Spirit Bait. Fly low over water and hold F to fill the surge meter.',
    power:'Hold F low over water to skim. Press Space with surge to vault up. Undertow slows enemies.'},
  cinder:{alias:'Cinder',drake:'cinder',color:0xc4ff74,ink:'#d1ff87',pet:'Cinder',verb:'Brake',bank:1.17,
    x:-522,z:345,home:'Southwest of Mossmere on the flats',
    note:'Wound it, then offer Meat Bait. Hold F in fast flight to brake and store momentum. Release F to spring forward.',
    power:'Brake with F at speed, then release to surge. Thunderclap pushes enemies away.'},
  frost:{alias:'Ice Drake',drake:'ice',color:0x89deff,ink:'#a4efff',pet:'Rime',verb:'Updraft',bank:.77,
    x:134,z:-584,home:'North of Highstone below the summit',
    note:'Wound it, then offer Spirit Bait. Glide forward to gather frost. Hold F to ride an updraft.',
    power:'Gliding builds frost. F spends it to climb without stamina. Hail slows enemies.'},
  umbra:{alias:'Dark Drake',drake:'dark',color:0x27faaa,ink:'#7cffc7',pet:'Umbra',verb:'Slip',bank:1.26,
    x:-449,z:-332,home:"West of Canopy’s Rest among the trees",
    note:'Wound it, then offer Spirit Bait. Tap F with a direction to dart while facing your target.',
    power:'Tap F with a direction to slip past enemies. Nightfall slows a group at the target.'},
  wyvern:{alias:'Fire Drake',drake:'fire',color:0xff6520,ink:'#ff9e71',pet:'Kiln',verb:'Ignite',beat:.86,bank:1.12,
    x:73,z:-394,home:'South of Highstone along the ridge',
    note:'Wound it, then offer Meat Bait. A steep dive builds heat. Hold F to spend it in a burst of speed.',
    power:'Hold C to store heat, then hold F to ignite. Fire bolts burn targets over time.'}
}
export function skySpecies(A){
  return {
    moth:{sky:true,name:skies.moth.alias,h:2.07,r:.93,hp:92,speed:6.7,walk:1.55,flee:true,loot:'moth',xp:21,
      moves:[A('glimmer','bolt',10,.39,[0,16],{n:1,elem:'gloom',v:21,c:0xffcf80}),
        A('pollen','rain',14,.7,[3,21],{n:5,reach:2.6,elem:'gloom',c:0xffbc7a,cd:5}),
        A('dew','ring',0,.55,[0,0],{heal:true,reach:5,c:0x77ffba,cd:16})]},
    ray:{sky:true,name:skies.ray.alias,h:2.51,r:1.25,hp:165,speed:5.8,walk:1.4,keep:5,loot:'ray',xp:32,
      moves:[A('jet','bolt',15,.59,[1,20],{n:1,v:26,elem:'water',c:0x4ef5ff}),
        A('undertow','rain',16,.86,[5,21],{reach:3.3,n:5,elem:'water',slow:3,c:0x36f3dc,cd:6}),
        A('swell','ring',20,.72,[0,6],{reach:6.6,kb:12,elem:'water',c:0x4cceff,cd:7})]},
    cinder:{sky:true,name:skies.cinder.alias,h:2.68,r:1.19,hp:183,speed:7.6,walk:2.2,loot:'cinder',xp:38,
      moves:[A('spark','bolt',16,.48,[2,20],{v:29,elem:'lightning',c:0xcaff69}),
        A('fork','bolt',12,.77,[3,18],{v:25,n:5,spread:.82,elem:'lightning',c:0xcaff69,cd:5}),
        A('thunderclap','ring',22,.62,[0,6],{reach:6.4,kb:14,elem:'wind',c:0xcaff69,cd:7})]},
    frost:{sky:true,name:skies.frost.alias,h:3.54,r:1.28,hp:257,speed:5.9,walk:1.86,loot:'frost',xp:56,weak:'fire',
      moves:[A('rime','bolt',14,.52,[2,20],{v:24,slow:1,elem:'water',c:0xb5f3ff}),
        A('hail','rain',16,.94,[4,24],{reach:3,n:8,slow:4,elem:'water',c:0x83d5ff,cd:8}),
        A('frostbite','cone',26,.8,[0,7],{reach:7.5,arc:1.5,slow:5,elem:'water',c:0xc0fbff,cd:6})]},
    umbra:{sky:true,name:skies.umbra.alias,h:3.46,r:1.29,hp:228,speed:6.5,walk:1.8,loot:'umbra',xp:61,
      moves:[A('wisp','bolt',20,.67,[2,21],{v:23,elem:'gloom',c:0x55ffad}),
        A('nightfall','circle',29,.97,[4,18],{reach:5.5,targeted:true,slow:4,elem:'gloom',c:0x46ffc2,cd:7}),
        A('hex','bolt',12,.72,[1,14],{n:7,v:26,spread:1.42,elem:'gloom',c:0x85ffdf,cd:5})]},
    wyvern:{sky:true,name:skies.wyvern.alias,h:3.22,r:1.24,hp:236,speed:6.8,walk:2.1,loot:'wyvern',xp:48,weak:'bow',
      moves:[A('cinder','bolt',17,.65,[3,22],{n:1,v:28,elem:'fire',burn:3,c:0xff631c}),
        A('inferno','rain',21,1.12,[7,25],{n:6,reach:2.8,elem:'fire',c:0xff5420,cd:8}),
        A('fangs','cone',29,.58,[0,5],{reach:5.6,arc:1.7,elem:'fire',c:0xffa02f,cd:4})]}
  }
}
export const skyTames=Object.fromEntries(Object.entries({
  moth:{role:'runner',mastery:1,diet:'sweet',shy:1,ride:6.5,hp:164,dmg:.87},
  ray:{role:'guardian',mastery:3,diet:'spirit',swim:1,ride:8.4,hp:238,dmg:.79},
  cinder:{role:'skirmisher',mastery:4,diet:'meat',ride:9.5,hp:206,dmg:.8},
  frost:{role:'guardian',mastery:7,diet:'spirit',ride:8.3,hp:314,dmg:.72},
  umbra:{role:'caster',mastery:9,diet:'spirit',ride:8.9,hp:263,dmg:.74},
  wyvern:{role:'striker',mastery:6,diet:'meat',ride:9.2,hp:285,dmg:.74}
}).map(([kind,t])=>[kind,{...t,scale:1,seat:.61,back:kind==='moth'?-.135:0,fly:1,home:skies[kind].home,note:skies[kind].note}]))
