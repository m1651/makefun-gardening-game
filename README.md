# Verdant Acres — a little gardening game

[![competition](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/m1651/makefun-gardening-game/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/m1651/makefun-gardening-game/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)

An original 2D gardening game that plays offline in a desktop browser from
static files — no network, no accounts, no downloads. Built for the
make.fun "Make the best gardening game" bounty.

## How to play

Serve `game/` with any static server and open `index.html`, or just open the
file in a browser:

```
cd game && python3 -m http.server
```

- **Plant:** click a seed in the Seed Pouch (or press 1–7), then click an
  empty bed.
- **Water:** pick the Watering Can (W) and click a bed. Crops only grow on
  days their soil held moisture — water carries between days but dries out.
- **Harvest:** ripe crops glow and say RIPE! Switch to Harvest Hands (H) and
  click them, then sell the basket (💰 Sell all harvest).
- **Shop:** press S to buy more seeds. Coins come from selling harvest.
- **End Day:** press E (or the 🌙 End Day button) to grow the garden
  overnight. Rain soaks every bed for free; winter withers tender crops.

## The depth

- **7 crops** with different grow times, yields and prices: Lettuce, Carrot,
  Tomato, Sunflower, Pumpkin, Frostberry and the rare Moonmelon.
- **Seasons:** Spring, Summer, Autumn, Winter, 7 days each. In-season crops
  grow twice as fast; out-of-season crops crawl; tender crops wither in
  winter, while hardy Carrots and Frostberries keep going.
- **Soil moisture** that carries between days, rain that waters everything,
  and a season calendar on screen showing where you are in the year.
- **Mabel the gardener** stands by the beds with her watering can in hand.
- All art is drawn on canvas, all sounds are WebAudio oscillator tones —
  no image or audio files anywhere.

## Files

- `game/index.html` + `game/style.css` — the page
- `game/src/crops.js` — crop definitions and season rules
- `game/src/state.js` — garden state, shop, day advance, demo staging
- `game/src/render.js` — everything drawn on canvas
- `game/src/input.js` — mouse and keyboard
- `game/src/audio.js` — WebAudio sounds and the garden melody
- `game/src/main.js` — game loop, banners, save/load, `?shot=` presets
- `main.ts` — the make.fun hand-in program
- `screenshots/` — four real renders of the game (Spring, Summer, Autumn,
  Winter)

Screenshots use `?shot=1..4` to stage demo gardens: Day 3 Spring (cover),
Day 13 Summer, Day 19 Autumn, Day 27 Winter.
