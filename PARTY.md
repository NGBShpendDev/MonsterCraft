# Traveling with Meebs

Press **9**, choose **Party** in any menu or use **Field actions → Party** on a controller. Pick a volunteer or find a Meebit by number (1–20,000), choose a weapon, job and stance, and recruit. **Fill open slots** adds volunteers up to the three-member limit. Select an active card to change its orders or dismiss the member. The live preview can be turned with the arrows.

Each Meeb brings a starter weapon and ammunition. Starter kits are free to switch. Crafted upgrades use your materials and coins. The roster, health, equipment, jobs, stances and formation travel with your character. Temporary orders reset to Follow when you load. A Meeb already assigned to a shop, town job, active helper shift or castle team sits out in that world. Human players and tamed beasts have their own separate slots.

## Leveling a Meeb

Open **Party → Skills**, select a card, then follow one of the three paths from top to bottom. The gold bar tracks XP toward the next level. The small gold badge shows unspent points. Each level grants one point and improves damage, protection and work speed. Level 8 gives seven points to spread across nine skills. **Reset skills** lets you reassign them for free after confirmation.

| Path | First skill | Second skill | Third skill |
| --- | --- | --- | --- |
| Battle | Keen edge increases damage by 12%. | Double strike adds a second hit or arrow on every fourth attack. | Shockwave hits nearby hostile enemies on every third attack. |
| Guard | Brace reduces incoming damage by 12%. | First aid restores 18 HP to the most injured nearby ally below half health, including you or the healer. | Rescue revives a nearby fallen Meeb. |
| Field | Quick hands speeds up work by 30%. | Trail sense spots chests at 50 m for scouts and 20 m for other jobs. | Bounty adds one item every third gather or crop harvest and grants Bogmint for a newly spotted chest. |

First aid and Rescue work automatically within seven metres and recharge in 25 and 45 seconds respectively. Rally suspends these abilities. Resetting skills preserves the cooldowns.

| Action | Companion XP |
| --- | ---: |
| Land an attack, including multi-hit attacks | 5 |
| Gather a resource | 12 |
| Sow, water or pick at Honeybell | 9 / 8 / 15 |
| Discover a chest | 18 |
| Travel 40 m with the player on foot | 4, or 8 for escorts |
| Heal or rescue | 5 / 12 |

Training belongs to the Meebit number on this character. Dismissed Meebs appear under **Available Meebs** and keep their XP and skills. Old saves start each party member at level 1.

## Making party equipment

1. Open **Party → Gear**. Pick a slot and select a recipe to see it on your Meeb. Compare hit damage, protection and work speed. You can also start at a compatible weapon or armor recipe in **Craft** and choose **Make a copy for a Meeb**.
2. Check the materials and coins. For a first weapon, make a Wooden Sword by hand for five Timber and two Swamp Fibre before discounts. Advanced weapons and all armor need a workbench or smith. Use **Map marker** to locate one.
3. Pick **Craft & equip**. Each copy costs the displayed amount from your Pack and earns Maker XP. Personal equipment stays with your hunter. The armory holds up to three copies of each recipe.
4. **Stow** frees a copy for another member. **Move from** transfers a worn item directly. Swapping gear, choosing a starter weapon or dismissing a Meeb frees the replaced equipment. A Meeb can wear one weapon, headpiece, body piece, pair of bracers and pair of boots.

All 20 crafted weapons are available. Each retains its weapon family’s attack style. Elemental affinities improve hits against vulnerable enemies. Combine armor pieces freely or match all four for a bonus.

| Full set | Party bonus |
| --- | --- |
| Reedwalker | 15% faster work |
| Pyre | 10% more damage |
| Rime | 8% less incoming damage |
| Bloom | Recover 2 HP per successful attack |
| Eclipse | 10% shorter attack delay |

## In the field

- **Follow** resumes jobs and fighting. Close keeps the group nearby. Wide gives them room on open ground. Single file traces your path around bends.
- **=** orders the party to **Hold**. Members defend from their positions. They return if you travel over 38 metres away.
- **−** orders **Focus** on the enemy ahead within 24 metres. Use **Tab** to lock first. After the target falls or leaves range, the party resumes normal work.
- **0** orders **Rally**. Members come back and stop fighting and working. Press **0** again to resume. This is useful before taming.
- Hold **E** near a fallen member to help them up. They also recover after 35 seconds in the field. Companions regenerate health outside battle.

Gatherers collect nearby plants, loose logs and rocks while you slow down. Their finds count towards gathering contracts. Farmers pick, sow rotating starter crops and water beds while you are at Honeybell Garden. Select **Farm → Mark Honeybell** to find it east of camp. Scouts range ahead and mark unopened chests. Escorts stay with you. The party waits during interior visits, skiff trips, high flight and separate battle modes.

## In a fight

**Assist** joins a fight in progress. **Guard** draws nearby threats and reduces damage taken. **Hunt** can start fights with ordinary enemies. **Passive** ignores combat orders. Meebs avoid other players, pets, baited creatures and your tracked taming target.

The third attack of each sequence is special. Swords cleave and stagger regular foes, spears slow, bows fire a second arrow, and axes sweep across nearby threats. After an order, names appear briefly over your party. Hold the field overview key (backtick) to check them again. The owner simulates each party. The monster host resolves hit messages. Other clients display the group without repeating damage or rewards.

## Save and co-op details

Training, party stock and equipped copies live in `G.save.companions`. Peers receive a validated equipment code with the animation pose. The original 13 and 17 fields remain valid. The optional character field is `G.save.party.members[].id`. Active IDs are in `G.party.active`. Keep the `travelers` and `forage` room handlers with the client. The numbered model loader is shared with the avatar picker. Original field uniforms appear during loading and when offline.
