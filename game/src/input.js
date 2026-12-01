// input.js — mouse and keyboard for Verdant Acres. Clicks are resolved
// against the hit regions render.js returns, so buttons, seeds, beds and
// the shop all answer at once.

import { CROP_LIST } from "./crops.js";
import { plotAt } from "./render.js";
import { plantSeed, waterPlot, harvestPlot, clearWithered, sellAllHarvest, buySeeds, endDay, plotCrop, isRipe } from "./state.js";
import { sfx, setMuted, isMuted, unlockAudio } from "./audio.js";

export function attachInput(canvas, state, hooks) {
  const mouse = { x: -100, y: -100 };
  let hits = null;

  function canvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
  }

  function inside(box, p) {
    return p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y && p.y <= box.y + box.h;
  }

  function spawnDrops(x, y) {
    for (let i = 0; i < 12; i++) {
      hooks.addParticle({
        kind: "drop",
        x: x + (Math.random() - 0.5) * 60,
        y: y - Math.random() * 40,
        vy: 90 + Math.random() * 80,
        life: 1,
      });
    }
  }

  function spawnSparks(x, y) {
    for (let i = 0; i < 8; i++) {
      hooks.addParticle({
        kind: "spark",
        x: x + (Math.random() - 0.5) * 50,
        y: y + (Math.random() - 0.5) * 30,
        vy: -30 - Math.random() * 30,
        life: 1,
      });
    }
  }

  function clickPlot(index, p) {
    const plot = state.plots[index];
    if (plot.withered) {
      clearWithered(state, index);
      sfx.click();
      return;
    }
    if (state.tool === "can") {
      if (waterPlot(state, index)) {
        sfx.water();
        spawnDrops(p.x, p.y - 20);
      } else {
        sfx.error();
      }
    } else if (state.tool === "seed") {
      if (plantSeed(state, index)) {
        sfx.plant();
        spawnSparks(p.x, p.y);
      } else {
        sfx.error();
      }
    } else if (state.tool === "harvest") {
      if (isRipe(state, index)) {
        harvestPlot(state, index);
        sfx.harvest();
        spawnSparks(p.x, p.y);
      } else if (plotCrop(state, index)) {
        sfx.error();
      }
    }
  }

  canvas.addEventListener("mousemove", (e) => {
    const p = canvasPos(e);
    mouse.x = p.x;
    mouse.y = p.y;
  });

  canvas.addEventListener("mouseleave", () => {
    mouse.x = -100;
    mouse.y = -100;
  });

  canvas.addEventListener("click", (e) => {
    unlockAudio();
    const p = canvasPos(e);
    if (!hits) return;
    // Shop overlay eats all clicks while open.
    if (state.shopOpen && hits.shopHits) {
      const sh = hits.shopHits;
      if (inside(sh.closeBtn, p)) {
        state.shopOpen = false;
        sfx.click();
        return;
      }
      for (const b of sh.buyBoxes) {
        if (inside(b, p)) {
          if (buySeeds(state, b.id, b.count)) sfx.buy();
          else sfx.error();
          return;
        }
      }
      return;
    }
    if (inside(hits.endDayBtn, p)) {
      hooks.endDay();
      return;
    }
    if (inside(hits.shopBtn, p)) {
      state.shopOpen = true;
      sfx.click();
      return;
    }
    for (const t of hits.leftHits.toolBoxes) {
      if (inside(t, p)) {
        state.tool = t.id;
        sfx.click();
        return;
      }
    }
    for (const s of hits.leftHits.seedBoxes) {
      if (inside(s, p)) {
        state.tool = "seed";
        state.selectedSeed = s.id;
        sfx.click();
        return;
      }
    }
    if (inside(hits.rightHits.sellBtn, p)) {
      const earned = sellAllHarvest(state);
      if (earned > 0) sfx.coin();
      else sfx.error();
      return;
    }
    const index = plotAt(p.x, p.y);
    if (index >= 0) clickPlot(index, p);
  });

  window.addEventListener("keydown", (e) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === "w") {
      state.tool = "can";
      sfx.click();
    } else if (k === "h") {
      state.tool = "harvest";
      sfx.click();
    } else if (k === "s") {
      state.shopOpen = !state.shopOpen;
      sfx.click();
    } else if (k === "e") {
      hooks.endDay();
    } else if (k === "m") {
      setMuted(!isMuted());
    } else if (k === "escape") {
      state.shopOpen = false;
    } else if (k >= "1" && k <= "7") {
      const crop = CROP_LIST[Number(k) - 1];
      if (crop) {
        state.tool = "seed";
        state.selectedSeed = crop.id;
        sfx.click();
      }
    }
  });

  return {
    mouse,
    setHits(next) {
      hits = next;
    },
  };
}
