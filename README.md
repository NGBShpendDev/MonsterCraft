# Mirewild

An open-world swamp survival game for one to four players. Hunt nine great beasts, build where you like, trade in Lanternrest, and fight each other if the host allows it.

## Play

Double-click `play.command`. Keep the window it opens while you play.

- **Solo:** New world, or Continue. Solo worlds save in the browser.
- **Friends on the same Wi-Fi:** choose Host for friends and share the code. They open the Wi-Fi address shown in the `play.command` window, choose Join friends and type the code. Hosted worlds save in `saves/`.

Characters save in each player's own browser. Menu, Settings has graphics quality, sound and camera options.

## Tame, level and grow

- **Tame:** wear a beast down, look at it and press T to throw its favourite bait. Walk up and hold E while it is calm. Let go when it bristles. A Moss Stag only needs bait.
- **Companions:** T gives an order, Y calls them or sends them home, U rides, O opens the Beasts menu. Riding needs a saddle and two hearts. The Stormwing flies while you hold jump.
- **Hunter rank (1 to 40):** everything you do gives XP. Each rank gives a skill point.
- **Masteries (1 to 20):** Hunter, Beastkeeper, Survivor, Maker and Wayfinder rise as you do those things, and open deeper skills.
- **Field guide:** hunting and taming a kind teaches you about it and makes you better against it.

## Townsfolk by number

Press P for the Town menu. Type any Meebit number from 1 to 20,000, look at them in 3D, and give them a name and a job in Lanternrest. Up to 24 can move in, and everyone in the world sees them.

Each world also picks 38 Meebits of its own to join the 26 the game starts with. The first time a number is needed, `serve.js` fetches its model from MeebCo's server, the same place the Meebits kit uses, and keeps a copy in `models/meebits/` (up to 600 extra). Without internet the town uses the copies it has.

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

## Before you publish

`models/meebits/` holds Meebits characters. The kit's code is MIT, but the character models are not: only ship ones you own or have a licence for. The folder is left out of git for that reason. In the Town menu, "Only people who moved in" fills the streets with just your own list.