import { LEGAL, legalPage } from "../utils/legalPage.server";

// Public Privacy Policy: /privacy. Keep it in step with what the app really
// stores (prisma/schema.prisma, utils/purgeShopData.server.js) and sends to
// third parties (shopify.server.js → SwipeOne, app.api.track → country.is,
// cloud connections, Dropbox Chooser). The same URL is registered as the privacy policy with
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
  <li>Files, products and themes only to the extent needed to provide features you use (for example, uploading videos to your Shopify Files or adding a video to a product page).</li>
  <li>Your App plan and billing status.</li>
</ul>

<h3>1.2 Content and settings you create</h3>
<ul>
  <li>Video players you create and their settings (titles, video and poster links, styles, captions, overlays, password settings).</li>
  <li>Support tickets, feedback and review responses you send us from within the App.</li>
</ul>

<h3>1.3 Connected accounts and Dropbox videos (optional)</h3>
<p>You may connect a Google Drive, TikTok or Instagram account so you can use your videos from it, and you may pick videos from Dropbox with the Dropbox Chooser. Dropbox is never connected to the App: you choose each video in Dropbox's own window. Using any of these services is always your choice, and you can disconnect an account or remove a video at any time.</p>
<div class="table-wrap"><table>
  <tr><th>Service</th><th>What we access</th><th>What we store</th></tr>
  <tr><td>Google Drive</td><td>Your account name and email address; the video files you choose in the Google Picker (name, file ID, thumbnail, file type, size) and their sharing setting. We cannot see any other file in your Drive.</td><td>Encrypted access and refresh tokens; account name and email; details of the videos you add</td></tr>
  <tr><td>Dropbox</td><td>Only the video files you choose in the Dropbox Chooser: a shared link for each one, its file name, file ID and size. We do not receive your Dropbox account details and cannot see any other file in your Dropbox.</td><td>Details of the videos you add. No Dropbox tokens or account details.</td></tr>
  <tr><td>TikTok</td><td>Your basic profile (display name, avatar, open ID); the list of your public videos (ID, title, cover image, embed link). If you enter a public TikTok username: that profile's public name, photo, follower count and latest public videos (ID, title, cover image, view count)</td><td>Encrypted access and refresh tokens; profile name; details of the videos you add</td></tr>
  <tr><td>Instagram</td><td>Your Business or Creator account's basic profile (username, account ID, profile picture); your media (ID, caption, thumbnail, permalink, media type)</td><td>Encrypted access token; username; details of the videos you add</td></tr>
</table></div>
<p>"Details of the videos you add" means the video's ID, name, a thumbnail link and the link used to play it. Tokens are encrypted at rest with AES-256-GCM. Refresh tokens never leave our servers. To open the Google Picker, a short-lived Google access token (valid for about one hour) is sent only to your own browser while you are signed in to the App's admin; tokens are never sent to your storefront or its visitors. <strong>We do not download, copy or re-host your video files</strong>: they play from the original service. With Google Drive, the App can only access the video files you choose in the Google Picker; it cannot see or open any other file in your Drive. With Dropbox, the App never has access to your account: Dropbox shows you its Chooser window, and the App receives only a shared link for each video you pick there.</p>

<h3>1.4 Storefront visitors (video analytics)</h3>
<p>To show merchants how their videos perform, the video player on your storefront records anonymous viewing statistics. For each play we store:</p>
<ul>
  <li>A random visitor ID, kept in a first-party cookie named <code>svp_visitor_id</code> (lifetime two years) and in the browser's local storage. It does not identify a person.</li>
  <li>A salted, one-way hash of the visitor's IP address. The raw IP address is not stored.</li>
  <li>Approximate country, determined from the IP address at the time of the play.</li>
  <li>Browser, operating system and device type, the referring page, the page the video was played on, and how many seconds were watched.</li>
</ul>
<p>We do not collect shoppers' names, email addresses, order details or payment information. Analytics are not recorded in the Shopify theme editor.</p>

<h3>1.5 App performance</h3>
<p>We record page-load performance measurements (Core Web Vitals) inside the App's admin pages, together with the page they were measured on, to find and fix slow pages.</p>

<h2>2. How we use information</h2>
<ul>
  <li>To provide, maintain and improve the App and its features.</li>
  <li>To list the videos in your connected accounts so you can choose which ones to add, keep that list up to date, and play the videos you add on your storefront.</li>
  <li>To refresh expired access tokens so you do not have to reconnect each time.</li>
  <li>To show you analytics about your videos.</li>
  <li>To manage your plan and billing through Shopify.</li>
  <li>To provide customer support and to send you service and onboarding messages about the App.</li>
  <li>To keep the App secure and prevent abuse (for example, rate limiting).</li>
</ul>
<p><strong>We never</strong> sell personal information; use it for advertising, ad targeting or profiling; use data from Google, Dropbox, TikTok or Instagram to train artificial intelligence or machine learning models; or post, upload, edit or delete content in your connected accounts. The only change made in your accounts is the sharing setting of a video you select (for Dropbox, Dropbox itself creates the shared link when you pick a video in its Chooser), described in sections 3 and 4.</p>

<h2>3. Google API Services (Google Drive)</h2>
<p>When you connect Google Drive, the App asks for this permission:</p>
<div class="table-wrap"><table>
  <tr><th>Scope</th><th>Why we need it</th></tr>
  <tr><td><code>https://www.googleapis.com/auth/drive.file</code></td><td>To use only the video files you choose in the Google Picker: read their name, type, size and thumbnail, show them in the App, set each one to "Anyone with the link can view" so it can play on your storefront, and play it in the App's preview. This permission gives the App no access to any file you have not chosen.</td></tr>
</table></div>
<p>You choose videos in the Google Picker, a window provided by Google. The App receives nothing until you click Select, and then only the files you selected. We never list, open, change or delete any other file, and we never delete any file. If you change a video's sharing setting back in Google Drive, that video will stop playing on your store.</p>
<p><strong>Limited Use disclosure.</strong> ${appName}'s use and transfer to any other app of information received from Google APIs will adhere to the <a href="https://developers.google.com/terms/api-services-user-data-policy" rel="noopener">Google API Services User Data Policy</a>, including the Limited Use requirements. In particular:</p>
<ul>
  <li>We use Google user data only to provide the video library and playback features visible in the App.</li>
  <li>We do not transfer Google user data to others, except as needed to provide these features, to comply with applicable law, or as part of a merger, acquisition or sale of assets with notice to you.</li>
  <li>We do not use Google user data for advertising, including retargeting, personalized or interest-based ads.</li>
  <li>No person at ${company} reads your Google user data unless you give us permission for a specific support request, it is necessary for security purposes (such as investigating abuse), or it is required by law.</li>
  <li>We do not use Google user data to develop, improve or train generalized or non-personalized AI or machine learning models.</li>
</ul>
<p>You can remove access from the App (Disconnect) or from your <a href="https://myaccount.google.com/permissions" rel="noopener">Google Account permissions page</a>.</p>

<h2>4. Dropbox, TikTok and Instagram</h2>
<p><strong>Dropbox.</strong> The App uses the Dropbox Chooser and does not connect to your Dropbox account, so it requests no Dropbox permissions and stores no Dropbox tokens. When you click <strong>Choose from Dropbox</strong>, Dropbox opens its own window, where you sign in to Dropbox (not to the App) and pick videos. Dropbox then gives the App a shared link for each video you picked, and we store that link with the file's name, ID and size so the video can play on your storefront. We cannot list, open, upload, move or delete any other file in your Dropbox. Our use follows the <a href="https://www.dropbox.com/developers/terms" rel="noopener">Dropbox API Terms and Conditions</a>. To stop a video from playing, remove it in the App's Dropbox tab, or delete its shared link in Dropbox; deleting the link stops it from playing anywhere.</p>
<p><strong>TikTok.</strong> The App uses TikTok Login Kit and the Display API with the scopes <code>user.info.basic</code> and <code>video.list</code>, to show your profile name and photo and your public videos so you can choose which ones to display on your store. Where the App offers it, you can also enter a public TikTok username: the App then reads that profile's latest public videos from TikTok's public profile embed page, and stores only the videos you choose. Videos play through TikTok's official embed player; we do not download or re-host them. We never post to TikTok or access private videos, messages, followers or analytics. Our use follows the <a href="https://www.tiktok.com/legal/page/global/tik-tok-developer-terms-of-service/en" rel="noopener">TikTok Developer Terms of Service</a>. You can remove access from the App or in TikTok under Settings and privacy → Security → Manage app permissions.</p>
<p><strong>Instagram.</strong> The App uses the Instagram API with Instagram Login and the scope <code>instagram_business_basic</code>, which works only with Instagram Business or Creator accounts. We use it to show your username, profile picture and media so you can choose which videos to display on your store, using Instagram's official embed. We never post, comment, send messages or read insights. Our use follows the <a href="https://developers.facebook.com/terms/" rel="noopener">Meta Platform Terms</a> and <a href="https://developers.facebook.com/devpolicy/" rel="noopener">Developer Policies</a>. You can remove access from the App or in Instagram under Settings → Website permissions → Apps and websites.</p>
<p>Each service also processes your data under its own privacy policy: <a href="https://policies.google.com/privacy" rel="noopener">Google</a>, <a href="https://www.dropbox.com/privacy" rel="noopener">Dropbox</a>, <a href="https://www.tiktok.com/legal/privacy-policy" rel="noopener">TikTok</a> and <a href="https://privacycenter.instagram.com/policy" rel="noopener">Instagram (Meta)</a>.</p>

<h2>5. Service providers and third parties</h2>
<div class="table-wrap"><table>
  <tr><th>Provider</th><th>Purpose</th><th>Data involved</th></tr>
  <tr><td>Shopify</td><td>App platform and billing</td><td>Store data under the permissions you approve; subscription charges</td></tr>
  <tr><td>SwipeOne</td><td>Customer relationship management (support and onboarding emails)</td><td>Store profile details listed in 1.1 and your plan, sent when you install, change plan, send feedback or uninstall</td></tr>
  <tr><td>bPlugins support desk (tickets.bplugins.com)</td><td>Support tickets</td><td>What you write in a ticket, your store domain and contact email</td></tr>
  <tr><td>country.is</td><td>Approximate country for analytics</td><td>The visitor's IP address, at the time of a play (not stored by us)</td></tr>
  <tr><td>Google, Dropbox, TikTok, Instagram</td><td>Connected accounts and playback</td><td>Only when you connect an account or add a video from it</td></tr>
  <tr><td>YouTube, Vimeo, TikTok, Instagram</td><td>Embedded playback</td><td>When a player uses their videos, the visitor's browser loads their player directly, under their own privacy policies</td></tr>
  <tr><td>Fly.io, MongoDB Atlas</td><td>Hosting the App and storing its data</td><td>All data described in this policy</td></tr>
</table></div>
<p>We never share data from Google Drive, Dropbox, TikTok or Instagram with SwipeOne or with any party other than the hosting providers needed to run the App. We may also disclose information if required by law, to protect the rights and safety of our users or others, or as part of a merger or acquisition, with notice to you.</p>

<h2>6. Data retention</h2>
<ul>
  <li><strong>Connected account tokens and profile details</strong> are kept until you disconnect the account or uninstall the App, then deleted immediately.</li>
  <li><strong>Library videos</strong> (including videos picked from Dropbox) are kept until you remove them, disconnect the account or uninstall the App. Removing a video deletes our record of it, never the original file or post.</li>
  <li><strong>Players, settings, analytics and billing records</strong> are kept while the App is installed.</li>
  <li><strong>Uninstalling the App</strong> deletes all of the above, plus sessions and Shopify access tokens, from our database. Shopify's <code>shop/redact</code> request, sent 48 hours after uninstall, triggers the same deletion again as a guarantee.</li>
</ul>

<h2 id="data-deletion">7. How to delete your data</h2>
<p>You can remove the App's access and delete your data at any time, in any of these ways:</p>
<ol>
  <li><strong>Disconnect in the App.</strong> In the App's video picker, open the Google Drive, TikTok or Instagram tab and choose <strong>Disconnect</strong>. We revoke the token with the provider where supported and immediately delete it and the account's profile details. Dropbox is never connected, so there is nothing to disconnect: remove the videos from the Dropbox tab to delete our record of them.</li>
  <li><strong>Revoke access at the provider</strong> using the links in sections 3 and 4. We can then no longer reach your account; use option 3 to have the remaining records deleted.</li>
  <li><strong>Email us.</strong> Send a message to <a href="mailto:${email}?subject=Data%20deletion%20request">${email}</a> with the subject "Data deletion request" and your store's myshopify.com domain (or the connected account's username). We confirm by email and delete the data within 30 days.</li>
  <li><strong>Uninstall the App</strong> from your Shopify admin. This deletes all of your data at once, as described in section 6.</li>
</ol>
<p>We also respond to Shopify's mandatory privacy requests (<code>customers/data_request</code>, <code>customers/redact</code> and <code>shop/redact</code>). <strong>For Instagram (Meta) and TikTok users</strong>, this section is our data deletion instructions.</p>

<h2>8. Security</h2>
<p>Data is sent over HTTPS. OAuth tokens are encrypted at rest, visitor IP addresses are stored only as salted hashes, OAuth connections use a signed, time-limited state value to prevent request forgery, and access to the App's admin requires a valid Shopify session. Only authorized ${company} staff can access production systems, and only when needed to run or support the App. No method of transmission or storage is completely secure; if a breach affects your data, we will notify you and the authorities as the law requires.</p>

<h2>9. Your rights</h2>
<p>Depending on where you live, you may have the right to access, correct, delete or export your personal information, to object to or restrict its processing, and to withdraw consent (for example by disconnecting an account) at any time. You may also complain to your local data protection authority.</p>
<p><strong>EEA, UK and Switzerland (GDPR).</strong> We process your data to perform our contract with you (providing the App), on the basis of your consent (connected accounts), and for our legitimate interests (security, support and improving the App). For your storefront visitors' data, you are the controller and we act as your processor.</p>
<p><strong>California and other US states.</strong> We do not sell or "share" personal information for cross-context behavioral advertising, and we will not treat you differently for exercising your rights.</p>
<p>Merchants can exercise these rights by contacting us at <a href="mailto:${email}">${email}</a>; we may need to verify your identity and will reply within 30 days. Storefront visitors should contact the store's merchant, who controls their store's data; we will assist the merchant as required.</p>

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
  legalPage({ title: "Privacy Policy", bodyHtml: body, request });
