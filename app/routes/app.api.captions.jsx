import { json } from "@remix-run/node";
import { createHash } from "node:crypto";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import { sanitizeVideoRecord } from "../utils/sanitize";
import { countCues } from "../utils/captions";

// The subtitle picker's library: every caption file already used on one of
// this shop's players, so a merchant can reuse a translation on another player
// without finding the original file again.
//
// Caption tracks are stored inline (WebVTT text) on each player rather than in
// Shopify Files — Files doesn't take .srt/.vtt — so the library is built from
// the players themselves. Identical files on several players are listed once,
// with every player that uses them.

const MAX_ITEMS = 300;

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);

  const players = await prisma.video.findMany({
    where: { shop: session.shop },
    select: { id: true, title: true, data: true, updatedAt: true },
    orderBy: { updatedAt: "desc" },
  });

  const byContent = new Map();
  for (const stored of players) {
    // Same clean-on-the-way-out pass the editor's loader uses.
    const player = sanitizeVideoRecord(stored);
    const tracks = player?.data?.captions?.tracks;
    if (!Array.isArray(tracks)) continue;

    for (const track of tracks) {
      const content = typeof track?.content === "string" ? track.content : "";
      if (!content) continue;
      const id = createHash("sha1").update(content).digest("hex").slice(0, 16);
      let item = byContent.get(id);
      if (!item) {
        if (byContent.size >= MAX_ITEMS) continue;
        item = {
          id,
          filename: track.filename || "",
          srclang: track.srclang || "",
          label: track.label || "",
          content,
          cues: countCues(content),
          size: content.length,
          updatedAt: player.updatedAt,
          players: [],
        };
        byContent.set(id, item);
      }
      if (!item.players.some((p) => p.id === player.id)) {
        item.players.push({ id: player.id, title: player.title || "" });
      }
    }
  }

  return json({ items: [...byContent.values()] });
};
