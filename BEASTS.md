# Monsters, taming and riding

[Fly Stormwing](http://127.0.0.1:4310/?solo&clean&stormwing) · [Tame a golden stag](http://127.0.0.1:4310/?solo&clean&taming)

These practice worlds run on the local game server. They start fresh on each visit. Open the [title screen](http://127.0.0.1:4310/) to return to your saved game.

## Ten changes to try

1. **Watch a beast before it spots you.** Breathing, glances, head turns and shifts in balance continue between actions. Animals turn into their new heading and follow the slope under them.
2. **Compare how creatures move.** Stags change their stride as they accelerate. Crabs place their legs in sequence. The small gator now has a jointed spine, limbs and a flexible tail for swimming. Spiders, toads and long-necked creatures have distinct reactions to movement and feeding.
3. **Read the next attack.** Beasts draw back before a strike, follow through and recover. Changes in posture also signal a hit, feeding or unease during taming.
4. **Plan a tame in the field guide.** Press O, choose a known species and select Track for taming. The compass points to nearby sightings. The guide shows the required bait, ingredients on hand and a recipe shortcut.
5. **Earn trust by reading the animal.** Throw bait with T. Move close and hold E on green. Release at the bell, then wait for the next green cue. The trust ring, countdown, text and icon show what to do. Well-timed releases improve the new bond.
6. **Keep the pack from spoiling a tame.** Your companions spare marked and baited animals, even during follow-up hits. Another tap of T during a throw cannot spend more bait. Lost targets clear the interaction.
7. **Manage a companion from the stable.** Check food and petting timers, bond progress and saddle ingredients. Preview a run, strike or flight, then mount directly from the same screen.
8. **Ride with the animal.** Each saddle follows a point fitted to the creature’s back. The rider vaults into place, keeps their hands on the grips and shifts their weight through strides, turns, wingbeats and touchdown. Other players see the attached rider too.
9. **Fly with momentum.** Stormwing shares the skies with six tameable mounts. Hold W and Space to climb, release Space to glide, use F to coast, Shift for speed and C to dive. The wings flex from shoulder to tip, the legs trail back and the body flares near the ground. Press U after landing.
10. **Read speed and contact.** Wingtip trails follow the feathers. Footsteps and downwash raise dust or disturb the water. The camera follows the climb and dive while foliage clears the view. The flight display shows height above ground and horizontal speed. Reduced motion disables the trails and extra flight pitch.

## Six mounts from Mudtopia

Select any flyer under **O → Field guide** and choose **Track for taming**. The compass points to its roost until a nearby sighting takes priority. Lure the moth while it is healthy. Bring the others below 45% health before throwing bait. Earn two hearts, craft a Mire Saddle and press **U**. Click, **1** and **2** use the moves shown in the flight display.

Each name below opens a temporary solo world with that mount already saddled.

| Mount | Beastkeeper level and bait | Flight technique | Attacks and support |
| --- | --- | --- | --- |
| [Moonveil Moth](http://127.0.0.1:4310/?solo&clean&moth) | 1 · Sweet | Hold **F** to hover and strafe while aiming. | Glimmer, Pollen, Dew heals you and your pack |
| [Tide Ray](http://127.0.0.1:4310/?solo&clean&ray) | 3 · Spirit | Hold **F** low over water. Press **Space** when charged to vault. | Jet, Undertow slows targets, Swell |
| [Cinder](http://127.0.0.1:4310/?solo&clean&cinder) | 4 · Meat | Hold **F** at speed to brake. Release to surge forward. | Spark, Fork, Thunderclap pushes enemies back |
| [Fire Drake](http://127.0.0.1:4310/?solo&clean&wyvern) | 6 · Meat | Dive with **C**, then hold **W + F** to burn heat for speed. | Cinder burns targets, Inferno, Fangs |
| [Ice Drake](http://127.0.0.1:4310/?solo&clean&frost) | 7 · Spirit | Glide forward to gather frost. Hold **F** to rise without spending stamina. | Rime, Hail, Frostbite slow enemies |
| [Dark Drake](http://127.0.0.1:4310/?solo&clean&umbra) | 9 · Spirit | Tap **F** with a direction to dart while keeping your aim. | Wisp, Nightfall slows a group, Hex |

### Model history

The six files under `models/sky-*.glb` are copies from Mudtopia’s `art/dragon/cinder.glb`, `art/dragon/starters/{fire,ice,dark}.glb` and `art/islanders/{moth,ray}.glb`. Their SHA-256 prefixes in the 3Deez inventory are `ec0b880eca4e`, `ee715107bc4d`, `d879b4945740`, `9a303574da82`, `82c2dec1232a` and `f149da5c7a89`, respectively.

The four dragons use their original 35 joints, Rider and Breath sockets, and an adaptation of Mudtopia’s `dragon-motion.js`. The other two use their original fin rigs with additional joints fitted at load time. The moth has a moving head and two feelers. The ray has a flexible face and tail tip and a raised saddle. Each world actor and preview gets its own pose state. Wing trails follow the skinned edge vertices.

## Verification

Run `node tools/test-keeper.mjs` with Playwright and Chromium available. The test exercises the actual game, all 28 species, the 14 rideable companions, taming, care and flight. It also compares steering at 20, 30, 60 and 120 updates per second. Set `SHOTS` to an output directory to capture the menus and flight HUD.

Run `node tools/test-skies.mjs` to check all six roosts, bait, trust, skin weights, saddle position, powers, attacks, reduced motion and dismounting in isolated practice worlds.

Run `node tools/test-flight-coop.mjs` for a second player's view of mounting, climbing, banking, diving, landing and dismounting. The two browsers use an isolated temporary room. All three tests accept `CHROMIUM_PATH` for an installed browser.
