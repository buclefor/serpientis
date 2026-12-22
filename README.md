# Lanzabolas

A colourful 3D fairground ball-toss game for iPhone: swipe to throw balls and knock every can off the shelves. Five levels of increasing difficulty. Works offline, iOS 16 or later.

The app is a small Swift shell (`ios/`) that runs the 3D game bundled from `game/`, with native vibration.

## Get the app

Every push that changes the app runs the **iOS app** workflow in GitHub Actions. It plays level 1 in the iPhone simulator and leaves an **unsigned** `Lanzabolas-unsigned.ipa` among the run's artifacts. Sign it before installing.

With a Mac, open `ios/Lanzabolas.xcodeproj`, choose your team in *Signing & Capabilities*, and run.

## Develop

```sh
npm start        # serves the game at http://localhost:8080
npm run balance  # simulated players: checks stability and difficulty of each level
```

| Path | Purpose |
| --- | --- |
| `game/src/levels.js` | Level definitions: shelves, cans, blocks, balls, moving parts |
| `game/src/physics.js` | Rules and physics of a match (no rendering) |
| `game/src/stage.js`, `textures.js` | 3D scene and procedural textures |
| `game/src/main.js` | Input, screens, score and saved progress |
| `game/src/audio.js`, `haptics.js` | Synthesised sounds, and vibration requests to the app |
| `game/vendor/` | Three.js 0.180.0 (MIT) and Rapier 0.19.0 (Apache-2.0) |
| `ios/` | Xcode project, icon and UI test |
| `tools/` | Difficulty simulation and Xcode project generator |
