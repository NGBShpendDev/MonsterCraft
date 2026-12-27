# Mirewild

An open-world swamp survival game for one to four players. Hunt nine great beasts, build where you like, trade in Lanternrest, and fight each other if the host allows it.

## Play

[Play on SwampDock](https://www.theswampdock.com/mirewild/) with a keyboard and mouse. Choose **Start solo** or **Host world**. In a shared world press **Esc** and copy the link or code. Three friends can join. A link fills in the code and lets each friend choose a name before joining.

- **Enter** opens chat. **N** pings ahead. Stand near a fallen teammate and hold **E** to revive them.
- The first player hosts the hunt. If they leave, another player takes over. Only the current host can turn on fighting between players.
- Anyone with your code can revisit and change the shared world. Keep it within your party. Use **Rejoin** on the same browser or **Join world** with a saved code.
- Your character travels with you in this browser. Solo terrain, buildings and beds are separate from shared worlds. Use **Save and leave** to return to the title.

For local or shared play, double-click `play.command`. Keep the window it opens while you play.

- **Solo:** New world, or Continue. Solo worlds save in the browser.
- **Friends on the same Wi-Fi:** choose Host world and share the code. They open the Wi-Fi address shown in the `play.command` window, choose Join world and type the code. Hosted worlds save in `saves/`.

Characters save in each player's own browser. Menu, Settings has graphics quality, sound and camera options.

## Craft and fight

- Press **J** to make your first weapon. Your ape starts with bare hands and enough timber and fibre to make a wooden bow and eight arrows.
- Click to strike. With a bow, hold to draw and release to shoot. Right click guards in melee and aims a bow. Press **X** with a bow to change arrows.
- Press **G** to cycle through melee, bow and magic. Use **1–4** for moves, **Z** for a charged finisher and **Q** to dodge.
- Press **I** to equip weapons and toggle visible armour. Open **K** to train your skills or change your finisher. Press **H** for all controls.

## Tame, level and grow

- **Tame:** wear a beast down, look at it and press T to throw its favourite bait. Walk up and hold E while it is calm. Let go when it bristles. A Moss Stag only needs bait.
- **Companions:** T gives an order, Y calls them or sends them home, U rides, O opens the Beasts menu. Riding needs a saddle and two hearts. The Stormwing flies while you hold jump.
- **Hunter rank (1 to 40):** everything you do gives XP. Each rank gives a skill point.
- **Masteries (1 to 20):** Hunter, Beastkeeper, Survivor, Maker and Wayfinder rise as you do those things, and open deeper skills.
- **Field guide:** hunting and taming a kind teaches you about it and makes you better against it.

## Lanternrest and the eight guild piers

Press **M** and choose **Lanternrest** for the street map. Select a pier to mark it, then press **E** under the guild sign to collect its seal. Each character can earn 120 coins once by visiting all eight. Cooking fires, workbenches and herb planters line the waterfront. Trail guides can mark the nearest settlement.

The map shows friends in blue and downed teammates in coral. Everyone in a shared world sees the same resident assignments, harvested planters and opened chests. Your seals travel with your ape.

## Townsfolk by number

Press **P** and pick a face or enter a resident number from 1 to 20,000. Invite up to 24 reedfolk to move into Lanternrest, give them names and jobs, and find them on the map. Each number generates the same appearance locally. Older worlds keep their resident numbers, names and jobs.

## Make changes

There is no build step. `node serve.js` serves the folder on port 4310, or set `PORT`.

- `src/layout.js`: where the city, villages, dens and roads are
- `src/beasts.js`: monsters and their attacks
- `src/growth.js`: ranks, XP, masteries, skills and field guide rules
- `src/pets.js`: taming, companions, their skills and riding
- `src/pages.js`, `src/portraits.js`: the Skills and Beasts menus and the live beast pictures
- `src/items.js`: items, gear, recipes and loot
- `src/build.js`: building pieces
- `src/rules.js`: what may change in a shared world, checked on client and server
- `ape/`: the ape, its rig, movement and skills, copied from OpenApe

## Static hosting

The SwampDock client at /mirewild/ connects to the same host at /api/mirewild/ for online play. A static copy on its own only supports solo play. For local multiplayer, run serve.js at the root with its /world WebSocket. Keep models/meebits, saves, and server files out of static exports.

## Combat checks

Use Node 24 and run the following from the project root. The test uses Chromium, a local server and a throwaway world.

```sh
npm install --no-save playwright
npx playwright install chromium
node tools/test-combat.mjs
```

## Equipment artwork

The 17 textured models in `models/hunt/` were generated with Meshy for Mirewild. Their origins match the hand, head and quiver sockets in the ape rig. The game loads them on demand and keeps basic equipment visible while they load. Use `mv2.html?m=club,ironaxe,judgeblade,rime:helmet,quiver&n=5` on the local server to preview them. The inventory atlas is rendered from the same models with `src/icon-bake.js`.
