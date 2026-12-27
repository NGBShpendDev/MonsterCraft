# Mirewild release notes

The plain ape, five fighting styles, skill trees, crafting and archery are integrated. Read the README for controls, testing and hosting. Version 2 characters migrate on load, keeping their old mastery progress and refunding combat talent points.

- The browser build is solo. Four-player co-op uses the Node server and WebSocket endpoint in this repository.
- The town now uses original animated reedfolk with stable resident IDs. No external character download or pre-baked crowd is required.
- The static export script copies only tracked client files. To stage a build, run `node tools/export-static.mjs <empty-directory>` from a clean checkout.
- For combat regression coverage see `tools/test-combat.mjs`. For a full-world smoke test use `?solo&clean&hold`, wait for `window.ready === true`, then call `G.run(60)`. This does not write a save.
