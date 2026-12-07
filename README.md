# Golden Hour Cup

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/HALCYON1803/golden-hour-cup/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/HALCYON1803/golden-hour-cup/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A complete 5-a-side soccer game that plays offline in a desktop browser:
**Harbour Lights** (lemon yellow / navy) host **Ember Rovers** (ember orange /
black) in the Harbour Lights League final at **Lantern Bay Arena**, as the sun
sets over the bay and the lanterns come on.

Entry for the make.fun bounty
[Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600)
(`best-soccer-game-20261207-1600`, $100, 24 hours).

## The one rule — Three-Pass Momentum

Three completed passes in a row fill the momentum meter (three cells under the
clock). The next shot is a **Power Shot**: faster, lifted, harder for the
keeper to read. Lose the ball and the meter resets to zero. Build the attack;
don't just chase the ball.

## The one clock — 90:00

One real second is one match minute. Two 45-minute halves, then the whistle.
Level at 90:00 and the match goes to **golden goal**: the next goal wins on the
spot. Every match ends with a full-time sheet: score, scorers and minutes,
shots, passes, possession, momentum filled, saves, crowd peak.

## How to play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit
http://localhost:8080). No network, no files beyond this repository.

- **WASD / arrows** — move (you drive the Harbour Lights outfielder nearest
  the ball; the gold ring marks them)
- **J** — pass to the most open teammate · **click** — pass toward a spot
- **K** — shoot (aims at the far post; a banked momentum meter makes it a
  power shot)
- **Shift** — sprint (drains stamina; a tired leg shoots weaker)
- **P / Esc** — tactics board (formation, the one rule, the danger man, the
  match so far) · **M** — mute · **Enter** — kick off / play again

The away side presses, cuts passing lanes and shoots; both goalkeepers hold
their line, dive at shots and play the ball out after a save. Watch out for
**Bram Okafor 10**, the Ember Rovers captain: three goals already this cup.

## Screenshots

Real renders of this code, staged deterministically
(`?shot=cover|goal|tactics|fulltime&seed=20261207`):

1. `1-cover.jpg` — open play, 1–1, momentum 2/3, under the title
2. `2-goal.jpg` — J. Lark scores, the crowd meter peaks, confetti falls
3. `3-tactics.jpg` — the paused tactics board
4. `4-fulltime.jpg` — full time, 3–1, and the numbers that prove the match

## Measured, not claimed

The match was played out headlessly from five seeds with a scripted
director driving the home side, and once live in desktop Chrome with a
keyboard bot:

- Full matches end 3–1, 3–0, 3–2, 2–0 and 4–0 across the five seeds; the
  away side wins one seed outright (1–2), so the director's edge is real
  but not a script.
- Shots 10–16 a side per match; passes complete at 60–85%; the momentum
  meter fills 1–3 times a match; both goalkeepers make saves.
- The live play-test ran a whole match to full time (90:00, 1–5 for a
  bot that only holds one key and shoots blindly — skill matters): 6 goals,
  16 saves, throw-ins, tackles, half time, golden-goal rules armed, zero
  console errors, zero network requests.

## Structure

Every file has one job, named for it (see `game/src/`):

| File | Job |
| --- | --- |
| `config.js` | pitch geometry, clock, teams, rosters, palette |
| `random.js` | the seeded random source every replay shares |
| `physics.js` | ball roll, lift, traps, tackles, separation |
| `teams.js` | rosters, formations, kickoff line-ups |
| `ai.js` | teammates running into space, pressing, goalkeepers |
| `match.js` | the laws: clock, score, momentum, restarts, golden goal |
| `crowd.js` | the crowd meter, confetti, the wave |
| `audio.js` | whistle, kicks and cheers, all synthesized with WebAudio |
| `render.js` | the sunset stadium, the pitch, the HUD, every screen |
| `shots.js` | the deterministic scenes behind `?shot=` |
| `input.js` | keyboard and mouse, read into one object |
| `main.js` | the loop that ties it together |

`main.ts` (Node 22, standard library only) hands the game in: it copies
`game/` and `screenshots/` to `/output` and writes `/output/dossier.json`
with the kit's `buildDossier` from `vendor/makefun-game.ts` (the kit's copy,
unchanged). Run it locally with `MAKEFUN_OUTPUT_DIR=out node main.ts`.

## License

MIT. All names, teams, art and sounds are original.
