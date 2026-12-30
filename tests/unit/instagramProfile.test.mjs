import test from "node:test";
import assert from "node:assert/strict";
import { isBrokenEmbed, parsePost, parseProfile } from "../../app/utils/instagramProfile.js";

const page = (data) =>
  `<script>s.handle({"x":{"contextJSON":${JSON.stringify(JSON.stringify(data))}}})</script>`;
const post = (m) => ({ shortcode_media: m });

test("parseProfile keeps only the profile's videos", () => {
  const { profile, videos } = parseProfile(
    page({
      context: {
        username: "shop",
        full_name: 'My "Shop"',
        is_verified: true,
        followers_count: 12,
        profile_pic_url: "https://cdn.example/a.jpg",
        graphql_media: [
          post({ id: "4058613352006815667", shortcode: "DhTF1cXBg-z", is_video: true, display_url: "https://cdn.example/c.jpg", edge_media_to_caption: { edges: [{ node: { text: "Hello 🥞\nmore" } }] } }),
          post({ id: "2", shortcode: "Dhb1LBYjath", is_video: false }),
          post({ id: "3", shortcode: '"><script>', is_video: true }),
          post({ id: "4", shortcode: "DhbkAWBhE8C", is_video: true, display_url: "javascript:alert(1)" }),
          {},
        ],
      },
    }),
    "shop",
  );
  assert.deepEqual(profile, { name: 'My "Shop"', avatar: "https://cdn.example/a.jpg", verified: true, followers: 12 });
  assert.deepEqual(videos, [
    { id: "DhTF1cXBg-z", mediaId: "4058613352006815667", title: "Hello 🥞", thumbnail: "https://cdn.example/c.jpg", author: "shop", seconds: null },
    { id: "DhbkAWBhE8C", mediaId: "4", title: "", thumbnail: null, author: "shop", seconds: null },
  ]);
});

test("a missing profile and a changed page are told apart", () => {
  const broken = '<div class="EmbedIsBroken"></div>"contextJSON":null';
  assert.equal(isBrokenEmbed(broken), true);
  assert.equal(parseProfile(broken, "x"), null);
  assert.equal(isBrokenEmbed("<html></html>"), false);
  assert.equal(parseProfile(page({ context: {} }), "x"), null);
  assert.equal(parseProfile('"contextJSON":"{oops"', "x"), null);
});

test("parsePost reads a post's title, cover and author", () => {
  const m = { id: "9", shortcode: "DhTF1cXBg-z", display_url: "https://cdn.example/c.jpg", owner: { username: "shop" } };
  assert.deepEqual(parsePost(page({ gql_data: { shortcode_media: m } })), {
    id: "DhTF1cXBg-z", mediaId: "9", title: "", thumbnail: "https://cdn.example/c.jpg", author: "shop", seconds: null,
  });
  assert.equal(parsePost(page({ gql_data: null })), null);
  assert.equal(parsePost("<html></html>"), null);
});
