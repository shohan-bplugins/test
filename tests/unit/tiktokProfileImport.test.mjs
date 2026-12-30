import test from "node:test";
import assert from "node:assert/strict";
import { profileImport } from "../../app/utils/cloudAccounts.server.js";

test("TikTok profile import is off in production unless turned on", (t) => {
  const { NODE_ENV, TIKTOK_PROFILE_IMPORT } = process.env;
  t.after(() => {
    for (const [k, v] of Object.entries({ NODE_ENV, TIKTOK_PROFILE_IMPORT })) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });
  const check = (env, flag) => {
    process.env.NODE_ENV = env;
    if (flag === undefined) delete process.env.TIKTOK_PROFILE_IMPORT;
    else process.env.TIKTOK_PROFILE_IMPORT = flag;
    return profileImport("tiktok");
  };
  assert.equal(check("production"), false);
  assert.equal(check("production", ""), false);
  assert.equal(check("production", "on"), true);
  assert.equal(check("development"), true);
  assert.equal(check("development", "off"), false);
  // Each platform has its own switch; other providers have no profiles.
  process.env.NODE_ENV = "production";
  process.env.TIKTOK_PROFILE_IMPORT = "on";
  assert.equal(profileImport("instagram"), false);
  assert.equal(profileImport("gdrive"), false);
});
