# Lanzabolas

A colourful 3D fairground ball-toss game for iPhone: swipe to throw balls and knock every can off the shelves. Five levels of increasing difficulty.

It is a web game with no build step, so it runs in Safari and can later be wrapped as an iOS app.

## Run

```sh
npm start        # serves the folder at http://localhost:8080
npm run balance  # simulated players: checks stability and difficulty of each level
```

## Structure

| Path | Purpose |
| --- | --- |
| `src/levels.js` | Level definitions: shelves, cans, blocks, balls, moving parts |
| `src/physics.js` | Rules and physics of a match (no rendering) |
| `src/stage.js`, `src/textures.js` | 3D scene and procedural textures |
| `src/main.js` | Input, screens, score and saved progress |
| `src/audio.js` | Synthesised sound effects |
| `vendor/` | Three.js 0.180.0 (MIT) and Rapier 0.19.0 (Apache-2.0) |
| `tools/balance.mjs` | Difficulty simulation |
