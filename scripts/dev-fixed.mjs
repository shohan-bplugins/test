#!/usr/bin/env node
/*
 * `npm run dev`, but on a FIXED https address instead of a new random
 * trycloudflare.com one each run. Google sign-in (Drive picker) and the
 * Dropbox Chooser only work from addresses registered in their consoles, so a
 * stable dev address is needed to test them locally.
 *
 * Uses Tailscale Funnel (free): your Mac's permanent name on your tailnet,
 * e.g. https://my-mac.tail1234.ts.net, publicly reachable over HTTPS.
 *
 * One-time setup: install Tailscale, sign in, and run `tailscale funnel 3000`
 * once to approve Funnel. Then just: npm run dev:fixed
 */
import { execFileSync, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { connect } from "node:net";

const PORT = process.env.DEV_PORT || "3000";

// Homebrew formula puts `tailscale` on PATH; the Mac app ships it inside the
// bundle unless "Install CLI" was chosen in its settings.
const CANDIDATES = [
  "tailscale",
  "/opt/homebrew/bin/tailscale",
  "/usr/local/bin/tailscale",
  "/Applications/Tailscale.app/Contents/MacOS/Tailscale",
];

function findTailscale() {
  for (const bin of CANDIDATES) {
    if (bin.startsWith("/") && !existsSync(bin)) continue;
    try {
      execFileSync(bin, ["version"], { stdio: "ignore" });
      return bin;
    } catch {
      /* try the next one */
    }
  }
  return null;
}

function fail(message) {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

const tailscale = findTailscale();
if (!tailscale) {
  fail(
    "Tailscale not found. Install it with `brew install --cask tailscale`, open the app and sign in.",
  );
}

let host;
try {
  const status = JSON.parse(
    execFileSync(tailscale, ["status", "--json"], { encoding: "utf8" }),
  );
  if (status.BackendState !== "Running") {
    fail("Tailscale is not connected. Open the Tailscale app and sign in.");
  }
  host = String(status.Self?.DNSName || "").replace(/\.$/, "");
} catch (err) {
  fail(`Could not read Tailscale status: ${err.message}`);
}
if (!host) fail("Tailscale did not report a machine name (MagicDNS may be off).");

const url = `https://${host}`;
console.log(`\n▶ Dev app on fixed address: ${url}`);
console.log(
  `  Register it once — Google "Authorized JavaScript origins": ${url}\n` +
    `                     Dropbox "Chooser / Saver domains": ${host}\n`,
);

const child = spawn(
  "npx",
  ["shopify", "app", "dev", "--tunnel-url", `${url}:${PORT}`, ...process.argv.slice(2)],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      NODE_OPTIONS: [process.env.NODE_OPTIONS, "--require ./.shopify-dev-patch.cjs"]
        .filter(Boolean)
        .join(" "),
    },
  },
);
child.on("exit", (code) => process.exit(code ?? 0));

// Point Funnel at the app once it is listening. The CLI's proxy binds to
// "localhost", which on macOS is often IPv6 only ([::1]) — Funnel's default
// target is 127.0.0.1, which then answers every request with a 502. So probe
// both and forward to whichever one actually accepts connections.
function listening(address) {
  return new Promise((resolve) => {
    const socket = connect({ host: address, port: Number(PORT) });
    socket.setTimeout(1000);
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
    socket.once("timeout", () => {
      socket.destroy();
      resolve(false);
    });
  });
}

(async () => {
  for (let i = 0; i < 180; i++) {
    for (const [address, target] of [
      ["::1", `http://[::1]:${PORT}`],
      ["127.0.0.1", `http://127.0.0.1:${PORT}`],
    ]) {
      if (await listening(address)) {
        try {
          execFileSync(tailscale, ["funnel", "--bg", target], { stdio: "ignore" });
          console.log(`\n▶ Tailscale Funnel → ${target} (${url})\n`);
        } catch {
          console.error(
            `\n✖ Could not start Funnel. Run \`tailscale funnel ${PORT}\` once, approve it via the link it prints, then restart.\n`,
          );
        }
        return;
      }
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  console.error(`\n✖ Nothing started listening on port ${PORT}; Funnel not configured.\n`);
})();
