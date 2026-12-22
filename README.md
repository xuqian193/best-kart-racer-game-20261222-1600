# SUDSLINE — drift lays the soap

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/xuqian193/best-kart-racer-game-20261222-1600/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/xuqian193/best-kart-racer-game-20261222-1600/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

A kart racer for the make.fun
[best kart racer game](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
bounty. Four noon-bright wash-houses — Sento Tiles, Laundry Roof, Car-Wash
Tunnel, Soap Works — and one rule that changes every corner:

**Drift lays the soap.** Hold a slide and your kart charges white → aqua →
gold (0.45s / 0.95s / 1.5s of held slide, faster in hard bends), laying a soap trail behind it that lives up to
6 seconds. Release for the boost (+0.6s / +1.1s / +1.8s). A rival who
crosses your suds spins exactly once, then recovers untouchable. Every
drift is a decision: release now, or hold
for gold and slick the corner for the pack behind you.

- **8 karts, 3 laps** — you start 8th against seven named rivals (Mrs. Mop,
  Captain Suds, Pearl, Baron Bubble, Tiny Towel, Duke of Drain, Miss
  Rinse), each with a driving style. Pace is banded by at most 4% — nobody
  teleports.
- **4 tracks × 2 ways × 3 speed classes = 24 race configs**, cup mode over
  all four wash-houses with 10-8-6-5-4-3-2-1 points.
- **6 items rolled by position** — leaders get Soap Bar and Towel Shield,
  the midfield gets Bucket Splash, and the tail gets Steam Boost,
  Plunger Seeker and the untouchable Spin Cycle. Comebacks are driven, not gifted; sandbagging decays the table.
- **Drain-ramp shortcut** on every track: take the blue drain lane fast
  enough and fly the hairpin; too slow and you splash.
- Slipstream slingshots, a racing line painted on the tiles, item boxes
  off the ideal line, Mrs. Mop on the radio, and a finish receipt with
  your full ledger: gold drifts, rivals spun on your suds, shortcuts,
  slipstreams.

## Play

Serve it: `node serve.ts`, then open http://localhost:8080 — static
files, no network request, no build step.

WASD / arrows drive · **Space (or Shift) + steer drifts and lays the
soap** · E or click fires the item · P pause · Esc menu · R restart ·
N mute. Menu: 1–4 pick a wash-house, ←/→ direction (forward/reverse),
↑/↓ speed class, M mouse steering, C cup mode, Enter starts.

## Build / verify

- `node --test tests/game.test.mjs` — mechanism tests (drift tiers, soap
  life and grace, spin-once, item table by position, rubber-band cap,
  ramp threshold, full-race simulation).
- `node shoot.mjs` — re-render the four screenshots from seeded race states.
- `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` — build the dossier
  exactly as the grader does.

MIT licensed. All names, art and sounds are original to this entry.
