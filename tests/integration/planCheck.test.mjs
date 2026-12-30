// The live plan check every admin page waits for, and what it hands back.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fakeAdmin, stubPrisma } from "../support/fakes.mjs";
import { verifyShopPlan, withVerifiedPlan } from "../../app/utils/planSync.server.js";

const PLANS = [
  { id: "plan-free", name: "Free", cradit: 5 },
  { id: "plan-pro", name: "Pro", cradit: 50 },
];
const GID = "gid://shopify/AppSubscription/9";
const subs = (...list) => ({
  data: { currentAppInstallation: { activeSubscriptions: list } },
});
const PRO = { id: GID, name: "Pro", status: "ACTIVE" };

// A one-row Users table whose updates stick.
function db(t, row, { plans = PLANS } = {}) {
  const state = { row, writes: 0 };
  stubPrisma(t, {
    users: {
      findUnique: async () => (state.row ? { ...state.row } : null),
      update: async ({ data }) => {
        state.writes++;
        state.row = { ...state.row, ...data };
        return state.row;
      },
    },
    plans: {
      findMany: async () => {
        if (!plans) throw new Error("db down");
        return plans;
      },
      findFirst: async ({ where }) => PLANS.find((p) => p.name === where.name) || null,
    },
    charges: { updateMany: async () => ({ count: 1 }) },
  });
  return state;
}
// Results are shared per shop for a few seconds, so each test uses its own.
let n = 0;
const shop = () => `check-${++n}.myshopify.com`;

test("a paid shop in sync reports its plan and subscription, writing nothing", async (t) => {
  const s = db(t, { id: "u", chargeId: "9", planId: "plan-pro", cardits: 50 });
  const r = await verifyShopPlan(fakeAdmin(() => subs(PRO)), shop());
  assert.deepEqual(r, {
    applied: false,
    reason: "in-sync",
    planId: "plan-pro",
    subscription: { id: "9", name: "Pro", status: "active" },
  });
  assert.equal(s.writes, 0);
});

test("an active subscription the row missed is applied", async (t) => {
  const s = db(t, { id: "u", chargeId: null, planId: "plan-free", cardits: 5 });
  const r = await verifyShopPlan(fakeAdmin(() => subs(PRO)), shop());
  assert.equal(r.applied, true);
  assert.equal(r.subscription.name, "Pro");
  assert.deepEqual([s.row.planId, s.row.cardits, s.row.chargeId], ["plan-pro", 50, "9"]);
});

test("a cancelled shop drops to Free", async (t) => {
  const s = db(t, { id: "u", chargeId: "9", planId: "plan-pro", cardits: 50 });
  const admin = fakeAdmin((q) =>
    q.includes("SubscriptionStatus")
      ? { data: { node: { id: GID, status: "CANCELLED" } } }
      : subs(),
  );
  const r = await verifyShopPlan(admin, shop());
  assert.equal(r.applied, true);
  assert.equal(r.subscription, undefined);
  assert.deepEqual([s.row.planId, s.row.cardits, s.row.chargeId], ["plan-free", 5, null]);
});

test("no plan chosen yet is not reported as chosen", async (t) => {
  db(t, { id: "u", chargeId: null, planId: null, cardits: 5 });
  const r = await verifyShopPlan(fakeAdmin(() => subs()), shop());
  assert.equal(r.applied, false);
  assert.ok(!r.planId);
});

test("a failed Shopify or plans lookup never changes the stored plan", async (t) => {
  t.mock.method(console, "error", () => {});
  const row = { id: "u", chargeId: "9", planId: "plan-pro", cardits: 50 };
  const failing = [
    fakeAdmin(() => ({ errors: [{ message: "throttled" }] })),
    fakeAdmin(() => {
      throw new Error("network");
    }),
  ];
  for (const admin of failing) {
    const s = db(t, row);
    const r = await verifyShopPlan(admin, shop());
    assert.deepEqual(r, { applied: false, reason: "error" });
    assert.equal(s.writes, 0);
  }
  const s = db(t, row, { plans: null });
  assert.equal((await verifyShopPlan(fakeAdmin(() => subs()), shop())).reason, "error");
  assert.equal(s.writes, 0);
});

test("an unknown shop is reported even when the other lookups fail", async (t) => {
  db(t, null, { plans: null });
  const admin = fakeAdmin(() => {
    throw new Error("network");
  });
  assert.deepEqual(await verifyShopPlan(admin, shop()), { applied: false, reason: "no-user" });
});

test("withVerifiedPlan reads the row once, and again only after a correction", async (t) => {
  const s = db(t, { id: "u", chargeId: null, planId: "plan-free", cardits: 5 });
  let reads = 0;
  const read = async () => {
    reads++;
    return { ...s.row };
  };
  const same = await withVerifiedPlan(fakeAdmin(() => subs()), shop(), read);
  assert.equal(reads, 1);
  assert.equal(same.user.cardits, 5);

  reads = 0;
  const upgraded = await withVerifiedPlan(fakeAdmin(() => subs(PRO)), shop(), read);
  assert.equal(reads, 2);
  assert.equal(upgraded.user.cardits, 50);
});
