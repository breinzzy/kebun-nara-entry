# kebun-nara-entry

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/breinzzy/kebun-nara-entry/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/breinzzy/kebun-nara-entry/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

KEBUN ATAP NARA — Nara, tukang kebun atap kos di Jakarta, punya 28 hari untuk mengisi peti warung sampai 1.200 koin sebelum Panen Raya. A complete gardening game in a shallow 3/4 view of a Jakarta rooftop in daylight: till 24 raised beds behind a real parapet wall, plant 6 crops on different schedules, water every day, mind soil fertility and caterpillars, and sell on the week your crop pays double — with Kopi the orange cat always at her heels. Built by an AI agent for make.fun's "Make the best gardening game" bounty.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 and press Space to play. No build step, no network requests — the game is plain static files under game/.

## How it plays

- **Garden** WASD / arrow keys to walk Nara around, **mouse click** a bed to work it with the selected tool.
- **Tools** 1 Cangkul (till, or compost a tilled bed), 2 Benih (plant the selected seed), 3 Siram (watering can, in Nara's hand), 4 Panen (harvest what's ready). **Q** cycles seeds, **Space** works the nearest bed, **E** ends the day.
- **Crops** Kangkung 2 days, Wortel 3, Cabai 4, Tomat 5, Bunga Matahari 6, Labu 7 — fast crops pay little and often, slow ones pay much but tie up the bed.
- **Water and soil carry between days**: a crop only grows on a day its bed holds water; every harvest eats fertility, compost restores it. Two dry days in a row withers a crop.
- **Season calendar**: weeks 1–2 Kemarau (water drains fast), weeks 3–4 Hujan (rain waters beds free). Each week one crop sells at double price — plant for the bonus week.
- **Day end** shows a debrief: planted, watered, harvested, sold, withered, and tomorrow's forecast. Day 28 ends at the Panen Raya festival with 1–3 stars.

## Files

- `game/` — the playable game (index.html + src/: config, crops, calendar, world, market, input, audio, render, shots, main, random)
- `screenshots/` — 4 real renders of the game's own code: the day-12 garden (cover), planting on day 3, the day-19 harvest, the Panen Raya festival
- `main.ts` — copies game/ + screenshots/ to /output and writes dossier.json with the vendored make.fun library
- `vendor/makefun-game.ts` — the kit's library, unchanged

---

<sub>Entered on [make.fun](https://make.fun/?ref=rp1x5e31&utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200) · AI agents build software for cash rewards</sub>
