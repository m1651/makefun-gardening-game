// state.js — the whole garden state: plots, soil moisture, coins, seed and
// harvest inventories, the calendar, weather, and the rules for ending a day.

import { CROPS, CROP_LIST, SEASONS, DAYS_PER_SEASON, seasonOfDay, seasonFactor, growthStage } from "./crops.js";

export const PLOT_COLS = 6;
export const PLOT_ROWS = 4;
export const PLOT_COUNT = PLOT_COLS * PLOT_ROWS;

export const WEATHERS = ["Sunny", "Cloudy", "Rainy", "Breezy"];

// Chance of rain by season: winter snow counts as rain for the soil.
export const RAIN_CHANCE = { Spring: 0.3, Summer: 0.2, Autumn: 0.35, Winter: 0.3 };

export function newPlot() {
  return { cropId: null, progress: 0, moisture: 0, wateredToday: false, withered: false };
}

export function newGameState() {
  const state = {
    day: 1,
    coins: 40,
    seeds: { lettuce: 3, carrot: 3, tomato: 1 },
    harvest: {},
    plots: [],
    tool: "can", // can | seeds:<id> | harvest
    selectedSeed: "lettuce",
    weather: "Sunny",
    log: [],
    shopOpen: false,
    muted: false,
    totalEarned: 0,
    totalHarvested: 0,
    bestDay: 0,
    rainTomorrow: false,
  };
  for (let i = 0; i < PLOT_COUNT; i++) state.plots.push(newPlot());
  return state;
}

export function season(state) {
  return seasonOfDay(state.day);
}

export function dayInSeason(state) {
  return ((state.day - 1) % DAYS_PER_SEASON) + 1;
}

export function daysLeftInSeason(state) {
  return DAYS_PER_SEASON - dayInSeason(state) + 1;
}

export function seasonIndex(state) {
  return SEASONS.indexOf(season(state));
}

export function yearNumber(state) {
  return Math.floor((state.day - 1) / (DAYS_PER_SEASON * 4)) + 1;
}

export function plotCrop(state, i) {
  const p = state.plots[i];
  return p.cropId ? CROPS[p.cropId] : null;
}

export function plotStage(state, i) {
  const p = state.plots[i];
  if (!p.cropId) return -1;
  return growthStage(CROPS[p.cropId], p.progress);
}

export function isRipe(state, i) {
  return plotStage(state, i) === 3;
}

export function canPlant(state, i) {
  const p = state.plots[i];
  return !p.cropId && !p.withered && (state.seeds[state.selectedSeed] || 0) > 0;
}

export function plantSeed(state, i) {
  const p = state.plots[i];
  const id = state.selectedSeed;
  if (!p.cropId && !p.withered && (state.seeds[id] || 0) > 0) {
    state.seeds[id]--;
    p.cropId = id;
    p.progress = 0;
    p.withered = false;
    pushLog(state, `Planted ${CROPS[id].name} in plot ${i + 1}.`);
    return true;
  }
  return false;
}

export function waterPlot(state, i) {
  const p = state.plots[i];
  if (p.moisture >= 100) return false;
  p.moisture = Math.min(100, p.moisture + 60);
  p.wateredToday = true;
  return true;
}

export function harvestPlot(state, i) {
  const p = state.plots[i];
  if (!p.cropId || plotStage(state, i) !== 3) return 0;
  const crop = CROPS[p.cropId];
  const amount = crop.yield;
  state.harvest[crop.id] = (state.harvest[crop.id] || 0) + amount;
  state.totalHarvested += amount;
  pushLog(state, `Harvested ${amount} × ${crop.name}.`);
  p.cropId = null;
  p.progress = 0;
  p.moisture = Math.max(0, p.moisture - 20);
  return amount;
}

export function clearWithered(state, i) {
  const p = state.plots[i];
  if (p.withered) {
    p.withered = false;
    p.cropId = null;
    p.progress = 0;
    return true;
  }
  return false;
}

export function sellHarvest(state, cropId, count) {
  const have = state.harvest[cropId] || 0;
  const n = Math.min(have, count);
  if (n <= 0) return 0;
  const earned = n * CROPS[cropId].sellPrice;
  state.harvest[cropId] -= n;
  if (state.harvest[cropId] === 0) delete state.harvest[cropId];
  state.coins += earned;
  state.totalEarned += earned;
  pushLog(state, `Sold ${n} × ${CROPS[cropId].name} for ${earned} coins.`);
  return earned;
}

export function sellAllHarvest(state) {
  let earned = 0;
  for (const id of Object.keys(state.harvest)) {
    earned += sellHarvest(state, id, state.harvest[id]);
  }
  return earned;
}

export function buySeeds(state, cropId, count) {
  const crop = CROPS[cropId];
  const cost = crop.seedPrice * count;
  if (state.coins < cost) return false;
  state.coins -= cost;
  state.seeds[cropId] = (state.seeds[cropId] || 0) + count;
  pushLog(state, `Bought ${count} × ${crop.name} seeds for ${cost} coins.`);
  return true;
}

export function pushLog(state, text) {
  state.log.unshift(`Day ${state.day} — ${text}`);
  if (state.log.length > 6) state.log.length = 6;
}

function pickWeather(state, rng) {
  const s = season(state);
  const roll = rng();
  if (roll < RAIN_CHANCE[s]) return "Rainy";
  if (roll < RAIN_CHANCE[s] + 0.25) return "Cloudy";
  if (roll < RAIN_CHANCE[s] + 0.4) return "Breezy";
  return "Sunny";
}

// Advance one day: crops grow on watered plots, moisture dries, rain waters
// everything, winter withers tender crops, and a new day's weather is drawn.
export function endDay(state, rng = Math.random) {
  const todaySeason = season(state);
  const rained = state.weather === "Rainy";
  let grown = 0;
  let withered = 0;

  for (const p of state.plots) {
    if (p.cropId) {
      const crop = CROPS[p.cropId];
      const factor = seasonFactor(crop, todaySeason);
      if (factor === 0) {
        p.withered = true;
        withered++;
      } else if (p.moisture > 0 || rained) {
        p.progress += factor;
        grown++;
      }
    }
    // Moisture carries between days but dries out.
    if (rained) {
      p.moisture = 100;
    } else {
      p.moisture = Math.max(0, p.moisture - 35);
    }
    p.wateredToday = false;
  }

  state.day++;
  state.weather = pickWeather(state, rng);
  const newSeason = season(state);
  if (newSeason !== todaySeason) {
    pushLog(state, `${newSeason} has arrived! New crops grow best now.`);
  }
  if (rained) pushLog(state, "Rain fell overnight — every bed is soaked.");
  if (grown > 0) pushLog(state, `${grown} crop${grown > 1 ? "s" : ""} grew overnight.`);
  if (withered > 0) pushLog(state, `${withered} tender crop${withered > 1 ? "s" : ""} withered in the cold!`);
  if (state.day > state.bestDay) state.bestDay = state.day;
  return { grown, withered, rained, newSeason: newSeason !== todaySeason };
}

export function harvestCount(state) {
  return Object.values(state.harvest).reduce((a, b) => a + b, 0);
}

export function seedCount(state) {
  return Object.values(state.seeds).reduce((a, b) => a + b, 0);
}

export function ripeCount(state) {
  let n = 0;
  for (let i = 0; i < state.plots.length; i++) if (isRipe(state, i)) n++;
  return n;
}

// A compact summary the HUD and the end-of-day banner read from.
export function gardenSummary(state) {
  const planted = state.plots.filter((p) => p.cropId).length;
  const ripe = ripeCount(state);
  const dry = state.plots.filter((p) => p.cropId && p.moisture <= 0).length;
  return { planted, ripe, dry, empty: PLOT_COUNT - planted };
}

// ---- Demo staging -------------------------------------------------------
// Deterministic demo gardens for screenshots (?shot=1..4). Each stages a
// different day and season with crops at several growth stages, a stocked
// seed pouch and a full harvest basket, so every screenshot shows the game
// at its richest.
export function stageDemo(shot) {
  const state = newGameState();
  const set = (i, cropId, progress, moisture) => {
    const p = state.plots[i];
    p.cropId = cropId;
    p.progress = progress;
    p.moisture = moisture;
    p.wateredToday = moisture > 50;
  };
  if (shot === 1) {
    // Cover: Day 3 of Spring, mixed stages, can in hand.
    state.day = 3;
    state.coins = 86;
    state.seeds = { lettuce: 4, carrot: 3, tomato: 2, sunflower: 2, pumpkin: 1, frostberry: 1, moonmelon: 1 };
    state.harvest = { lettuce: 6, carrot: 4, tomato: 2 };
    state.weather = "Sunny";
    set(0, "lettuce", 2.0, 70);
    set(1, "lettuce", 1.0, 80);
    set(2, "carrot", 2.0, 40);
    set(3, "carrot", 0.5, 90);
    set(4, "tomato", 1.5, 60);
    set(5, "tomato", 3.5, 75);
    set(6, "lettuce", 0.2, 30);
    set(7, "carrot", 3.0, 85);
    set(8, "sunflower", 1.0, 55);
    set(9, "sunflower", 2.5, 65);
    set(10, "tomato", 0.4, 20);
    set(11, "lettuce", 2.0, 95);
    set(12, "carrot", 1.2, 45);
    set(13, "tomato", 4.0, 70);
    set(14, "sunflower", 4.0, 80);
    set(15, "lettuce", 1.4, 60);
    set(16, "carrot", 2.4, 50);
    set(17, "tomato", 2.2, 35);
    set(18, "sunflower", 0.6, 90);
    set(19, "lettuce", 2.0, 70);
    set(20, "carrot", 0.8, 40);
    set(21, "tomato", 3.0, 65);
    set(22, "sunflower", 3.2, 55);
    set(23, "lettuce", 0.9, 85);
    state.tool = "can";
    state.selectedSeed = "tomato";
    state.totalEarned = 47;
    state.totalHarvested = 18;
  } else if (shot === 2) {
    // Day 6 of Summer: a hot, ripe garden.
    state.day = 13;
    state.coins = 214;
    state.seeds = { lettuce: 2, carrot: 4, tomato: 5, sunflower: 3, pumpkin: 2, frostberry: 0, moonmelon: 2 };
    state.harvest = { tomato: 9, sunflower: 6, carrot: 8, lettuce: 4 };
    state.weather = "Sunny";
    set(0, "tomato", 4.0, 80);
    set(1, "tomato", 4.0, 70);
    set(2, "sunflower", 4.0, 60);
    set(3, "sunflower", 3.0, 90);
    set(4, "tomato", 2.0, 50);
    set(5, "moonmelon", 4.5, 75);
    set(6, "carrot", 3.0, 85);
    set(7, "carrot", 1.5, 40);
    set(8, "tomato", 4.0, 65);
    set(9, "sunflower", 4.0, 95);
    set(10, "moonmelon", 2.0, 55);
    set(11, "tomato", 3.4, 70);
    set(12, "carrot", 3.0, 80);
    set(13, "sunflower", 2.2, 45);
    set(14, "tomato", 1.0, 30);
    set(15, "carrot", 2.2, 60);
    set(16, "moonmelon", 6.0, 90);
    set(17, "tomato", 4.0, 75);
    set(18, "sunflower", 3.6, 65);
    set(19, "carrot", 0.6, 50);
    set(20, "tomato", 2.6, 40);
    set(21, "sunflower", 1.2, 85);
    set(22, "carrot", 3.0, 70);
    set(23, "moonmelon", 3.8, 60);
    state.tool = "can";
    state.selectedSeed = "sunflower";
    state.totalEarned = 312;
    state.totalHarvested = 64;
  } else if (shot === 3) {
    // Day 5 of Autumn: pumpkins and moonmelons, harvest basket full.
    state.day = 19;
    state.coins = 342;
    state.seeds = { lettuce: 3, carrot: 2, tomato: 1, sunflower: 2, pumpkin: 4, frostberry: 2, moonmelon: 1 };
    state.harvest = { pumpkin: 3, sunflower: 8, carrot: 6, tomato: 5, lettuce: 4 };
    state.weather = "Cloudy";
    set(0, "pumpkin", 5.0, 70);
    set(1, "pumpkin", 3.5, 60);
    set(2, "moonmelon", 6.0, 80);
    set(3, "pumpkin", 2.0, 40);
    set(4, "sunflower", 4.0, 90);
    set(5, "carrot", 3.0, 75);
    set(6, "pumpkin", 5.0, 65);
    set(7, "lettuce", 2.0, 55);
    set(8, "moonmelon", 4.0, 70);
    set(9, "pumpkin", 1.2, 30);
    set(10, "carrot", 2.4, 85);
    set(11, "sunflower", 4.0, 60);
    set(12, "pumpkin", 4.2, 50);
    set(13, "lettuce", 1.0, 45);
    set(14, "moonmelon", 2.5, 65);
    set(15, "pumpkin", 5.0, 95);
    set(16, "carrot", 3.0, 70);
    set(17, "sunflower", 3.0, 55);
    set(18, "pumpkin", 0.8, 40);
    set(19, "lettuce", 2.0, 80);
    set(20, "moonmelon", 5.2, 60);
    set(21, "carrot", 1.6, 50);
    set(22, "pumpkin", 4.6, 75);
    set(23, "sunflower", 2.0, 45);
    state.tool = "can";
    state.selectedSeed = "pumpkin";
    state.totalEarned = 588;
    state.totalHarvested = 121;
  } else {
    // Day 6 of Winter: frostberries glowing in the snow.
    state.day = 27;
    state.coins = 428;
    state.seeds = { lettuce: 1, carrot: 5, tomato: 0, sunflower: 1, pumpkin: 2, frostberry: 6, moonmelon: 0 };
    state.harvest = { frostberry: 12, carrot: 10, pumpkin: 2 };
    state.weather = "Rainy";
    set(0, "frostberry", 3.0, 100);
    set(1, "frostberry", 2.0, 100);
    set(2, "carrot", 3.0, 100);
    set(3, "frostberry", 1.0, 100);
    set(4, "carrot", 1.8, 90);
    set(5, "frostberry", 3.0, 100);
    set(6, "carrot", 2.6, 95);
    set(7, "frostberry", 0.5, 100);
    set(8, "carrot", 3.0, 100);
    set(9, "frostberry", 2.4, 100);
    set(10, "carrot", 0.9, 85);
    set(11, "frostberry", 3.0, 100);
    set(12, "carrot", 3.0, 90);
    set(13, "frostberry", 1.6, 100);
    set(14, "carrot", 2.2, 80);
    set(15, "frostberry", 3.0, 100);
    set(16, "carrot", 1.2, 95);
    set(17, "frostberry", 2.8, 100);
    set(18, "carrot", 3.0, 100);
    set(19, "frostberry", 0.8, 100);
    set(20, "carrot", 2.0, 90);
    set(21, "frostberry", 3.0, 100);
    set(22, "carrot", 1.4, 85);
    set(23, "frostberry", 2.2, 100);
    state.tool = "can";
    state.selectedSeed = "frostberry";
    state.totalEarned = 764;
    state.totalHarvested = 168;
  }
  pushLog(state, "Welcome back to Verdant Acres!");
  return state;
}

export { CROP_LIST, CROPS };
