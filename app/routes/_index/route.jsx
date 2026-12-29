import { redirect } from "@remix-run/node";
import { LEGAL } from "../../utils/legalPage.server";
import { escapeHtml } from "../../utils/sanitize";

// Public homepage: https://<app url>/. Resource route (plain HTML, no React,
// no login) because Google's OAuth branding review requires the homepage to
// be public, name the app exactly as the consent screen does, explain what it
// does and link the privacy policy. Requests that carry ?shop= (installs and
// admin opens) still go straight into the app.
//
// GOOGLE_SITE_VERIFICATION: the content value of Search Console's HTML-tag
// verification, so the domain can be verified without DNS access.

const APP_STORE_URL = "https://apps.shopify.com/video-player-by-bplugins";

export const loader = async ({ request }) => {
  const url = new URL(request.url);
  if (url.searchParams.get("shop")) {
    throw redirect(`/app?${url.searchParams.toString()}`);
  }

  const { appName, company, email } = LEGAL;
  const verification = process.env.GOOGLE_SITE_VERIFICATION
    ? `<meta name="google-site-verification" content="${escapeHtml(process.env.GOOGLE_SITE_VERIFICATION)}">`
    : "";
  const description =
    "Video Player by bPlugins is a Shopify app that adds fast, customizable video players to Shopify stores, using videos from Shopify, YouTube, Vimeo, Google Drive, Dropbox, TikTok and Instagram.";

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(appName)} · Video players for Shopify stores</title>
<meta name="description" content="${escapeHtml(description)}">
${verification}
<style>
  :root { --text:#202223; --muted:#6d7175; --bg:#f6f6f7; --card:#fff; --line:#e1e3e5; --accent:#178050; --on-accent:#fff; }
  @media (prefers-color-scheme: dark) {
    :root { --text:#e3e3e3; --muted:#a6a6a6; --bg:#141414; --card:#1f1f1f; --line:#333; --accent:#3fbf7f; --on-accent:#0b2117; }
  }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--bg); color:var(--text);
    font:16px/1.65 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif; }
  main { max-width:880px; margin:0 auto; padding:48px 16px 64px; }
  header { text-align:center; margin-bottom:32px; }
  h1 { font-size:clamp(28px,5vw,40px); line-height:1.2; margin:0 0 12px; }
  .lead { font-size:18px; color:var(--muted); max-width:640px; margin:0 auto 24px; }
  .btn { display:inline-block; background:var(--accent); color:var(--on-accent); text-decoration:none;
    font-weight:600; padding:12px 22px; border-radius:8px; }
  .card { background:var(--card); border:1px solid var(--line); border-radius:12px; padding:28px clamp(18px,4vw,36px); margin-bottom:20px; }
  h2 { font-size:20px; margin:0 0 12px; }
  p, li { margin:0 0 10px; }
  ul { padding-inline-start:22px; margin:0; }
  .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:16px; }
  .grid h3 { font-size:16px; margin:0 0 4px; }
  .grid p { color:var(--muted); font-size:15px; margin:0; }
  a { color:var(--accent); }
  footer { color:var(--muted); font-size:14px; text-align:center; margin-top:28px; }
  footer a { margin:0 8px; }
</style>
</head>
<body>
<main>
  <header>
    <h1>${escapeHtml(appName)}</h1>
    <p class="lead">${escapeHtml(appName)} is a Shopify app that lets merchants add fast, customizable video players to their online store: product page videos, video galleries and single players, with built-in analytics.</p>
    <a class="btn" href="${APP_STORE_URL}">Install from the Shopify App Store</a>
  </header>

  <section class="card">
    <h2>What the app does</h2>
    <div class="grid">
      <div><h3>Video players</h3><p>Create players with your own colors, controls, captions, overlays and poster images.</p></div>
      <div><h3>Product page videos</h3><p>Attach videos to products and show them on product pages and in galleries.</p></div>
      <div><h3>Many video sources</h3><p>Use videos from Shopify Files, YouTube, Vimeo, Google Drive, Dropbox, TikTok and Instagram.</p></div>
      <div><h3>Analytics</h3><p>See plays, watch time and top videos, without collecting shoppers' personal details.</p></div>
    </div>
  </section>

  <section class="card">
    <h2>Connected accounts and your data</h2>
    <p>Merchants can optionally connect an account so they can pick videos from it inside the app. The app only uses each connection for that purpose:</p>
    <ul>
      <li><strong>Google Drive</strong>: you choose videos in the Google Picker, and the app can access only those videos. It makes each chosen video viewable by link so it can play on your store. The app cannot see any other file in your Drive.</li>
      <li><strong>Dropbox</strong>: you choose videos in Dropbox's own window, and the app receives a shared link for each one. The app never connects to your Dropbox account and cannot see any other file in it.</li>
      <li><strong>TikTok</strong>: shows your public videos so you can display them on your store in TikTok's official embed player.</li>
      <li><strong>Instagram</strong>: shows the videos and reels of your Business or Creator account so you can display them on your store. When Instagram provides the video file, the app copies it to your Shopify Files and plays it in the app's own player; other videos play in Instagram's official embed.</li>
    </ul>
    <p>We never sell your data, use it for advertising or post to your accounts. ${escapeHtml(appName)}'s use of information received from Google APIs adheres to the <a href="https://developers.google.com/terms/api-services-user-data-policy" rel="noopener">Google API Services User Data Policy</a>, including the Limited Use requirements. Read the full <a href="/privacy">Privacy Policy</a>.</p>
  </section>

  <footer>
    <div><a href="/privacy">Privacy Policy</a><a href="/terms">Terms of Service</a><a href="mailto:${email}">${email}</a></div>
    <p>© ${new Date().getFullYear()} ${escapeHtml(company)}</p>
  </footer>
</main>
</body>
</html>`;

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
};
