// TikTok for Developers "URL prefix" verification for the bplugins.com app
// domain: TikTok fetches /tiktok1J7TVulOgrHl1NpeR0mek7FZqlLqUlHx.txt
// and expects this exact text. Keep it while the TikTok app uses the domain.
export const loader = () =>
  new Response("tiktok-developers-site-verification=1J7TVulOgrHl1NpeR0mek7FZqlLqUlHx", {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
