# Mirewild release notes

The plain ape, five fighting styles, skill trees, crafting and archery are integrated. Read the README for controls, testing and hosting. Version 2 characters migrate on load, keeping their old mastery progress and refunding combat talent points.

- SwampDock hosts up to four players at /api/mirewild/. The LAN server still serves /world. Only the browser character crosses between worlds. Each room has a separate camp and bed, and reconnects restore the server snapshot.
- The town now uses original animated reedfolk with stable resident IDs. No external character download or pre-baked crowd is required.
- The static export script copies only tracked client files. To stage a build, run `node tools/export-static.mjs <empty-directory>` from a clean checkout.
- For combat regression coverage see `tools/test-combat.mjs`. For a full-world smoke test use `?solo&clean&hold`, wait for `window.ready === true`, then call `G.run(60)`. This does not write a save.
