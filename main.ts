// main.ts — hands Verdant Acres in: copies game/ and screenshots/ from this
// repository into the output directory and writes /output/dossier.json with
// buildDossier from vendor/makefun-game.ts. Standard library only; runs on
// Node 22+ with no network and no installs.

import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The dossier's source text is capped at 160 KiB, per the competition rules.
const TEXT_MAX_BYTES = 163840;

async function main(): Promise<void> {
  mkdirSync(outDir, { recursive: true });
  mkdirSync(join(outDir, "game"), { recursive: true });
  mkdirSync(join(outDir, "screenshots"), { recursive: true });

  cpSync(join(repoRoot, "game"), join(outDir, "game"), { recursive: true });
  cpSync(join(repoRoot, "screenshots"), join(outDir, "screenshots"), {
    recursive: true,
  });

  const dossier = await buildDossier(outDir, {
    text_max_bytes: TEXT_MAX_BYTES,
  });
  writeFileSync(join(outDir, "dossier.json"), dossier);
}

await main();
