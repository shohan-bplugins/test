/*
 * Zero-dependency test runner.
 *
 * The project has no test framework, and adding one (Vitest, Jest) is a
 * dependency decision for the owner. Until then this script gets real,
 * executable tests out of what is already installed:
 *
 *   esbuild   — ships with Vite. Bundles each tests/**\/*.test.ts with the
 *               tsconfig `~/*` path alias, so app code is imported exactly as
 *               the app imports it.
 *   node:test — Node's built-in runner and assertion library.
 *
 * Server modules that would open a database or need Shopify credentials are
 * swapped for in-memory fakes at bundle time (see MOCKS below), so the suite
 * never touches MongoDB, Shopify, or the network.
 *
 *   npm test                 run everything
 *   npm test -- hotspots     run test files whose path contains "hotspots"
 */
import { build } from "esbuild";
import { spawnSync } from "node:child_process";
import { readdirSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const testsDir = path.join(root, "tests");
const outDir = path.join(root, "node_modules", ".cache", "app-tests");

const MOCKS = {
  [path.join(root, "app", "db.server.ts")]: path.join(testsDir, "mocks", "db.server.ts"),
  [path.join(root, "app", "shopify.server.ts")]: path.join(testsDir, "mocks", "shopify.server.ts"),
  [path.join(root, "app", "lib", "swipeone.server.ts")]: path.join(testsDir, "mocks", "swipeone.server.ts"),
};

function findTests(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return name === "mocks" ? [] : findTests(full);
    return name.endsWith(".test.ts") ? [full] : [];
  });
}

const filter = process.argv[2];
const entries = findTests(testsDir).filter((f) => !filter || f.includes(filter));
if (entries.length === 0) {
  console.error(`No test files${filter ? ` matching "${filter}"` : ""}.`);
  process.exit(1);
}

rmSync(outDir, { recursive: true, force: true });

const mockPlugin = {
  name: "mocks",
  setup(b) {
    b.onResolve({ filter: /(db|shopify|swipeone)\.server$/ }, async (args) => {
      if (args.pluginData?.skipMocks) return undefined;
      const resolved = await b.resolve(args.path, {
        resolveDir: args.resolveDir,
        kind: args.kind,
        importer: args.importer,
        pluginData: { skipMocks: true },
      });
      const mock = MOCKS[resolved.path];
      return mock ? { path: mock } : resolved;
    });
  },
};

await build({
  entryPoints: entries,
  outdir: outDir,
  outbase: testsDir,
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  packages: "external",
  jsx: "automatic",
  tsconfig: path.join(root, "tsconfig.json"),
  outExtension: { ".js": ".mjs" },
  plugins: [mockPlugin],
  logLevel: "warning",
});

const outputs = entries.map((e) =>
  path.join(outDir, path.relative(testsDir, e).replace(/\.ts$/, ".mjs")),
);

const result = spawnSync(process.execPath, ["--test", "--test-reporter=spec", ...outputs], {
  stdio: "inherit",
  cwd: root,
  env: { ...process.env, NODE_ENV: "test" },
});
process.exit(result.status ?? 1);
