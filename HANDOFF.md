# Handoff: plain ape, melee and archery

`main` is the last complete, tested build: the ape still wears a robe and carries a staff, and fights with five schools.
This branch, `melee-and-archery`, replaces that. **It does not run yet**: the ape side is written, the game side still calls the old API.

## What the owner asked for

- The ape should not look like a mage. No hat, robe, armour or staff by default.
- Fighting is mainly melee and archery with crafted weapons: wooden arrows, bows, swords, spears and so on.
- Light magic stays as a small side option.
- Finish it, push it here, and put it on the SwampDock website as a playable game.

## Written on this branch

| File | State |
|---|---|
| `ape/arms.js` | Done and looked at. Models for every weapon, arrow, quiver and hunter's armour. View with `mv2.html?m=club,woodsword,woodbow,arrow,reed:helmet&n=5` |
| `ape/hero.js` | Rewritten, not run. Plain ape. `createHero(load, look)` and `equip({hand, weapon, school, bow, gear, armour, vest})`. `hand` is `melee`, `bow` or `magic` |
| `ape/archer.js` | Written, not run. Solves both arms to the bow and draws the string. Reads `state.bow = {aim, draw, nocked, arrow, pitch}` |
| `ape/hero-motion.js` | Edited, not run. Relaxed weapon carry, two-hand grip, bow stance |
| `ape/styles.js`, `ape/paths.js` | Done, checked in Node. Schools are now `blade`, `spear`, `brawn`, `bow`, `magic`. Each talent is `[name, icon, text, effect]` and `moveFor` applies the effect |
| `ape/technique-motion.js` | Edited, not run. Poses for hurl, flurry, cry, leap and bow shots, plus guards |
| `ape/stylefx.js`, `ape/foley.js`, `ape/weapon-trail.js` | Edited, not run. An action with `plain: true` gets swings, sparks and dust with no magic circles. `bowSound(phase, k)` is new |
| `src/arrows.js` | Written, not run and not yet imported. Flight, sticking, picking up. `loft(a, b, speed)` gives the launch velocity |

## Still to do, in order

1. **`src/items.js`**: replace the staffs in `weapons` with the list below, each with `school`, `power`, `element`, `cost`, `coins`, `at`. Add arrow items (`arrow`, `arrow-bone`, `arrow-iron`, `arrow-fire`, `arrow-venom`) and recipes. Replace robes with vest colours `classic, moss, ember, frost, dusk`. Rename Hood, Robe and Wraps to hunter's gear.
2. **`src/survive.js`**: `fresh()` starts bare-handed with a little wood, fibre and stone. Add `hand, weapon, bow, arrow, showArmour:false`. `G.refresh` calls the new `equip`. Let hand-made weapons skip the bench in `G.forge`. Upgrade v2 saves (below).
3. **`src/combat.js`**:
   - Set the school from hand and weapon. G cycles melee, bow, magic. X guards, or changes arrow with a bow. Right mouse guards in melee and aims otherwise.
   - Build actions with `id: poseOf(school, move)`, `school`, `plain: school !== 'magic'` and `m.color`. Use `move.combo[chain]` for the first move.
   - Read the effect fields: `on, third, reap, reapPow, full, last, each, stun, slow, burn, bare, narrow, around, round, cry, ammo, n, pierce, great, shot`.
   - Hold click to draw (about 0.95 s, faster with `book.sum('bow','draw')`), release to shoot. Power runs from 42% to 100%.
   - Moves with `travel` hit along the path. Two hits of the first move double the next third move.
   - Fists deal 75%. Magic ignores weapon power and deals about 80%. Brawn and `bare` moves ignore shell armour.
4. **`src/player.js`**: pass `bow` in the pose state, raise `P.sight` while drawing, slow down while drawing, and add `leap` to the landing sync beside `dive` and `comet`.
5. **`src/net.js`**: send the new look, send chain and shot target in the `act` packet, and show other players' arrows.
6. **`src/beasts.js`**: `weak:'staff'` on turtle and heron becomes `brawn` and `bow`. `school:'warden'` on reflected shots becomes `brawn`. **`src/growth.js`**: Tempered Staff becomes a weapon skill.
7. **`src/ui.js`, `src/pages.js`, `src/folk.js`**: weapons and arrows in crafting, pack and shops; an armour visibility switch; new glyphs (`blade, spear, axe, fist, bow, throw, rain`); every line that mentions staffs, robes or five schools. The first tip should be to craft a weapon.
8. **Icons**: update `src/icon-order.js` and `src/icon-bake.js`, bake again to `icons/atlas.webp`, and replace the armour icons, which still show robes.
9. **Test**: each weapon, move and talent; old saves; four players; real mouse and keys; 60 fps.
10. Merge to `main`, then put it on SwampDock.

### Weapons (power)

- Brawn: fists 0, club 4, stoneaxe 10, ironaxe 20, stormhammer 34 lightning
- Blade: woodsword 5, boneblade 13, ironsword 20, cleaver 24 poison, broadsword 29, cinderblade 30 fire, judgeblade 44 gloom
- Spear: woodspear 4, stonespear 10, ironspear 20, rimespear 27 ice, tidespear 33 water
- Bow: woodbow 2, longbow 14, vinebow 25 poison, gloombow 36 gloom

Wood and stone weapons are made by hand, iron at a bench, and the named ones need a great beast's trophy. Eight wooden arrows cost 1 wood and 1 fibre, by hand.

### Old saves

Move XP across and give the talent points back: staff to blade, sky to spear, warden to brawn, elements to bow. Weapons: mire to woodsword, ember to cinderblade, frost to rimespear, lotus to boneblade, moth to vinebow, tideglass to tidespear, stormbell to stormhammer, orrery to judgeblade.

## SwampDock

- Static hosting runs the solo game. Four-player worlds need a WebSocket server, so say so on the page or host one.
- Paths must work under a subfolder.
- Do not ship `models/meebits/`. Decide how the townsfolk appear before it goes public.
