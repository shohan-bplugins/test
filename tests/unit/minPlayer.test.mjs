import test from "node:test";
import assert from "node:assert/strict";
import { isPlayerCurrent } from "../../scripts/min-player.mjs";

// Stores load the minified file, so a stale one ships old player code.
test("svp-player.min.js matches svp-player.js (npm run min-player)", async () => {
  assert.ok(await isPlayerCurrent(), "out of date: run npm run min-player");
});
