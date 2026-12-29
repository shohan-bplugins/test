import { LEGAL, legalPage } from "../utils/legalPage.server";

// Public Terms of Service: /terms.

const { appName, company, email } = LEGAL;

const body = `
<p>These Terms of Service ("Terms") govern your use of ${appName} (the "App"), a Shopify app provided by ${company} ("we", "us"). By installing or using the App you agree to these Terms. If you do not agree, do not install or use the App.</p>

<h2>1. The App</h2>
<p>The App lets Shopify merchants add customizable video players to their online store, including videos uploaded to Shopify and videos from YouTube, Vimeo, Google Drive, Dropbox, TikTok and Instagram, and view analytics about how those videos are watched.</p>

<h2>2. Eligibility and accounts</h2>
<p>You must have a Shopify store and be authorized to install apps on it. You are responsible for all activity under your store's use of the App and for keeping access to your Shopify account secure.</p>

<h2>3. Plans and billing</h2>
<ul>
  <li>The App offers a free plan and paid plans. Features and limits of each plan are shown in the App.</li>
  <li>Paid plans are billed by Shopify through your Shopify invoice, under Shopify's billing terms. Free trials, if offered, convert to paid plans unless cancelled before the trial ends.</li>
  <li>You can change or cancel your plan at any time in the App. Charges already billed are non-refundable except where required by law or Shopify's policies.</li>
  <li>We may change prices with advance notice. Price changes do not affect a billing period already paid for.</li>
</ul>

<h2>4. Your content</h2>
<p>You keep all rights to the videos, images, text and settings you use with the App ("Your Content"). You grant us a limited licence to host, process and display Your Content only as needed to operate the App for you.</p>
<p>You are responsible for Your Content and confirm that you have all rights and permissions needed to use it in your store. In particular, when you add videos from TikTok, Instagram, YouTube, Vimeo or any other creator or platform, including videos you did not create, you are responsible for having the right to display them and for following that platform's terms and the creator's rights.</p>

<h2>5. Third-party services</h2>
<p>The App works with services we do not control, including Shopify, Google Drive, Dropbox, TikTok, Instagram, YouTube and Vimeo. Your use of those services is governed by their own terms and privacy policies, including the <a href="https://www.tiktok.com/legal/page/global/terms-of-service/en" rel="noopener">TikTok Terms of Service</a> and <a href="https://help.instagram.com/581066165581870" rel="noopener">Instagram Terms of Use</a>. Videos from YouTube, Vimeo and TikTok play in those platforms' embedded players. When Instagram provides the video file, an Instagram video plays in the App's own player, and the App copies the file to your store's Shopify Files when you use the video in a player; other Instagram videos play in Instagram's official embed. Add an Instagram video only if you have the right to copy it and show it in your store.</p>
<p>Connecting a Google Drive, TikTok or Instagram account, or choosing videos from Dropbox, is optional. When you connect one, you authorize the App to access it only as described in our <a href="/privacy">Privacy Policy</a>, and you can disconnect at any time. When you add a Google Drive video, the App makes it viewable by anyone with its link so it can play on your storefront, and when you choose a Dropbox video, Dropbox creates a link that anyone can view it with; you are responsible for choosing only videos you are willing to make viewable this way. If a third-party service changes, limits or discontinues its features or API, the related App features may change or stop working, and we are not responsible for that.</p>

<h2>6. Acceptable use</h2>
<p>You agree not to use the App to:</p>
<ul>
  <li>display content that is illegal, infringing, harmful, deceptive, hateful or sexually explicit;</li>
  <li>infringe anyone's intellectual property, privacy or other rights;</li>
  <li>break the law, Shopify's terms or the terms of a connected service;</li>
  <li>interfere with, overload, reverse engineer or attempt to gain unauthorized access to the App or its systems;</li>
  <li>resell or redistribute the App without our written permission.</li>
</ul>
<p>We may remove content or suspend access if we reasonably believe these Terms are being violated.</p>

<h2>7. Privacy</h2>
<p>Our <a href="/privacy">Privacy Policy</a> explains what information we collect and how we use it, including anonymous video analytics about your storefront visitors. As the merchant, you are responsible for informing your store's visitors about the use of the App on your store, for example in your store's own privacy policy and cookie notice where the law requires it.</p>

<h2>8. Our intellectual property</h2>
<p>The App, including its software, design and documentation, belongs to ${company} and its licensors. These Terms give you a limited, non-exclusive, non-transferable right to use the App for your Shopify store while it is installed. All other rights are reserved.</p>

<h2>9. Availability and changes</h2>
<p>We work to keep the App available and reliable, but we do not guarantee that it will be uninterrupted or error-free. We may add, change or remove features. We will try to give notice of changes that significantly reduce functionality you pay for.</p>

<h2>10. Termination</h2>
<p>You can stop using the App at any time by uninstalling it. We may suspend or end your access if you violate these Terms or if we discontinue the App. When the App is uninstalled, your data is deleted as described in the Privacy Policy, and videos stored in your own Shopify Files, Google Drive, Dropbox, TikTok or Instagram account remain there.</p>

<h2>11. Disclaimer of warranties</h2>
<p>To the fullest extent permitted by law, the App is provided "as is" and "as available", without warranties of any kind, express or implied, including warranties of merchantability, fitness for a particular purpose and non-infringement.</p>

<h2>12. Limitation of liability</h2>
<p>To the fullest extent permitted by law, ${company} will not be liable for any indirect, incidental, special, consequential or punitive damages, or for lost profits, revenue, data or goodwill, arising from your use of the App. Our total liability for any claim relating to the App is limited to the amount you paid us for the App in the twelve months before the claim arose.</p>

<h2>13. Indemnity</h2>
<p>You agree to defend and indemnify ${company} against claims, damages and costs arising from Your Content or from your violation of these Terms or of any law or third-party right.</p>

<h2>14. Changes to these Terms</h2>
<p>We may update these Terms from time to time. The "Last updated" date above shows when they last changed. If you keep using the App after changes take effect, you accept the updated Terms.</p>

<h2>15. Contact</h2>
<p>Questions about these Terms: <a href="mailto:${email}">${email}</a>.</p>
`;

export const loader = ({ request }) =>
  legalPage({ title: "Terms of Service", bodyHtml: body, request, updated: "December 29, 2026" });
