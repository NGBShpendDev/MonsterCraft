# Monsters, taming and riding

[Fly Stormwing](http://127.0.0.1:4310/?solo&clean&stormwing) · [Tame a golden stag](http://127.0.0.1:4310/?solo&clean&taming)

Both practice worlds run on the local game server. They start fresh on each visit. Open the [title screen](http://127.0.0.1:4310/) to return to your saved game.

## Ten changes to try

1. **Watch a beast before it spots you.** Breathing, glances, head turns and shifts in balance continue between actions. Animals turn into their new heading and follow the slope under them.
2. **Compare how creatures move.** Stags change their stride as they accelerate. Crabs place their legs in sequence. The small gator now has a jointed spine, limbs and a flexible tail for swimming. Spiders, toads and long-necked creatures have distinct reactions to movement and feeding.
3. **Read the next attack.** Beasts draw back before a strike, follow through and recover. Changes in posture also signal a hit, feeding or unease during taming.
4. **Plan a tame in the field guide.** Press O, choose a known species and select Track for taming. The compass points to nearby sightings. The guide shows the required bait, ingredients on hand and a recipe shortcut.
5. **Earn trust by reading the animal.** Throw bait with T. Move close and hold E on green. Release at the bell, then wait for the next green cue. The trust ring, countdown, text and icon show what to do. Well-timed releases improve the new bond.
6. **Keep the pack from spoiling a tame.** Your companions spare marked and baited animals, even during follow-up hits. Another tap of T during a throw cannot spend more bait. Lost targets clear the interaction.
7. **Manage a companion from the stable.** Check food and petting timers, bond progress and saddle ingredients. Preview a run, strike or flight, then mount directly from the same screen.
8. **Ride with the animal.** Each saddle follows a point fitted to the creature’s back. The rider vaults into place, keeps their hands on the grips and shifts their weight through strides, turns, wingbeats and touchdown. Other players see the attached rider too.
9. **Fly with momentum.** Stormwing is the flying mount. Hold W and Space to climb, release Space to glide, use F to coast, Shift for speed and C to dive. The wings flex from shoulder to tip, the legs trail back and the body flares near the ground. Press U after landing.
10. **Read speed and contact.** Wingtip trails follow the feathers. Footsteps and downwash raise dust or disturb the water. The camera follows the climb and dive while foliage clears the view. The flight display shows height above ground and horizontal speed. Reduced motion disables the trails and extra flight pitch.

## Verification

Run `node tools/test-keeper.mjs` with Playwright and Chromium available. The test exercises the actual game, all 22 species, the eight rideable companions, taming, care and flight. It also compares steering at 20, 30, 60 and 120 updates per second. Set `SHOTS` to an output directory to capture the menus and flight HUD.

Run `node tools/test-flight-coop.mjs` for a second player's view of mounting, climbing, banking, diving, landing and dismounting. The two browsers use an isolated temporary room. Both tests accept `CHROMIUM_PATH` for an installed browser.
