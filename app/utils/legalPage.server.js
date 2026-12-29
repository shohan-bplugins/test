import { escapeHtml } from "./sanitize";

// Shared shell for the public legal pages (/privacy, /terms). Served as plain
// HTML from a loader, outside the embedded app: no Shopify session, no App
// Bridge, so Google and Shopify reviewers and merchants can all open it.

export const LEGAL = {
  appName: "Video Player by bPlugins",
  company: "bPlugins",
  email: "support@bplugins.com",
  updated: "December 28, 2026",
};

export function legalPage({ title, bodyHtml, request, updated = LEGAL.updated }) {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)} · ${escapeHtml(LEGAL.appName)}</title>
<meta name="robots" content="index,follow">
<style>
  :root { --text:#202223; --muted:#6d7175; --bg:#f6f6f7; --card:#fff; --line:#e1e3e5; --accent:#178050; }
  @media (prefers-color-scheme: dark) {
    :root { --text:#e3e3e3; --muted:#a6a6a6; --bg:#141414; --card:#1f1f1f; --line:#333; --accent:#3fbf7f; }
  }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--bg); color:var(--text);
    font:16px/1.65 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif; }
  main { max-width:780px; margin:0 auto; padding:40px 16px 64px; }
  .card { background:var(--card); border:1px solid var(--line); border-radius:12px; padding:32px clamp(18px,4vw,40px); }
  h1 { font-size:28px; line-height:1.25; margin:0 0 4px; }
  .meta { color:var(--muted); font-size:14px; margin:0 0 28px; }
  h2 { font-size:19px; margin:32px 0 8px; }
  h3 { font-size:16px; margin:20px 0 6px; }
  p, li { margin:0 0 10px; }
  ul { padding-inline-start:22px; margin:0 0 12px; }
  a { color:var(--accent); }
  table { width:100%; border-collapse:collapse; margin:8px 0 16px; font-size:14px; }
  th, td { text-align:start; vertical-align:top; padding:8px 10px; border:1px solid var(--line); }
  th { background:var(--bg); }
  .table-wrap { overflow-x:auto; }
  nav { display:flex; gap:16px; font-size:14px; margin-bottom:16px; }
  footer { color:var(--muted); font-size:13px; text-align:center; margin-top:24px; }
</style>
</head>
<body>
<main>
  <nav><a href="/privacy">Privacy Policy</a><a href="/terms">Terms of Service</a></nav>
  <div class="card">
    <h1>${escapeHtml(title)}</h1>
    <p class="meta">${escapeHtml(LEGAL.appName)} · Last updated ${escapeHtml(updated)}</p>
    ${bodyHtml}
  </div>
  <footer>© ${new Date().getFullYear()} ${escapeHtml(LEGAL.company)} · <a href="mailto:${LEGAL.email}">${LEGAL.email}</a></footer>
</main>
</body>
</html>`;
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
