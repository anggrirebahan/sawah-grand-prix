# Sawah Grand Prix

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/anggrirebahan/sawah-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/anggrirebahan/sawah-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

![license](https://img.shields.io/badge/license-MIT-green)
![engine](https://img.shields.io/badge/engine-three.js-blue)
![offline](https://img.shields.io/badge/plays-offline-orange)

An original 3D kart racer set on a golden rice-terrace circuit at sunset,
built entirely in code for the make.fun "Make the best kart racer game" bounty.

## The race

- 8 racers on the starting grid — you are **Rian** in the teal kart
- 3 laps of a winding terrace circuit: hairpins, a climb past the village,
  lantern-lined straights and a grandstand full of bouncing fans
- **Drift boost**: hold SHIFT through a corner, release for a burst of speed
- **Items** from glowing crates, weighted for comebacks:
  - 🌶️ Chili Turbo — fiery boost with exhaust flames
  - 🥥 Shell Shield — blocks one hit
  - 🍈 Durian Trap — drop it behind you; whoever touches it spins once
  - 🎯 Coconut Shot — fires ahead along the track
- Boost pads, off-road slowdown, kart-to-kart bumps, rubber-band AI that
  dodges traps and uses its own items
- Live HUD: position, lap counter, race clock, item slot, speedometer,
  standings and a minimap with every kart
- Synthesized WebAudio: engine, countdown, item jingles and a pentatonic
  gamelan-style loop — no audio files

## Controls

| Key | Action |
| --- | --- |
| W / ↑ | Accelerate |
| S / ↓ | Brake / reverse |
| A D / ← → | Steer |
| SHIFT | Drift (release for boost) |
| SPACE | Use item |
| R | Restart race |

## Play it

Serve the `game/` folder with any static server and open it in a desktop
browser — it loads nothing from the network:

```sh
node serve.ts   # then open http://localhost:8080
```

## Source layout

- `game/src/track.js` — circuit spline, road, terraces, village, volcano
- `game/src/karts.js` — the eight racers and their karts
- `game/src/items.js` — item crates, durian traps, coconut shots, item odds
- `game/src/main.js` — race engine: physics, AI, laps, camera, particles
- `game/src/hud.js` — HUD, standings, minimap
- `game/src/audio.js` — synthesized sound engine
- `main.ts` — hands the game and screenshots in with a dossier
