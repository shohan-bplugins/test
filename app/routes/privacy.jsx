import { LEGAL, legalPage } from "../utils/legalPage.server";

// Public Privacy Policy: /privacy. Keep it in step with what the app really
// stores (prisma/schema.prisma, utils/purgeShopData.server.js) and sends to
// third parties (shopify.server.js → SwipeOne, app.api.track → country.is,
// cloud connections, Dropbox Chooser, Crisp chat in app.jsx) and copies to Shopify
// Files (utils/driveImport.server.js). The same URL is registered as the privacy policy with
// Google (OAuth consent screen), Dropbox, TikTok and Meta; /privacy#data-deletion
// is the data deletion instructions URL for Meta and TikTok.

const { appName, company, email } = LEGAL;

const body = `
<p>This Privacy Policy explains what information ${appName} (the "App"), provided by ${company} ("we", "us"), collects when a Shopify merchant installs and uses it, how that information is used, and the choices available. It covers data we receive from Shopify and from the services you can choose to use for your videos: <strong>Google Drive</strong>, <strong>Dropbox</strong>, <strong>TikTok</strong> and <strong>Instagram</strong>. By installing or using the App you agree to this policy.</p>

<h2>1. Information we collect</h2>

<h3>1.1 From Shopify, about the merchant's store</h3>
<p>When you install the App, Shopify gives us access to your store according to the permissions you approve. We collect:</p>
<ul>
  <li>Your store's Shopify domain and an access token that lets the App work with your store.</li>
  <li>Basic store profile details: store owner name, email address, phone number, store address and country, store creation date, store domain and Shopify plan.</li>
  <li>Files, products, theme details and store languages, only to the extent needed to provide features you use (for example, uploading videos to your Shopify Files, showing products in a video, or adding a video to a product page). The App reads your theme's details but does not edit your theme.</li>
  <li>Your App plan and billing status.</li>
</ul>

<h3>1.2 Content and settings you create</h3>
<ul>
  <li>Video players you create and their settings (titles, video and poster links, styles, captions, overlays, password settings).</li>
  <li>Support tickets, chat messages and feedback you send us from within the App, and a record of when the App asked you for a review.</li>
</ul>

<h3>1.3 Connected accounts and Dropbox videos (optional)</h3>
<p>You may connect a Google Drive, TikTok or Instagram account so you can use your videos from it, and you may pick videos from Dropbox with the Dropbox Chooser. Dropbox is never connected to the App: you choose each video in Dropbox's own window. Using any of these services is always your choice, and you can disconnect an account or remove a video at any time.</p>
<div class="table-wrap"><table>
  <tr><th>Service</th><th>What we access</th><th>What we store</th></tr>
  <tr><td>Google Drive</td><td>Your account name and email address; the video files you choose in the Google Picker (name, file ID, thumbnail, file type, size) and their sharing setting. We cannot see any other file in your Drive.</td><td>Encrypted access and refresh tokens; account name and email; details of the videos you add</td></tr>
  <tr><td>Dropbox</td><td>Only the video files you choose in the Dropbox Chooser: a shared link for each one, its file name, file ID and size. We do not receive your Dropbox account details and cannot see any other file in your Dropbox.</td><td>Details of the videos you add. No Dropbox tokens or account details.</td></tr>
  <tr><td>TikTok</td><td>Your basic profile (display name, avatar, open ID); the list of your public videos (ID, title, cover image, embed link). If you enter a public TikTok username: that profile's public name, photo, follower count and latest public videos (ID, title, cover image, view count)</td><td>Encrypted access and refresh tokens; profile name; details of the videos you add and, while automatic sync is on, of your account's other public videos</td></tr>
  <tr><td>Instagram</td><td>Your Business or Creator account's basic profile (username, account ID, profile picture); your videos and reels (ID, caption, thumbnail, link, date, media type and, where Instagram provides it, the video file). If you paste a link to a public post: its title, author and cover image. Where the App offers it and you enter another account's username: that account's public name, photo, follower count and public videos, with the same details</td><td>Encrypted access token; username; details of the videos you add and, while automatic sync is on, of your account's other videos; for a video from another account, that account's username</td></tr>
</table></div>
<p><strong>Automatic sync</strong> is on by default when you connect a TikTok or Instagram account: the App adds your account's videos to your library and keeps the list up to date. You can turn it off at any time in the account's tab of the video picker, and then only the videos you choose are added. Nothing appears on your storefront until you put it in a player.</p>
<p>"Details of the videos you add" means the video's ID, name, a thumbnail link, the link used to play it, its file type and size where known, and, if it was copied to your Shopify Files, the link and status of that copy. Connected account tokens are encrypted at rest with AES-256-GCM. Refresh tokens never leave our servers. To open the Google Picker, a short-lived Google access token (valid for about one hour) is sent only to your own browser while you are signed in to the App's admin; tokens are never sent to your storefront or its visitors. Whether a video file is copied depends on the service, as explained in the next section. With Google Drive, the App can only access the video files you choose in the Google Picker; it cannot see or open any other file in your Drive. With Dropbox, the App never has access to your account: Dropbox shows you its Chooser window, and the App receives only a shared link for each video you pick there.</p>

<h3>1.4 Copies of your video files</h3>
<p>So that videos start quickly and play in the App's own player, some video files are copied into <strong>your own store's Shopify Files</strong>:</p>
<div class="table-wrap"><table>
  <tr><th>Service</th><th>Is the file copied?</th></tr>
  <tr><td>Google Drive</td><td>Yes. When you add a video, the App copies it to your Shopify Files. Until the copy is ready, the video is streamed from Google Drive through our server.</td></tr>
  <tr><td>Instagram</td><td>Yes, when Instagram provides the video file and you use the video in a player. Until the copy is ready, the video is streamed from Instagram through our server. Videos without a file play in Instagram's official embed, unless you upload the file yourself.</td></tr>
  <tr><td>Dropbox</td><td>No. Videos play from Dropbox.</td></tr>
  <tr><td>TikTok, YouTube, Vimeo</td><td>No. Videos play in the platform's own embedded player.</td></tr>
</table></div>
<p>While a file is being copied or streamed, our server keeps a temporary copy of it. Temporary copies are used only for this and are removed automatically as they are replaced or the server restarts. The copy in your Shopify Files belongs to your store: it stays there until you delete it, even if you remove the video from the App, disconnect the account or uninstall the App. Deleting the original from Google Drive or Instagram does not delete the copy.</p>

<h3>1.5 Storefront visitors (video analytics)</h3>
<p>To show merchants how their videos perform, the video player on your storefront records viewing statistics. <strong>It does this only when Shopify's customer privacy settings for your store say that analytics is allowed for that visitor.</strong> Where consent is required, nothing is stored on the visitor's device or sent to us for analytics until the visitor agrees in your store's cookie banner. If a visitor declines, or later withdraws consent, tracking stops and the visitor ID is deleted from their browser. Videos play either way. For each play we store:</p>
<ul>
  <li>A random visitor ID, kept in a first-party cookie named <code>svp_visitor_id</code> (lifetime two years) and in the browser's local storage. It is random and is not linked to a name, email address or customer account.</li>
  <li>A salted, one-way hash of the visitor's IP address. The raw IP address is not stored.</li>
  <li>Approximate country, determined from the IP address at the time of the play.</li>
  <li>Browser, operating system and device type, the referring page, the page the video was played on, and how many seconds were watched.</li>
</ul>
<p>If a video shows products, we also store when a visitor clicks a product or adds one to the cart from the video: the product, the visitor ID, whether it happened on a product page, and the value added to the cart.</p>
<p>We do not collect shoppers' names, email addresses, completed orders or payment information. Analytics are not recorded in the Shopify theme editor, or where Shopify's customer privacy settings are not available, such as share pages and players embedded on other websites.</p>
<p>The player also keeps a few settings in the visitor's browser that are needed for features to work, such as which stories were already seen, how often a popup was shown and playback preferences. These are not sent to us or used for analytics.</p>
<p>Like any web server, ours receives a visitor's IP address and browser details when it delivers a player's settings, images or a streamed video. We use them to deliver that content and to prevent abuse, not to track visitors.</p>

<h3>1.6 App performance</h3>
<p>We record page-load performance measurements (Core Web Vitals) inside the App's admin pages, together with your store's domain, the page and page element they were measured on, and whether your store is a development store, to find and fix slow pages. Internal reports made from them combine all stores and do not name yours.</p>

<h2>2. How we use information</h2>
<ul>
  <li>To provide, maintain and improve the App and its features.</li>
  <li>To list the videos in your connected accounts so you can choose which ones to add, keep that list up to date, and play the videos you add on your storefront.</li>
  <li>To copy video files to your Shopify Files, as described in section 1.4.</li>
  <li>To refresh expired access tokens so you do not have to reconnect each time.</li>
  <li>To show you analytics about your videos and, for videos with products, the clicks and cart additions they led to.</li>
  <li>To manage your plan and billing through Shopify.</li>
  <li>To provide customer support and to send you service and onboarding messages about the App.</li>
  <li>To keep the App secure and prevent abuse (for example, rate limiting).</li>
</ul>
<p><strong>We never</strong> sell personal information; use it for advertising, ad targeting or profiling; use data from Google, Dropbox, TikTok or Instagram to train artificial intelligence or machine learning models; or post, upload, edit or delete content in your connected accounts. The only change made in your connected accounts is the sharing setting of a Google Drive video you select, described in section 3. For Dropbox, Dropbox itself creates the shared link when you pick a video in its Chooser.</p>

<h2>3. Google API Services (Google Drive)</h2>
<p>When you connect Google Drive, the App asks for this permission:</p>
<div class="table-wrap"><table>
  <tr><th>Scope</th><th>Why we need it</th></tr>
  <tr><td><code>https://www.googleapis.com/auth/drive.file</code></td><td>To use only the video files you choose in the Google Picker: read their name, type, size and thumbnail, show them in the App, set each one to "Anyone with the link can view" so it can play on your storefront, play it in the App's preview, and copy it to your store's Shopify Files. This permission gives the App no access to any file you have not chosen.</td></tr>
</table></div>
<p>You choose videos in the Google Picker, a window provided by Google. The App receives nothing until you click Select, and then only the files you selected. We never list, open, change or delete any other file, and we never delete any file. If you change a video's sharing setting back or delete it in Google Drive, it can no longer play from there, but a copy already in your Shopify Files keeps playing. To stop it completely, remove it from your players and delete the copy in Shopify Files.</p>
<p><strong>Limited Use disclosure.</strong> ${appName}'s use and transfer to any other app of information received from Google APIs will adhere to the <a href="https://developers.google.com/terms/api-services-user-data-policy" rel="noopener">Google API Services User Data Policy</a>, including the Limited Use requirements. In particular:</p>
<ul>
  <li>We use Google user data only to provide the video library and playback features visible in the App.</li>
  <li>We do not transfer Google user data to others, except as needed to provide these features (including copying the videos you choose to your own Shopify Files), to comply with applicable law, or as part of a merger, acquisition or sale of assets with notice to you.</li>
  <li>We do not use Google user data for advertising, including retargeting, personalized or interest-based ads.</li>
  <li>No person at ${company} reads your Google user data unless you give us permission for a specific support request, it is necessary for security purposes (such as investigating abuse), or it is required by law.</li>
  <li>We do not use Google user data to develop, improve or train generalized or non-personalized AI or machine learning models.</li>
</ul>
<p>You can remove access from the App (Disconnect) or from your <a href="https://myaccount.google.com/permissions" rel="noopener">Google Account permissions page</a>.</p>

<h2>4. Dropbox, TikTok and Instagram</h2>
<p><strong>Dropbox.</strong> The App uses the Dropbox Chooser and does not connect to your Dropbox account, so it requests no Dropbox permissions and stores no Dropbox tokens. When you click <strong>Choose from Dropbox</strong>, Dropbox opens its own window, where you sign in to Dropbox (not to the App) and pick videos. Dropbox then gives the App a shared link for each video you picked, and we store that link with the file's name, ID and size so the video can play on your storefront. We cannot list, open, upload, move or delete any other file in your Dropbox. Our use follows the <a href="https://www.dropbox.com/developers/terms" rel="noopener">Dropbox API Terms and Conditions</a>. To stop a video from playing, remove it in the App's Dropbox tab, or delete its shared link in Dropbox; deleting the link stops it from playing anywhere.</p>
<p><strong>TikTok.</strong> The App uses TikTok Login Kit and the Display API with the scopes <code>user.info.basic</code> and <code>video.list</code>, to show your profile name and photo and your public videos so you can choose which ones to display on your store. Where the App offers it, you can also enter a public TikTok username: the App then reads that profile's latest public videos from TikTok's public profile embed page, and stores only the videos you choose. Videos play through TikTok's official embed player; we do not download or copy them. We never post to TikTok or access private videos, messages, followers or analytics. Our use follows the <a href="https://www.tiktok.com/legal/page/global/tik-tok-developer-terms-of-service/en" rel="noopener">TikTok Developer Terms of Service</a>. You can remove access from the App or in TikTok under Settings and privacy → Security → Manage app permissions.</p>
<p><strong>Instagram.</strong> The App uses Meta's Instagram API, which works only with Instagram Business or Creator accounts. You log in with Instagram or Facebook in Meta's own window and choose which account to share. The App uses these permissions:</p>
<div class="table-wrap"><table>
  <tr><th>Permission</th><th>Why we need it</th></tr>
  <tr><td><code>instagram_basic</code></td><td>To show your username, profile picture, videos and reels so you can choose which ones to display on your store, and to get the video files Instagram provides so they can play in the App's player.</td></tr>
  <tr><td><code>instagram_manage_insights</code></td><td>Where the App offers it, to find the public videos of another Business or Creator account whose username you enter. Meta requires this permission for that lookup. We do not collect your account's insights.</td></tr>
</table></div>
<p>Where the App offers it, details of a public profile or post may also be read from Instagram's public embed pages. Only add other people's videos if you have the right to use them. We never post, comment, send messages or change anything in your account. Our use follows the <a href="https://developers.facebook.com/terms/" rel="noopener">Meta Platform Terms</a> and <a href="https://developers.facebook.com/devpolicy/" rel="noopener">Developer Policies</a>. You can disconnect in the App, and remove the App's access in your Facebook settings under Business integrations or in Instagram under Settings → Website permissions → Apps and websites, depending on how you logged in.</p>
<p>Each service also processes your data under its own privacy policy: <a href="https://policies.google.com/privacy" rel="noopener">Google</a>, <a href="https://www.dropbox.com/privacy" rel="noopener">Dropbox</a>, <a href="https://www.tiktok.com/legal/privacy-policy" rel="noopener">TikTok</a> and <a href="https://privacycenter.instagram.com/policy" rel="noopener">Instagram (Meta)</a>.</p>

<h2>5. Service providers and third parties</h2>
<div class="table-wrap"><table>
  <tr><th>Provider</th><th>Purpose</th><th>Data involved</th></tr>
  <tr><td>Shopify</td><td>App platform, billing, hosting of copied videos (Shopify Files) and visitor consent settings</td><td>Store data under the permissions you approve; subscription charges; video files copied to your store</td></tr>
  <tr><td>SwipeOne</td><td>Customer relationship management (support and onboarding emails)</td><td>Store profile details listed in 1.1 and your plan, sent when you install, create a video player, open the pricing page, change plan or uninstall; feedback you send, with your store domain and plan</td></tr>
  <tr><td>Crisp</td><td>Live chat in the App's admin pages (not on your storefront)</td><td>Your store domain, what you write in the chat, and technical data such as IP address and browser. Crisp may set its own cookies in the App's admin</td></tr>
  <tr><td>bPlugins support desk (tickets.bplugins.com)</td><td>Support tickets</td><td>The name, email address, subject and message in your ticket, and whether you are on a paid plan</td></tr>
  <tr><td>country.is</td><td>Approximate country for analytics</td><td>The visitor's IP address, at the time of a play that analytics is allowed for. We do not store the IP address itself</td></tr>
  <tr><td>Google, Dropbox, TikTok, Instagram</td><td>Connected accounts and playback</td><td>Only when you connect an account or add a video from it</td></tr>
  <tr><td>YouTube, Vimeo, TikTok, Instagram</td><td>Embedded playback</td><td>When a player uses their videos, the visitor's browser loads their player or preview image directly, under their own privacy policies. They may set their own cookies</td></tr>
  <tr><td>Content delivery networks (cdn.plyr.io, jsDelivr)</td><td>Loading the player software and the analytics map</td><td>The IP address and browser details of the person loading the page</td></tr>
  <tr><td>Our server hosting provider and MongoDB Atlas</td><td>Hosting the App and storing its data</td><td>All data described in this policy</td></tr>
</table></div>
<p>We never share data from Google Drive, Dropbox, TikTok or Instagram with SwipeOne or with any party other than the hosting providers needed to run the App and Shopify, which stores the videos copied to your Shopify Files. We may also disclose information if required by law, to protect the rights and safety of our users or others, or as part of a merger or acquisition, with notice to you.</p>

<h2>6. Data retention</h2>
<ul>
  <li><strong>Connected account tokens and profile details</strong> are kept until you disconnect the account or uninstall the App, then deleted immediately.</li>
  <li><strong>Library videos</strong> (including videos picked from Dropbox) are kept until you remove them or uninstall the App. Disconnecting an account does not remove them. Removing a video deletes our record of it, never the original file or post. One exception: a video synced from your connected TikTok account is hidden rather than deleted, so the next sync does not add it back; its record is deleted when you uninstall the App or ask us to delete it.</li>
  <li><strong>Copies in your Shopify Files</strong> are part of your store and stay until you delete them in Shopify.</li>
  <li><strong>Players, settings, analytics and billing records</strong> are kept while the App is installed.</li>
  <li><strong>Uninstalling the App</strong> deletes all of the above from our database, except the copies in your own Shopify Files, plus sessions and Shopify access tokens. Shopify's <code>shop/redact</code> request, sent 48 hours after uninstall, triggers the same deletion again as a guarantee.</li>
  <li><strong>Support and customer records</strong> held in SwipeOne, Crisp and our support desk are separate from the App's database and are not deleted when you uninstall. Email us to have them deleted.</li>
</ul>

<h2 id="data-deletion">7. How to delete your data</h2>
<p>You can remove the App's access and delete your data at any time, in any of these ways:</p>
<ol>
  <li><strong>Disconnect in the App.</strong> In the App's video picker, open the Google Drive, TikTok or Instagram tab and choose <strong>Disconnect</strong>. We immediately delete the account's token and profile details, and for Google Drive and TikTok we also ask the provider to revoke the token. For Instagram, also remove the App in your Facebook or Instagram settings (section 4). Videos you already added stay in your library until you remove them. Dropbox is never connected, so there is nothing to disconnect: remove the videos from the Dropbox tab to delete our record of them.</li>
  <li><strong>Revoke access at the provider</strong> using the links in sections 3 and 4. We can then no longer reach your account; use option 3 to have the remaining records deleted.</li>
  <li><strong>Email us.</strong> Send a message to <a href="mailto:${email}?subject=Data%20deletion%20request">${email}</a> with the subject "Data deletion request" and your store's myshopify.com domain (or the connected account's username). We confirm by email and delete the data within 30 days.</li>
  <li><strong>Uninstall the App</strong> from your Shopify admin. This deletes your data from our database at once, as described in section 6.</li>
</ol>
<p>To delete videos the App copied to your store, delete them in your Shopify admin under Content → Files.</p>
<p>We also respond to Shopify's mandatory privacy requests (<code>customers/data_request</code>, <code>customers/redact</code> and <code>shop/redact</code>). <strong>For Instagram (Meta) and TikTok users</strong>, this section is our data deletion instructions.</p>

<h2>8. Security</h2>
<p>Data is sent over HTTPS. Connected account tokens are encrypted at rest, visitor IP addresses are stored only as salted hashes, OAuth connections use a signed, time-limited state value to prevent request forgery, and access to the App's admin requires a valid Shopify session. Only authorized ${company} staff can access production systems, and only when needed to run or support the App. No method of transmission or storage is completely secure; if a breach affects your data, we will notify you and the authorities as the law requires.</p>

<h2>9. Your rights</h2>
<p>Depending on where you live, you may have the right to access, correct, delete or export your personal information, to object to or restrict its processing, and to withdraw consent (for example by disconnecting an account) at any time. You may also complain to your local data protection authority.</p>
<p><strong>EEA, UK and Switzerland (GDPR).</strong> We process your data to perform our contract with you (providing the App), on the basis of your consent (connected accounts), and for our legitimate interests (security, support and improving the App). For video analytics, we rely on the choice your visitors make through your store's Shopify privacy settings. For your storefront visitors' data, you are the controller and we act as your processor.</p>
<p><strong>California and other US states.</strong> We do not sell or "share" personal information for cross-context behavioral advertising, and we will not treat you differently for exercising your rights.</p>
<p>Merchants can exercise these rights by contacting us at <a href="mailto:${email}">${email}</a>; we may need to verify your identity and will reply within 30 days. Storefront visitors can change their choice in the store's cookie settings, where the store offers them, and should contact the store's merchant, who controls their store's data; we will assist the merchant as required.</p>

<h2>10. Children</h2>
<p>The App is intended for businesses and is not directed to children under 16. We do not knowingly collect information from children. If you believe a child has given us information, contact us and we will delete it.</p>

<h2>11. International transfers</h2>
<p>Your information may be processed in countries other than your own, including the United States. When we transfer personal data out of the EEA, UK or Switzerland, we rely on appropriate safeguards such as the European Commission's Standard Contractual Clauses.</p>

<h2>12. Changes to this policy</h2>
<p>We may update this policy from time to time. The "Last updated" date above shows when it last changed. Significant changes will be communicated through the App or by email before they take effect.</p>

<h2>13. Contact</h2>
<p>Questions about this policy or your data: <a href="mailto:${email}">${email}</a>.</p>
`;

export const loader = ({ request }) =>
  legalPage({ title: "Privacy Policy", bodyHtml: body, request, updated: "December 29, 2026" });
