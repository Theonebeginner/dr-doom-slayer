# Dr. Doom Slayer — Finger-Gun 3D Shooter

A local webcam finger-gun arcade shooter played across a 5-round Doom's Citadel gauntlet. Battle Hulk, Loki, Doctor Strange, Scarlet Witch, and Doctor Doom using Thor (Odin Force) lightning, Iron Man (Mark 85) repulsors, Captain Marvel photon beams, Thanos Infinity Gauntlet blasts, and Omni-Gauntlet convergence.

## Features

- **Webcam finger-gun tracking** — Point your index finger to aim, drop your thumb to fire, close a fist to recharge
- **5-round gauntlet** — Progress through Hulk, Loki, Doctor Strange, Scarlet Witch, and Doctor Doom with unique hero powers each round
- **Quick-Draw Duel** — 1v1 reaction timing against each boss with the Citadel Bell
- **Dual-Wield Rift Mode** — Two-handed simultaneous shooting (unlocked by defeating Doctor Doom)
- **Endless Doom Slayer** — Scaling waves beyond Round 5
- **AAA game feel** — Hit-stop, trauma screenshake, bloom post-processing, spatial 3D audio, screen-space impact shockwaves
- **Accessibility** — Full keyboard support, reduced-motion mode, screen-reader labels, colorblind-safe palettes

## Run Locally

**Prerequisites:** Node.js 18+

```bash
# 1. Install dependencies
npm install

# 2. Run the app
npm run dev

# 3. Open http://localhost:3000
```

## Controls

| Input | Action |
|-------|--------|
| Point / Mouse | Aim |
| Thumb / Click | Fire |
| Fist / R | Recharge |
| Palm / Space | Shield (deflect projectiles) |
| Esc / P | Pause |
| M | Mute audio |

## Project Structure

```
src/
  components/     React UI components (modals, HUD, title screen)
  game/           Core game engine, rules, VFX, audio
    rules/        Game balance: configs, enemies, combat, step simulation
    vfx/          Bloom post-processing, impact coordinator
    audio/        Spatial audio engine, sound bank
  types/          TypeScript type definitions
  vision/         Webcam hand tracking, gesture engine
```

## License

MIT
