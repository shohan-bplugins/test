// One-off backfill for VideoPlay.isProductPage.
//
// The dashboard used to work out "was this a product-page play?" at read time by
// matching pageUrl/referrer with `contains`, which compiles to an unanchored
// $regex — unindexable, so every dashboard load did a full collection scan.
// That decision is now made once, at write time, in app/routes/app.api.track.jsx.
//
// Rows written before that change have isProductPage unset. This script fills
// them in using the same rule, in batches, so the dashboard's product-vs-player
// split stays correct for historical data.
//
// Run once, after `npx prisma db push`:
//
//   node scripts/backfill-is-product-page.mjs
//   node scripts/backfill-is-product-page.mjs --dry-run
//
// Safe to re-run: it only touches rows where isProductPage is still null.

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const DRY_RUN = process.argv.includes("--dry-run");
const BATCH = 1000;

const isProductPage = (row) =>
  (row.pageUrl || "").includes("/products/") ||
  (row.referrer || "").includes("/products/");

async function main() {
  const remaining = await prisma.videoPlay.count({
    where: { isProductPage: null },
  });
  console.log(
    `${remaining} row(s) need backfilling${DRY_RUN ? " (dry run — nothing will be written)" : ""}`,
  );
  if (!remaining) return;

  let done = 0;
  let productCount = 0;

  for (;;) {
    const rows = await prisma.videoPlay.findMany({
      where: { isProductPage: null },
      select: { id: true, pageUrl: true, referrer: true },
      take: BATCH,
    });
    if (!rows.length) break;

    const product = rows.filter(isProductPage).map((r) => r.id);
    const other = rows.filter((r) => !isProductPage(r)).map((r) => r.id);
    productCount += product.length;

    if (!DRY_RUN) {
      if (product.length) {
        await prisma.videoPlay.updateMany({
          where: { id: { in: product } },
          data: { isProductPage: true },
        });
      }
      if (other.length) {
        await prisma.videoPlay.updateMany({
          where: { id: { in: other } },
          data: { isProductPage: false },
        });
      }
    }

    done += rows.length;
    console.log(`  ${done}/${remaining}`);

    // A dry run never clears the null filter, so the same batch would repeat.
    if (DRY_RUN) break;
  }

  console.log(
    `done — ${productCount} of ${done} classified as product-page plays`,
  );
}

main()
  .catch((e) => {
    console.error("backfill failed:", e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
