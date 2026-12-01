// main.js — Verdant Acres entry point: the game loop, the day-end banner,
// particles, save/load, and the ?shot= demo presets for screenshots.

import { newGameState, stageDemo, endDay, season, ripeCount } from "./state.js";
import { drawGame, VIEW_W, VIEW_H } from "./render.js";
import { attachInput } from "./input.js";
import { sfx, unlockAudio } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(window.location.search);
const shot = Number(params.get("shot") || "0");
let state = shot >= 1 && shot <= 4 ? stageDemo(shot) : loadGame() || newGameState();

const particles = [];
let banner = null;
let bannerUntil = 0;

function saveGame() {
  try {
    localStorage.setItem("verdant-acres-save", JSON.stringify(state));
  } catch (err) {
    // Storage may be unavailable on hosted pages; the game plays on regardless.
  }
}

function loadGame() {
  try {
    const raw = localStorage.getItem("verdant-acres-save");
    if (!raw) return null;
    const saved = JSON.parse(raw);
    if (!saved || !Array.isArray(saved.plots) || saved.plots.length !== 24) return null;
    return saved;
  } catch (err) {
    return null;
  }
}

function showBanner(text, sub) {
  banner = { text, sub };
  bannerUntil = performance.now() + 2600;
}

function doEndDay() {
  const before = season(state);
  const result = endDay(state);
  saveGame();
  sfx.endDay();
  if (result.newSeason) {
    sfx.newSeason();
    showBanner(`${season(state)} has arrived!`, "In-season crops now grow twice as fast.");
  } else if (result.withered > 0) {
    sfx.wither();
    showBanner(`Day ${state.day} — ${result.withered} crop${result.withered > 1 ? "s" : ""} withered in the cold`, "Clear the beds and plant hardy crops.");
  } else if (result.rained) {
    showBanner(`Day ${state.day} — rain soaked every bed`, `${result.grown} crops grew overnight.`);
  } else {
    showBanner(`Day ${state.day} — ${season(state)}`, `${result.grown} crops grew. Water thirsty beds!`);
  }
  if (ripeCount(state) > 0) {
    showBanner(`Day ${state.day} — ${ripeCount(state)} crop${ripeCount(state) > 1 ? "s are" : " is"} ripe!`, "Harvest with H, then sell from the basket.");
  }
}

const input = attachInput(canvas, state, {
  endDay: doEndDay,
  addParticle(p) {
    particles.push(p);
  },
});

document.addEventListener("pointerdown", unlockAudio, { once: true });
document.addEventListener("keydown", unlockAudio, { once: true });

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  // Particles drift and fade.
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.y += (p.vy || 0) * dt;
    p.life -= dt * 1.4;
    if (p.life <= 0) particles.splice(i, 1);
  }
  const hits = drawGame(ctx, state, now, input.mouse, particles);
  input.setHits(hits);
  // Day banner
  if (banner && now < bannerUntil) {
    const alpha = Math.min(1, (bannerUntil - now) / 400);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "rgba(46, 74, 34, 0.92)";
    const w = 460;
    const x = (VIEW_W - w) / 2;
    ctx.beginPath();
    ctx.roundRect(x, 130, w, 64, 12);
    ctx.fill();
    ctx.fillStyle = "#fff7dd";
    ctx.font = "bold 18px 'Trebuchet MS', Verdana, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(banner.text, VIEW_W / 2, 152);
    ctx.font = "13px 'Trebuchet MS', Verdana, sans-serif";
    ctx.fillStyle = "#d8e8c0";
    ctx.fillText(banner.sub, VIEW_W / 2, 176);
    ctx.restore();
  }
  requestAnimationFrame(frame);
}

if (shot < 1 || shot > 4) {
  // The day banner is a live-play flourish; demo shots skip it so the
  // screenshot shows the beds unobstructed.
  showBanner(`Verdant Acres — ${season(state)}, Day ${state.day}`, "Beds at every stage · can in hand · full baskets");
}
requestAnimationFrame(frame);
