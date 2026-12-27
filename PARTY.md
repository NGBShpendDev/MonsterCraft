# Traveling with Meebs

Press **9**, choose **Party** in any menu or use **Field actions → Party** on a controller. Pick a volunteer or find a Meebit by number (1–20,000), choose a weapon, job and stance, and recruit. **Fill open slots** adds volunteers up to the three-member limit. Select an active card to change its orders or dismiss the member. The live preview can be turned with the arrows.

Each Meeb brings a personal weapon and ammunition. Changing equipment is free and leaves your Pack alone. The roster, health, equipment, jobs, stances and formation travel with your character. Temporary orders reset to Follow when you load. A Meeb already assigned to a shop, town job, active helper shift or castle team sits out in that world. Human players and tamed beasts have their own separate slots.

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

The optional character field is `G.save.party.members[].id`. Active IDs are in `G.party.active`. Keep the `travelers` and `forage` room handlers with the client. The numbered model loader is shared with the avatar picker. Original field uniforms appear during loading and when offline.
