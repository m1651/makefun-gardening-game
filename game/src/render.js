// render.js — draws everything on one canvas: sky, garden beds, crops at
// every growth stage, the gardener with her watering can, the seed pouch,
// the harvest basket, the season calendar, and the shop overlay.

import { CROPS, CROP_LIST, SEASONS, SEASON_COLORS, seasonOfDay, dayInSeason, growthStage, stageName } from "./crops.js";
import { PLOT_COLS, PLOT_ROWS, season, daysLeftInSeason, ripeCount, gardenSummary, harvestCount, seedCount } from "./state.js";

export const VIEW_W = 1280;
export const VIEW_H = 800;

// Layout: everything is positioned from these boxes so input hit-testing
// can reuse them.
export const LAYOUT = {
  topBar: { x: 0, y: 0, w: 1280, h: 58 },
  calendar: { x: 0, y: 58, w: 1280, h: 46 },
  leftPanel: { x: 8, y: 112, w: 216, h: 648 },
  garden: { x: 232, y: 112, w: 736, h: 560 },
  gardenerStrip: { x: 232, y: 676, w: 736, h: 84 },
  rightPanel: { x: 976, y: 112, w: 296, h: 648 },
  hintBar: { x: 0, y: 764, w: 1280, h: 36 },
};

function plotRect(col, row) {
  const g = LAYOUT.garden;
  const cw = g.w / PLOT_COLS;
  const ch = g.h / PLOT_ROWS;
  const pad = 9;
  return {
    x: g.x + col * cw + pad,
    y: g.y + row * ch + pad,
    w: cw - pad * 2,
    h: ch - pad * 2,
    cx: g.x + col * cw + cw / 2,
    cy: g.y + row * ch + ch / 2,
  };
}

export function plotAt(x, y) {
  const g = LAYOUT.garden;
  if (x < g.x || x >= g.x + g.w || y < g.y || y >= g.y + g.h) return -1;
  const col = Math.floor((x - g.x) / (g.w / PLOT_COLS));
  const row = Math.floor((y - g.y) / (g.h / PLOT_ROWS));
  return row * PLOT_COLS + col;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, weight = "normal", align = "left") {
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
}

function soilColor(moisture) {
  // Dry tan -> wet dark brown as moisture rises.
  const t = moisture / 100;
  const r = Math.round(150 - 70 * t);
  const g = Math.round(105 - 45 * t);
  const b = Math.round(62 - 25 * t);
  return `rgb(${r},${g},${b})`;
}

// ---- crop drawing -------------------------------------------------------

function drawLeaf(ctx, x, y, len, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, -len / 2, len * 0.32, len / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCrop(ctx, crop, stage, cx, baseY, size, time, withered) {
  const s = size / 46; // scale factor
  if (withered) {
    ctx.strokeStyle = "#8a6b3f";
    ctx.lineWidth = 2.5 * s;
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.quadraticCurveTo(cx - 8 * s, baseY - 14 * s, cx - 14 * s, baseY - 8 * s);
    ctx.moveTo(cx, baseY);
    ctx.quadraticCurveTo(cx + 6 * s, baseY - 18 * s, cx + 12 * s, baseY - 10 * s);
    ctx.stroke();
    text(ctx, "✖", cx, baseY - 22 * s, 14 * s, "#7a5a30", "bold", "center");
    return;
  }
  const sway = Math.sin(time / 700 + cx) * 2 * s;
  if (stage === 0) {
    drawLeaf(ctx, cx - 3 * s, baseY, 10 * s, -0.5, crop.sprout);
    drawLeaf(ctx, cx + 3 * s, baseY, 10 * s, 0.5, crop.sprout);
    ctx.fillStyle = crop.sprout;
    ctx.beginPath();
    ctx.arc(cx, baseY - 3 * s, 2.5 * s, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  // Stem
  ctx.strokeStyle = crop.mid;
  ctx.lineWidth = 3.5 * s;
  ctx.beginPath();
  ctx.moveTo(cx, baseY);
  const topY = baseY - (stage === 1 ? 18 : stage === 2 ? 30 : 34) * s;
  ctx.quadraticCurveTo(cx + sway, baseY + (topY - baseY) / 2, cx + sway, topY);
  ctx.stroke();
  drawLeaf(ctx, cx + sway * 0.5, baseY - 10 * s, 12 * s, -0.7, crop.mid);
  drawLeaf(ctx, cx + sway * 0.5, baseY - 14 * s, 12 * s, 0.7, crop.mid);
  if (stage === 1) return;
  // Bushy leaves at stage 2+
  drawLeaf(ctx, cx + sway, topY + 6 * s, 14 * s, -1.1, crop.leaf || crop.mid);
  drawLeaf(ctx, cx + sway, topY + 6 * s, 14 * s, 1.1, crop.leaf || crop.mid);
  drawLeaf(ctx, cx + sway, topY + 2 * s, 12 * s, -0.2, crop.mid);
  if (stage === 2) {
    // Buds
    ctx.fillStyle = "#fff3c4";
    for (const [dx, dy] of [[-6, -4], [6, -6], [0, -10]]) {
      ctx.beginPath();
      ctx.arc(cx + sway + dx * s, topY + dy * s, 3 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  // Ripe fruit — drawn per crop so each plant is recognisable.
  const fx = cx + sway;
  if (crop.id === "pumpkin") {
    ctx.fillStyle = crop.ripe;
    ctx.beginPath();
    ctx.ellipse(fx, baseY - 8 * s, 20 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#d95f0e";
    ctx.lineWidth = 1.5 * s;
    for (const dx of [-8, 0, 8]) {
      ctx.beginPath();
      ctx.moveTo(fx + dx * s, baseY - 20 * s);
      ctx.quadraticCurveTo(fx + dx * s, baseY - 8 * s, fx + dx * s, baseY + 4 * s);
      ctx.stroke();
    }
  } else if (crop.id === "sunflower") {
    ctx.fillStyle = "#7a4a21";
    ctx.beginPath();
    ctx.arc(fx, topY - 4 * s, 10 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = crop.ripe;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(fx + Math.cos(a) * 13 * s, topY - 4 * s + Math.sin(a) * 13 * s, 5 * s, 3 * s, a, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (crop.id === "carrot") {
    ctx.fillStyle = crop.ripe;
    ctx.beginPath();
    ctx.moveTo(fx - 8 * s, baseY - 12 * s);
    ctx.lineTo(fx + 8 * s, baseY - 12 * s);
    ctx.lineTo(fx, baseY + 4 * s);
    ctx.closePath();
    ctx.fill();
  } else if (crop.id === "moonmelon") {
    ctx.fillStyle = crop.ripe;
    ctx.beginPath();
    ctx.arc(fx, baseY - 10 * s, 13 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#6fbf6a";
    ctx.lineWidth = 1.5 * s;
    ctx.beginPath();
    ctx.arc(fx, baseY - 10 * s, 8 * s, 0.3, Math.PI - 0.3);
    ctx.stroke();
  } else if (crop.id === "lettuce") {
    ctx.fillStyle = crop.ripe;
    for (const [dx, dy, r] of [[-7, -6, 7], [7, -6, 7], [0, -12, 8], [-3, -2, 6], [4, -2, 6]]) {
      ctx.beginPath();
      ctx.arc(fx + dx * s, baseY + dy * s, r * s, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // tomato / frostberry: clusters of round fruit
    ctx.fillStyle = crop.ripe;
    for (const [dx, dy, r] of [[-9, -8, 6], [8, -10, 6], [0, -16, 6.5], [-4, -2, 5], [6, -2, 5]]) {
      ctx.beginPath();
      ctx.arc(fx + dx * s, topY + dy * s + 12 * s, r * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.beginPath();
    ctx.arc(fx - 10 * s, topY - 2 * s, 2 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ripe sparkle
  const tw = 0.5 + 0.5 * Math.sin(time / 260 + cx * 0.7);
  ctx.fillStyle = `rgba(255, 240, 120, ${0.35 + 0.5 * tw})`;
  ctx.font = `${13 * s}px sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("✦", fx + 16 * s, topY - 12 * s);
}

// ---- the gardener --------------------------------------------------------

function drawGardener(ctx, state, time, mouse) {
  const strip = LAYOUT.gardenerStrip;
  const gx = strip.x + 70;
  const gy = strip.y + strip.h - 14;
  const bob = Math.sin(time / 500) * 1.5;
  // Shadow
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ctx.beginPath();
  ctx.ellipse(gx, gy + 2, 26, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Straw hat
  ctx.fillStyle = "#e8c85a";
  ctx.beginPath();
  ctx.ellipse(gx, gy - 52 + bob, 24, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#d9a83c";
  ctx.beginPath();
  ctx.arc(gx, gy - 55 + bob, 13, Math.PI, 0);
  ctx.fill();
  // Head
  ctx.fillStyle = "#f2c89b";
  ctx.beginPath();
  ctx.arc(gx, gy - 42 + bob, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#3a2a1a";
  ctx.beginPath();
  ctx.arc(gx - 4, gy - 44 + bob, 1.6, 0, Math.PI * 2);
  ctx.arc(gx + 4, gy - 44 + bob, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#3a2a1a";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(gx, gy - 39 + bob, 4, 0.2, Math.PI - 0.2);
  ctx.stroke();
  // Overalls
  ctx.fillStyle = "#4a7ec2";
  rr(ctx, gx - 12, gy - 32 + bob, 24, 26, 5);
  ctx.fill();
  ctx.fillStyle = "#e8e8e8";
  rr(ctx, gx - 12, gy - 32 + bob, 24, 8, 4);
  ctx.fill();
  // Arms reaching to the can
  ctx.strokeStyle = "#f2c89b";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(gx + 8, gy - 26 + bob);
  ctx.lineTo(gx + 30, gy - 16 + bob);
  ctx.stroke();
  // The watering can, in hand
  drawWateringCan(ctx, gx + 38, gy - 24 + bob, 1.0, state.tool === "can");
  text(ctx, "Mabel the gardener", gx + 120, gy - 30, 13, "#2e4a22", "bold");
  text(ctx, state.tool === "can" ? "Watering can in hand — click a bed to water it." : "Pick the watering can (W) to water your beds.", gx + 120, gy - 10, 12, "#4a6b3a");
}

export function drawWateringCan(ctx, x, y, scale, active) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (active) {
    ctx.fillStyle = "rgba(255, 210, 63, 0.35)";
    ctx.beginPath();
    ctx.arc(8, 0, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  // Spout
  ctx.strokeStyle = "#5b7d8a";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(18, -6);
  ctx.lineTo(34, -16);
  ctx.stroke();
  ctx.fillStyle = "#7fa8b5";
  ctx.beginPath();
  ctx.arc(36, -17, 5, 0, Math.PI * 2);
  ctx.fill();
  // Body
  ctx.fillStyle = "#6fa8b8";
  ctx.beginPath();
  ctx.moveTo(-14, -14);
  ctx.lineTo(18, -14);
  ctx.lineTo(14, 12);
  ctx.lineTo(-10, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#8ec3d1";
  ctx.fillRect(-14, -14, 32, 5);
  // Handle
  ctx.strokeStyle = "#4a6b78";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(-2, -2, 14, Math.PI * 0.9, Math.PI * 1.9);
  ctx.stroke();
  ctx.restore();
}

// ---- panels ---------------------------------------------------------------

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = "rgba(255, 253, 240, 0.94)";
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = "#b99b5f";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (title) {
    ctx.fillStyle = "#6b4f1d";
    rr(ctx, x, y, w, 26, 10);
    ctx.fill();
    ctx.fillStyle = "#fff7dd";
    ctx.fillRect(x, y + 16, w, 10);
    text(ctx, title, x + 10, y + 14, 13, "#fff7dd", "bold");
  }
}

function drawTopBar(ctx, state) {
  const b = LAYOUT.topBar;
  const s = season(state);
  const colors = SEASON_COLORS[s];
  ctx.fillStyle = colors.sky;
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.fillStyle = "rgba(46, 74, 34, 0.9)";
  ctx.fillRect(b.x, b.y + b.h - 3, b.w, 3);
  text(ctx, "🌱 Verdant Acres", 16, b.y + 30, 26, "#2e4a22", "bold");
  text(ctx, "a little gardening game", 236, b.y + 34, 12, "#4a6b3a", "italic");
  // Coins
  ctx.fillStyle = "#fff3c4";
  rr(ctx, 470, b.y + 10, 150, 38, 19);
  ctx.fill();
  ctx.strokeStyle = "#d9a83c";
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, `🪙 ${state.coins} coins`, 545, b.y + 30, 18, "#7a5a00", "bold", "center");
  // Day + season
  text(ctx, `Day ${state.day}  •  Year ${Math.floor((state.day - 1) / 28) + 1}`, 700, b.y + 22, 15, "#2e4a22", "bold");
  text(ctx, `${s}  •  ${state.weather}${state.weather === "Rainy" && s === "Winter" ? " (snow)" : ""}`, 700, b.y + 42, 13, "#4a6b3a");
  // Season progress dots
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i === SEASONS.indexOf(s) ? SEASON_COLORS[SEASONS[i]].accent : "rgba(255,255,255,0.6)";
    ctx.beginPath();
    ctx.arc(880 + i * 22, b.y + 30, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#2e4a22";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  return { endDay: { x: 1030, y: b.y + 9, w: 120, h: 40 }, shop: { x: 1160, y: b.y + 9, w: 100, h: 40 } };
}

function drawCalendar(ctx, state) {
  const c = LAYOUT.calendar;
  const s = season(state);
  ctx.fillStyle = "#f7ecd2";
  ctx.fillRect(c.x, c.y, c.w, c.h);
  text(ctx, `📅 ${s} calendar —`, 16, c.y + 23, 14, "#6b4f1d", "bold");
  const startX = 190;
  const cellW = 92;
  const din = dayInSeason(state);
  for (let d = 1; d <= 7; d++) {
    const x = startX + (d - 1) * cellW;
    const isToday = d === din;
    const isPast = d < din;
    ctx.fillStyle = isToday ? "#ffd23f" : isPast ? "#d8cba8" : "#fffdf0";
    rr(ctx, x, c.y + 6, cellW - 6, 34, 6);
    ctx.fill();
    ctx.strokeStyle = isToday ? "#b8860b" : "#b99b5f";
    ctx.lineWidth = isToday ? 2.5 : 1;
    ctx.stroke();
    text(ctx, `${s.slice(0, 3)} ${d}`, x + (cellW - 6) / 2, c.y + 17, 12, "#2e4a22", isToday ? "bold" : "normal", "center");
    text(ctx, isToday ? "today" : isPast ? "done" : "·", x + (cellW - 6) / 2, c.y + 31, 10, "#6b4f1d", "normal", "center");
  }
  const daysLeft = daysLeftInSeason(state);
  text(ctx, `${daysLeft} day${daysLeft === 1 ? "" : "s"} left in ${s} — ${daysLeft === 1 ? "last chance for in-season crops!" : "plant in-season crops for double growth"}`, 860, c.y + 23, 13, "#6b4f1d", "italic");
}

function drawLeftPanel(ctx, state) {
  const p = LAYOUT.leftPanel;
  panel(ctx, p.x, p.y, p.w, p.h, "🧰 TOOLS & SEEDS");
  let y = p.y + 44;
  // Tools
  const tools = [
    { id: "can", label: "Watering Can", key: "W", icon: "💧" },
    { id: "harvest", label: "Harvest Hands", key: "H", icon: "🧺" },
  ];
  const toolBoxes = [];
  for (const t of tools) {
    const active = state.tool === t.id;
    ctx.fillStyle = active ? "#cfe8a8" : "#fffdf0";
    rr(ctx, p.x + 10, y, p.w - 20, 34, 7);
    ctx.fill();
    ctx.strokeStyle = active ? "#4a8f33" : "#b99b5f";
    ctx.lineWidth = active ? 2.5 : 1;
    ctx.stroke();
    text(ctx, `${t.icon} ${t.label}`, p.x + 18, y + 17, 13, "#2e4a22", active ? "bold" : "normal");
    text(ctx, `[${t.key}]`, p.x + p.w - 18, y + 17, 11, "#6b4f1d", "normal", "right");
    toolBoxes.push({ id: t.id, x: p.x + 10, y, w: p.w - 20, h: 34 });
    y += 42;
  }
  // Seed pouch
  text(ctx, "🌰 SEED POUCH", p.x + 10, y + 8, 13, "#6b4f1d", "bold");
  y += 26;
  const seedBoxes = [];
  for (const crop of CROP_LIST) {
    const have = state.seeds[crop.id] || 0;
    const selected = state.tool === "seed" && state.selectedSeed === crop.id;
    const inSeason = crop.seasons.includes(season(state));
    ctx.fillStyle = selected ? "#ffe9a8" : have > 0 ? "#fffdf0" : "#efe8d2";
    rr(ctx, p.x + 10, y, p.w - 20, 44, 7);
    ctx.fill();
    ctx.strokeStyle = selected ? "#b8860b" : "#b99b5f";
    ctx.lineWidth = selected ? 2.5 : 1;
    ctx.stroke();
    text(ctx, crop.icon, p.x + 20, y + 16, 16, "#2e4a22", "normal", "center");
    text(ctx, crop.name, p.x + 34, y + 12, 13, have > 0 ? "#2e4a22" : "#8a7a5a", "bold");
    text(ctx, `${crop.growDays}d · ${crop.seedPrice}🪙${inSeason ? " · ★ in season" : ""}`, p.x + 34, y + 30, 11, "#6b4f1d");
    text(ctx, `×${have}`, p.x + p.w - 20, y + 22, 15, have > 0 ? "#2e4a22" : "#a08a60", "bold", "right");
    seedBoxes.push({ id: crop.id, x: p.x + 10, y, w: p.w - 20, h: 44 });
    y += 50;
  }
  text(ctx, "Click a seed, then a bed to plant.", p.x + 10, y + 12, 11, "#6b4f1d", "italic");
  text(ctx, "Keys 1–7 pick seeds.", p.x + 10, y + 28, 11, "#6b4f1d", "italic");
  return { toolBoxes, seedBoxes };
}

function drawRightPanel(ctx, state) {
  const p = LAYOUT.rightPanel;
  panel(ctx, p.x, p.y, p.w, p.h, "🧺 HARVEST BASKET");
  let y = p.y + 44;
  const entries = Object.entries(state.harvest);
  const basketBoxes = [];
  if (entries.length === 0) {
    text(ctx, "Nothing harvested yet.", p.x + 14, y + 10, 12, "#8a7a5a", "italic");
    text(ctx, "Ripe crops glow — click them", p.x + 14, y + 28, 12, "#8a7a5a", "italic");
    text(ctx, "with Harvest Hands (H).", p.x + 14, y + 44, 12, "#8a7a5a", "italic");
    y += 66;
  } else {
    for (const [id, count] of entries) {
      const crop = CROPS[id];
      ctx.fillStyle = "#fffdf0";
      rr(ctx, p.x + 10, y, p.w - 20, 36, 7);
      ctx.fill();
      ctx.strokeStyle = "#b99b5f";
      ctx.lineWidth = 1;
      ctx.stroke();
      text(ctx, `${crop.icon} ${crop.name}`, p.x + 18, y + 18, 13, "#2e4a22", "bold");
      text(ctx, `×${count}  ·  ${crop.sellPrice}🪙 each`, p.x + p.w - 18, y + 18, 12, "#6b4f1d", "normal", "right");
      basketBoxes.push({ id, x: p.x + 10, y, w: p.w - 20, h: 36 });
      y += 42;
    }
    const total = entries.reduce((a, [id, n]) => a + n * CROPS[id].sellPrice, 0);
    text(ctx, `Basket value: ${total} coins`, p.x + 14, y + 10, 13, "#2e4a22", "bold");
    y += 30;
  }
  // Sell all button
  const sellBtn = { x: p.x + 10, y, w: p.w - 20, h: 36 };
  const canSell = entries.length > 0;
  ctx.fillStyle = canSell ? "#4a8f33" : "#b9b09a";
  rr(ctx, sellBtn.x, sellBtn.y, sellBtn.w, sellBtn.h, 8);
  ctx.fill();
  text(ctx, "💰 Sell all harvest", sellBtn.x + sellBtn.w / 2, sellBtn.y + 19, 14, "#ffffff", "bold", "center");
  y += 52;
  // Crop guide: selected seed details
  text(ctx, "📖 CROP GUIDE", p.x + 10, y + 8, 13, "#6b4f1d", "bold");
  y += 30;
  const crop = CROPS[state.selectedSeed];
  ctx.fillStyle = "#f2ead0";
  rr(ctx, p.x + 10, y, p.w - 20, 150, 8);
  ctx.fill();
  text(ctx, `${crop.icon} ${crop.name}`, p.x + 22, y + 18, 16, "#2e4a22", "bold");
  text(ctx, crop.blurb, p.x + 22, y + 42, 12, "#4a6b3a", "italic");
  const factor = crop.seasons.includes(season(state)) ? "★ in season — grows 2×" : crop.seasons.includes("Winter") || season(state) !== "Winter" ? "grows slowly now" : "withers in winter!";
  text(ctx, `Grows: ${crop.growDays} watered days`, p.x + 22, y + 66, 12, "#2e4a22");
  text(ctx, `Yield: ${crop.yield} per plant`, p.x + 22, y + 84, 12, "#2e4a22");
  text(ctx, `Seed ${crop.seedPrice}🪙 · sells ${crop.sellPrice}🪙`, p.x + 22, y + 102, 12, "#2e4a22");
  text(ctx, `Best in: ${crop.seasons.join(", ")}`, p.x + 22, y + 120, 12, "#2e4a22");
  text(ctx, factor, p.x + 22, y + 138, 12, "#8a5a00", "bold");
  y += 166;
  // Garden summary
  const sum = gardenSummary(state);
  text(ctx, "🌿 GARDEN", p.x + 10, y + 8, 13, "#6b4f1d", "bold");
  y += 28;
  text(ctx, `Planted: ${sum.planted}/${state.plots.length} beds`, p.x + 14, y + 8, 12, "#2e4a22");
  text(ctx, `Ripe now: ${sum.ripe}  ·  Thirsty: ${sum.dry}`, p.x + 14, y + 26, 12, "#2e4a22");
  text(ctx, `Earned all time: ${state.totalEarned}🪙`, p.x + 14, y + 44, 12, "#2e4a22");
  text(ctx, `Harvested: ${state.totalHarvested} crops`, p.x + 14, y + 62, 12, "#2e4a22");
  // Log — only when the panel still has room, so long baskets never clip it.
  y += 86;
  if (y + 60 < p.y + p.h) {
    text(ctx, "📰 GARDEN NEWS", p.x + 10, y + 8, 13, "#6b4f1d", "bold");
    y += 26;
    for (const line of state.log.slice(0, 4)) {
      text(ctx, line.length > 40 ? line.slice(0, 40) + "…" : line, p.x + 14, y + 8, 11, "#5a6b4a");
      y += 18;
    }
  }
  return { sellBtn, basketBoxes };
}

function drawShopOverlay(ctx, state) {
  // Dim the garden behind the shop.
  ctx.fillStyle = "rgba(30, 45, 20, 0.55)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 560;
  const h = 480;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2;
  ctx.fillStyle = "#fffdf0";
  rr(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = "#b8860b";
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, "🌻 Seed Shop", x + w / 2, y + 30, 24, "#2e4a22", "bold", "center");
  text(ctx, `You have ${state.coins} coins — in-season seeds grow twice as fast`, x + w / 2, y + 56, 13, "#6b4f1d", "center");
  let rowY = y + 84;
  const buyBoxes = [];
  for (const crop of CROP_LIST) {
    const have = state.seeds[crop.id] || 0;
    const inSeason = crop.seasons.includes(season(state));
    ctx.fillStyle = "#f7f0da";
    rr(ctx, x + 24, rowY, w - 48, 44, 8);
    ctx.fill();
    text(ctx, `${crop.icon} ${crop.name}`, x + 40, rowY + 22, 15, "#2e4a22", "bold");
    text(ctx, `${crop.growDays}d · yield ${crop.yield} · sells ${crop.sellPrice}🪙${inSeason ? " · ★ in season" : ""}`, x + 40, rowY + 36, 11, "#6b4f1d");
    text(ctx, `own ×${have}`, x + w - 170, rowY + 22, 13, "#2e4a22", "normal", "center");
    for (let k = 0; k < 2; k++) {
      const n = k === 0 ? 1 : 5;
      const bx = x + w - 130 + k * 56;
      const afford = state.coins >= crop.seedPrice * n;
      ctx.fillStyle = afford ? "#4a8f33" : "#b9b09a";
      rr(ctx, bx, rowY + 7, 50, 30, 7);
      ctx.fill();
      text(ctx, `+${n} · ${crop.seedPrice * n}🪙`, bx + 25, rowY + 23, 11, "#fff", "bold", "center");
      buyBoxes.push({ id: crop.id, count: n, x: bx, y: rowY + 7, w: 50, h: 30 });
    }
    rowY += 52;
  }
  const closeBtn = { x: x + w / 2 - 70, y: y + h - 52, w: 140, h: 36 };
  ctx.fillStyle = "#6b4f1d";
  rr(ctx, closeBtn.x, closeBtn.y, closeBtn.w, closeBtn.h, 8);
  ctx.fill();
  text(ctx, "Close shop  [S]", closeBtn.x + closeBtn.w / 2, closeBtn.y + 19, 14, "#fff", "bold", "center");
  return { buyBoxes, closeBtn };
}

function drawWeatherFx(ctx, state, time) {
  const s = season(state);
  ctx.save();
  if (s === "Winter") {
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (let i = 0; i < 40; i++) {
      const x = ((i * 137.5 + time * 0.02) % VIEW_W);
      const y = ((i * 89.3 + time * 0.05) % VIEW_H);
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (s === "Autumn") {
    ctx.fillStyle = "rgba(201, 106, 46, 0.7)";
    for (let i = 0; i < 14; i++) {
      const x = ((i * 173.3 + time * 0.03) % VIEW_W);
      const y = ((i * 211.7 + time * 0.04) % VIEW_H);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time / 900 + i);
      ctx.fillRect(-4, -2, 8, 4);
      ctx.restore();
    }
  } else if (state.weather === "Rainy") {
    ctx.strokeStyle = "rgba(120, 160, 220, 0.5)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 50; i++) {
      const x = ((i * 151.7 + time * 0.35) % (VIEW_W + 40)) - 20;
      const y = ((i * 97.1 + time * 0.6) % VIEW_H);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6, y + 14);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    if (p.kind === "drop") {
      ctx.fillStyle = `rgba(90, 170, 230, ${p.life})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === "spark") {
      ctx.fillStyle = `rgba(255, 220, 80, ${p.life})`;
      ctx.font = "14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("✦", p.x, p.y);
    } else if (p.kind === "coin") {
      ctx.fillStyle = `rgba(217, 168, 60, ${p.life})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff3c4";
      ctx.font = "bold 8px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("$", p.x, p.y + 3);
    }
  }
}

// ---- main draw ------------------------------------------------------------

export function drawGame(ctx, state, time, mouse, particles) {
  const s = season(state);
  const colors = SEASON_COLORS[s];
  // Sky + grass
  ctx.fillStyle = colors.sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = colors.grass;
  ctx.fillRect(0, LAYOUT.calendar.y + LAYOUT.calendar.h, VIEW_W, VIEW_H - 104);
  // Soft grass texture
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  for (let i = 0; i < 60; i++) {
    const x = (i * 211.3) % VIEW_W;
    const y = 120 + ((i * 97.7) % 620);
    ctx.beginPath();
    ctx.ellipse(x, y, 26, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const topBtns = drawTopBar(ctx, state);
  drawCalendar(ctx, state);
  const leftHits = drawLeftPanel(ctx, state);
  const rightHits = drawRightPanel(ctx, state);

  // Garden beds
  const g = LAYOUT.garden;
  ctx.fillStyle = "rgba(0,0,0,0.12)";
  rr(ctx, g.x - 6, g.y - 6, g.w + 12, g.h + 12, 14);
  ctx.fill();
  ctx.fillStyle = "#8a6b3f";
  rr(ctx, g.x, g.y, g.w, g.h, 10);
  ctx.fill();
  for (let row = 0; row < PLOT_ROWS; row++) {
    for (let col = 0; col < PLOT_COLS; col++) {
      const i = row * PLOT_COLS + col;
      const p = state.plots[i];
      const r = plotRect(col, row);
      ctx.fillStyle = soilColor(p.moisture);
      rr(ctx, r.x, r.y, r.w, r.h, 9);
      ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.25)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Furrow lines
      ctx.strokeStyle = "rgba(0,0,0,0.14)";
      ctx.lineWidth = 1;
      for (let f = 1; f <= 3; f++) {
        ctx.beginPath();
        ctx.moveTo(r.x + 6, r.y + (r.h / 4) * f);
        ctx.lineTo(r.x + r.w - 6, r.y + (r.h / 4) * f);
        ctx.stroke();
      }
      // Moisture badge
      if (p.moisture > 60) {
        text(ctx, "💧", r.x + r.w - 14, r.y + 14, 13, "#fff", "normal", "center");
      } else if (p.cropId && p.moisture <= 0) {
        text(ctx, "🏜️", r.x + r.w - 14, r.y + 14, 13, "#fff", "normal", "center");
      }
      // Hover highlight
      if (mouse && mouse.x >= r.x && mouse.x <= r.x + r.w && mouse.y >= r.y && mouse.y <= r.y + r.h) {
        ctx.fillStyle = "rgba(255, 240, 120, 0.25)";
        rr(ctx, r.x, r.y, r.w, r.h, 9);
        ctx.fill();
      }
      // Crop
      if (p.cropId) {
        const crop = CROPS[p.cropId];
        const stage = growthStage(crop, p.progress);
        drawCrop(ctx, crop, stage, r.cx, r.y + r.h - 14, 46, time, p.withered);
        if (stage === 3) {
          text(ctx, "RIPE!", r.cx, r.y + 16, 11, "#fff3c4", "bold", "center");
        } else {
          text(ctx, stageName(stage), r.cx, r.y + 14, 10, "rgba(255,255,255,0.85)", "normal", "center");
        }
      } else if (p.withered) {
        drawCrop(ctx, null, 0, r.cx, r.y + r.h - 14, 46, time, true);
        text(ctx, "withered — click to clear", r.cx, r.y + 14, 8, "#fff", "normal", "center");
      } else {
        text(ctx, "empty bed", r.cx, r.y + r.h / 2, 11, "rgba(255,255,255,0.5)", "italic", "center");
      }
      // Plot number, tiny
      text(ctx, `${i + 1}`, r.x + 8, r.y + 12, 9, "rgba(255,255,255,0.55)", "normal");
    }
  }

  drawGardener(ctx, state, time, mouse);
  drawWeatherFx(ctx, state, time);
  drawParticles(ctx, particles);

  // Hint bar
  const hb = LAYOUT.hintBar;
  ctx.fillStyle = "rgba(46, 74, 34, 0.92)";
  ctx.fillRect(hb.x, hb.y, hb.w, hb.h);
  text(ctx, "Click a bed to plant / water / harvest  •  [W] can  [H] harvest  [1–7] seeds  [S] shop  [E] end day  [M] sound", 16, hb.y + 18, 13, "#e8f2d8");
  text(ctx, `${ripeCount(state)} ripe  •  ${harvestCount(state)} in basket  •  ${seedCount(state)} seeds`, VIEW_W - 16, hb.y + 18, 13, "#ffd23f", "bold", "right");

  // End Day + Shop buttons (drawn last so they sit on top)
  const eb = topBtns.endDay;
  ctx.fillStyle = "#4a8f33";
  rr(ctx, eb.x, eb.y, eb.w, eb.h, 9);
  ctx.fill();
  ctx.strokeStyle = "#2e5a1e";
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, "🌙 End Day [E]", eb.x + eb.w / 2, eb.y + 21, 14, "#fff", "bold", "center");
  const sb = topBtns.shop;
  ctx.fillStyle = "#b8860b";
  rr(ctx, sb.x, sb.y, sb.w, sb.h, 9);
  ctx.fill();
  ctx.strokeStyle = "#7a5a00";
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, "🛒 Shop [S]", sb.x + sb.w / 2, sb.y + 21, 14, "#fff", "bold", "center");

  // Watering-can cursor follows the mouse when the can is the tool.
  if (mouse && state.tool === "can" && !state.shopOpen) {
    drawWateringCan(ctx, mouse.x + 14, mouse.y - 6, 0.8, true);
  }

  let shopHits = null;
  if (state.shopOpen) shopHits = drawShopOverlay(ctx, state);

  return { endDayBtn: eb, shopBtn: sb, leftHits, rightHits, shopHits };
}
