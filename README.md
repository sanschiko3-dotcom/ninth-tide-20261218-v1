# Lanterns of the Ninth Tide

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/sanschiko3-dotcom/ninth-tide-20261218-v1/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/sanschiko3-dotcom/ninth-tide-20261218-v1/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

Entry for the make.fun bounty [best-card-game-20261218-0000](https://make.fun/bounty/best-card-game-20261218-0000).

Eight tides took eight lighthouse keepers. You are the ninth hand on the lamp: climb five card
duels up the lighthouse stairs, read every face-up enemy hand, and light the Ninth Lamp.

## How to play

- **Play cards** — click a card, or press `1`–`7` then `Enter`. Lanterns are your energy each turn.
- **Read intent** — the opponent's hand is face-up; the glowing card is what they play next.
  Guard that round.
- **End turn** — `E`. Guard fades, Venom ticks, and every 4th round the tide rises: foe strikes +1.
- **Win well** — each duel's goal checklist pays embers; spend them on one of two trades between
  duels. Your embers and lanterns stay yours even if a duel is lost — relight and retry at full life.

## Run it

No build step, no dependencies (Node 22+ standard library only):

```sh
node serve.ts            # play at http://localhost:8080
```

Or open `game/index.html` directly in a browser — the game is plain static files and works offline.

Hand-in dry run (writes `dossier.json` plus copies of `game/` and `screenshots/`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/` — the game: `index.html`, `style.css`, `cards.js`, `audio.js`, `game.js`
  (screenshot states via `?shot=title|table|win|loss`)
- `screenshots/` — 1-table (cover), 2-title, 3-win, 4-loss
- `main.ts` — hand-in program; `serve.ts` — local static server; `shots.json` — screenshot list
- `vendor/makefun-game.ts` — vendored make.fun dossier library

MIT licensed; see `LICENSE`.
