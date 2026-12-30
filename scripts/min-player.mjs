/**
 * Minify the storefront player: assets/svp-player.js (the file to edit) →
 * assets/svp-player.min.js (the file stores load, about half the download).
 *
 * Runs by itself on `npm run dev` (and again on every save), `npm run build`
 * and `npm run deploy`. By hand:
 *   npm run min-player
 *   npm run check-min-player     # exit 1 when the minified file is out of date
 */
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { transformWithEsbuild } from "vite";

const ASSETS = new URL("../extensions/star-video-player/assets/", import.meta.url);
export const PLAYER_SRC = fileURLToPath(new URL("svp-player.js", ASSETS));
export const PLAYER_MIN = fileURLToPath(new URL("svp-player.min.js", ASSETS));

export async function minifyPlayer() {
  const { code } = await transformWithEsbuild(
    await readFile(PLAYER_SRC, "utf8"),
    PLAYER_SRC,
    {
      minify: true,
      // The source already uses optional chaining, so this drops no browser.
      target: "es2020",
      sourcemap: false,
      legalComments: "none",
    },
  );
  return `/* Generated from svp-player.js by scripts/min-player.mjs. Do not edit. */\n${code}`;
}

const readMin = () => readFile(PLAYER_MIN, "utf8").catch(() => null);

export async function isPlayerCurrent() {
  return (await readMin()) === (await minifyPlayer());
}

/** Writes only when the result changed, so watchers aren't woken for nothing. */
export async function writePlayer() {
  const code = await minifyPlayer();
  if ((await readMin()) === code) return false;
  await writeFile(PLAYER_MIN, code);
  return true;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--check")) {
    if (!(await isPlayerCurrent())) {
      console.error("svp-player.min.js is out of date. Run: npm run min-player");
      process.exit(1);
    }
    console.log("svp-player.min.js is up to date");
  } else {
    console.log((await writePlayer()) ? "svp-player.min.js written" : "svp-player.min.js unchanged");
  }
}
