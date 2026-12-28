// TikTok for Developers "URL prefix" verification for the dev app (the
// Tailscale ts.net address can't get a DNS TXT record). TikTok fetches
// /tiktokxqX3MHvH4I33FUaqb4aVxxIcApXwoMLj.txt and expects this exact text.
// Safe to delete once the domain is verified; production gets its own file.
export const loader = () =>
  new Response("tiktok-developers-site-verification=xqX3MHvH4I33FUaqb4aVxxIcApXwoMLj", {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
