import { loadPlayerSettings } from "../utils/playerSettings.server";

export async function loader({ request }) {
  // Handle preflight requests
if (request.method === "OPTIONS") {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "*", // ✅ allow all headers
    },
  });
}

  try {
    const url = new URL(request.url);
    let ids = [];
    try {
      ids = JSON.parse(url.searchParams.get("ids") || "[]");
    } catch {
      ids = [];
    }
    // Only well-formed ObjectIds, and a sane number of them per page.
    const filteredIds = (Array.isArray(ids) ? ids : [])
      .filter((id) => typeof id === "string" && /^[a-f0-9]{24}$/i.test(id))
      .slice(0, 50);

    const data = await loadPlayerSettings(filteredIds);

    return new Response(JSON.stringify({ data }), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*", // Allow any origin
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Access-Control-Allow-Headers": "*",
      },
    });
  } catch (err) {
    console.error("video settings API error:", err);
    return new Response(JSON.stringify({ error: "Could not load player settings" }), {
      status: 500,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
    });
  }
}

export async function action({ request }) {
  return new Response(JSON.stringify({ message: "403 forbidden!!", video: [] }), {
    status: 403,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
