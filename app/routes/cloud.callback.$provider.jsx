import {
  CLOUD_PROVIDERS,
  completeConnection,
  verifyState,
} from "../utils/cloudAccounts.server";
import { escapeHtml } from "../utils/sanitize";

// OAuth redirect target for connecting Google Drive / Dropbox / TikTok. Runs in the
// popup the media modal opened (top-level, outside the Shopify admin), so it
// has no Shopify session: the shop comes from the signed `state` instead.
// It stores the tokens, then closes the popup; the modal notices the popup
// closing and reloads the connection status.

function page(title, message, ok) {
  const html = `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#f6f6f7;color:#202223}
.card{background:#fff;border-radius:12px;padding:32px;max-width:380px;text-align:center;box-shadow:0 1px 3px rgba(0,0,0,.12)}
h1{font-size:18px;margin:0 0 8px}p{margin:0;color:#6d7175;font-size:14px;line-height:1.5}</style></head>
<body><div class="card"><h1>${escapeHtml(title)}</h1><p>${escapeHtml(message)}</p></div>
${ok ? "<script>setTimeout(function(){window.close()},800)</script>" : ""}
</body></html>`;
  return new Response(html, {
    status: ok ? 200 : 400,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      // Keep the code/state out of any referrer sent by this page.
      "Referrer-Policy": "no-referrer",
    },
  });
}

export const loader = async ({ request, params }) => {
  const provider = params.provider;
  const url = new URL(request.url);

  if (!CLOUD_PROVIDERS.includes(provider)) {
    return page("Unknown service", "This connection link is not valid.", false);
  }
  if (url.searchParams.get("error")) {
    return page(
      "Not connected",
      "Access was not granted. You can close this window and try again.",
      false,
    );
  }

  const state = verifyState(url.searchParams.get("state"));
  const code = url.searchParams.get("code");
  if (!state || state.provider !== provider || !state.shop || !code) {
    return page(
      "Link expired",
      "This connection link has expired. Close this window and click Connect again.",
      false,
    );
  }

  try {
    const account = await completeConnection(state.shop, provider, code);
    return page(
      "Connected",
      account?.email || account?.name
        ? `Connected as ${account.email || account.name}. You can close this window.`
        : "Connected. You can close this window.",
      true,
    );
  } catch (err) {
    console.error(`[cloud callback] ${provider} for ${state.shop}:`, err.message);
    if (err.code === "noInstagramAccount") {
      return page(
        "No Instagram account shared",
        "Close this window, click Connect again and select your Instagram Business or Creator account when Meta asks which accounts to share.",
        false,
      );
    }
    return page(
      "Connection failed",
      "Something went wrong while connecting. Close this window and try again.",
      false,
    );
  }
};
