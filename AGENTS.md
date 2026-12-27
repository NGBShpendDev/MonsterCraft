# Mirewild: notes for coding agents

Read this, then `HANDOFF.md` for what is in progress.

- No build step. `npm install`, then `node serve.js` (port 4310, or set `PORT`). Plain ES modules with an import map; Three.js is in `vendor/`.
- One global object `G`. Modules attach functions to it. `src/main.js` shows the start order and the frame loop.
- `ape/` is the character, rig, movement and effects from OpenApe. `src/` is the game.
- The character save is `localStorage['mirewild.ape']` (`G.save`), merged over `fresh()` in `src/survive.js`. The solo world is `mirewild.world`. Keep old saves loading.
- Shared world changes go through `G.world.op` and are checked by `src/rules.js` on client and server. Local multiplayer uses `serve.js` at `/world`. The SwampDock deployment of `/mirewild/` uses `/api/mirewild/`. Never write a multiplayer snapshot into the solo world slot.
- `serve.js` serves only the paths in its `open` pattern. Add new top-level pages there.
- Test in a throwaway world with `?solo&clean&hold`. `window.ready` is set when loaded. In the console `G.tick(1/60)` steps without drawing and `G.run(n)` draws n frames.
- `models/meebits/` must never be committed or shipped. The Meebits kit is MIT, the characters are not. Hosting the game publicly needs either the owner's own Meebits or other townsfolk.
- Never commit keys, `.env` files or saves.
