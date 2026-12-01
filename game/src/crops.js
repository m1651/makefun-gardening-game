// crops.js — every crop Verdant Acres grows: its timing, yield, price and
// the seasons it loves. Growth is measured in watered days: a plot only
// grows on a day when its soil held moisture, so watering is the real clock.

export const SEASONS = ["Spring", "Summer", "Autumn", "Winter"];

export const SEASON_COLORS = {
  Spring: { sky: "#bfe8c9", grass: "#7ec850", leaf: "#5da83c", accent: "#ff8fb3" },
  Summer: { sky: "#bfe6f2", grass: "#63b844", leaf: "#3f9e2e", accent: "#ffd23f" },
  Autumn: { sky: "#f2d8a7", grass: "#a8a04a", leaf: "#c96a2e", accent: "#ff7b2f" },
  Winter: { sky: "#dfe9f2", grass: "#9fb8a4", leaf: "#7d9c86", accent: "#8fd0ff" },
};

// Season length in days; a year is four seasons of seven days.
export const DAYS_PER_SEASON = 7;

export const CROPS = {
  lettuce: {
    id: "lettuce",
    name: "Lettuce",
    icon: "🥬",
    seedPrice: 3,
    sellPrice: 9,
    growDays: 2,
    yield: 2,
    seasons: ["Spring", "Autumn"],
    hardy: false,
    blurb: "Crisp and quick. Loves cool spring mornings.",
    sprout: "#7ed957",
    mid: "#4fae3e",
    ripe: "#8fe388",
  },
  carrot: {
    id: "carrot",
    name: "Carrot",
    icon: "🥕",
    seedPrice: 4,
    sellPrice: 12,
    growDays: 3,
    yield: 2,
    seasons: ["Spring", "Summer", "Autumn", "Winter"],
    hardy: true,
    blurb: "Grows anywhere, any season. The reliable root.",
    sprout: "#5ec46a",
    mid: "#3f9e46",
    ripe: "#ff8c42",
  },
  tomato: {
    id: "tomato",
    name: "Tomato",
    icon: "🍅",
    seedPrice: 6,
    sellPrice: 20,
    growDays: 4,
    yield: 3,
    seasons: ["Summer"],
    hardy: false,
    blurb: "Sun-hungry. In summer it fruits like mad.",
    sprout: "#6fbf4a",
    mid: "#3e8e2f",
    ripe: "#e63b2e",
  },
  sunflower: {
    id: "sunflower",
    name: "Sunflower",
    icon: "🌻",
    seedPrice: 8,
    sellPrice: 26,
    growDays: 4,
    yield: 2,
    seasons: ["Summer", "Autumn"],
    hardy: false,
    blurb: "Tall, golden, and worth a good coin at market.",
    sprout: "#7cc24f",
    mid: "#4c9a35",
    ripe: "#ffc93c",
  },
  pumpkin: {
    id: "pumpkin",
    name: "Pumpkin",
    icon: "🎃",
    seedPrice: 12,
    sellPrice: 45,
    growDays: 5,
    yield: 1,
    seasons: ["Autumn"],
    hardy: false,
    blurb: "Slow and heavy. Autumn's prize crop.",
    sprout: "#6db84e",
    mid: "#4a8f33",
    ripe: "#ff7b1c",
  },
  frostberry: {
    id: "frostberry",
    name: "Frostberry",
    icon: "🫐",
    seedPrice: 10,
    sellPrice: 34,
    growDays: 3,
    yield: 3,
    seasons: ["Winter"],
    hardy: true,
    blurb: "Sweetens in the cold. Only winter wakes it.",
    sprout: "#8fc7e8",
    mid: "#5b8fd6",
    ripe: "#7b5cd6",
  },
  moonmelon: {
    id: "moonmelon",
    name: "Moonmelon",
    icon: "🍈",
    seedPrice: 20,
    sellPrice: 80,
    growDays: 6,
    yield: 1,
    seasons: ["Summer", "Autumn"],
    hardy: false,
    blurb: "Rare and slow. One melon pays for a whole bed.",
    sprout: "#9ed67a",
    mid: "#5fae5a",
    ripe: "#b8f0c0",
  },
};

export const CROP_LIST = Object.values(CROPS);

// How well a crop grows in a season: 2 = in season (double growth),
// 1 = tolerated, 0.5 = out of season (slow), 0 = withers (non-hardy in winter).
export function seasonFactor(crop, season) {
  if (crop.seasons.includes(season)) return 2;
  if (season === "Winter" && !crop.hardy) return 0;
  if (crop.hardy) return 1;
  return 0.5;
}

export function seasonOfDay(day) {
  const index = Math.floor((day - 1) / DAYS_PER_SEASON) % 4;
  return SEASONS[index];
}

export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

// Growth stage 0..3 from watered progress: 0 sprout, 1 young, 2 growing, 3 ripe.
export function growthStage(crop, progress) {
  const ratio = progress / crop.growDays;
  if (ratio >= 1) return 3;
  if (ratio >= 0.66) return 2;
  if (ratio >= 0.33) return 1;
  return 0;
}

export function stageName(stage) {
  return ["Sprout", "Young", "Growing", "Ripe"][stage];
}
