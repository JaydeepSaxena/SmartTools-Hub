# SmartTools Hub

A free, static website with 21 browser-based tools for PDF, images, text, QR codes, and Word-to-PDF alignment.

## Quick start

Production uses extensionless URLs. For local development use the Pages-compatible server in `test/browser.mjs` (with the pinned dependencies from the GitHub Actions workflow), or use Cloudflare Pages local development. Plain file URLs and generic servers that do not resolve extensionless routes are not supported.

## Production website (Cloudflare Pages)

https://smarttools-hub-e6q.pages.dev/

Cloudflare Pages deploys the `main` branch automatically. Framework preset: None. Build command: empty. Output directory: `.`. The public sitemap and canonical URLs use the Cloudflare address. Internal HTML and JavaScript links use the exact extensionless routes, not redirecting `.html` URLs. Both `/sitemap.xml` and `/sitemap.txt` list the same 26 public URLs; `/robots.txt` declares both. `_headers` sets explicit sitemap/robots MIME types and conservative security headers. No account or 404 URL belongs in the sitemap.

## Important limitations

- PDF merge/split/images-to-PDF require pdf-lib 1.17.1 from jsDelivr, and PDF compression additionally requires pdfjs-dist 4.10.38. They need internet access. Files are handled locally in the browser, not sent to our own server.
- DOCX import uses Mammoth 1.8.0 from jsDelivr. Save to PDF uses your browser's print dialog. Detailed Word formatting may change.
- The QR generator is bundled from the MIT-licensed qrcode-generator project.
- PDF "compression" rasterizes pages and **may increase file size**; selectable text, links, and forms can be lost.
- A free account is required to use the tools; the public home page, tool descriptions, and help remain readable without sign-in. Accounts use Firebase Authentication (email/password and Google), on the existing Spark project. No analytics SDK or cloud database is used. Avatar style, favourites and opt-in recent tool links are saved in browser storage only.

## Account integration

New signed-out visitors see a real registration form and existing-account sign-in link directly on the homepage. The form uses the same Firebase signup and Google functions as the account page; success goes to the profile dashboard. Signed-in visitors see a workspace shortcut instead. The publicly crawlable homepage and tool guides are never redirected or blocked; tool controls still require authentication. Visit `/account` (or `/account?mode=register`) at any time. The tool interface is gated by the Firebase session on every tool page; this is a client-side access requirement for browser-only utilities, not a server-side authorization boundary. No private resources are protected by the gate. Firebase project `smarttools-hub-a5355` must have Email/Password and Google enabled and `smarttools-hub-e6q.pages.dev` in Authentication authorized domains. The Firebase web SDK is loaded from Google's CDN at the pinned version. Google uses popup sign-in; users may need to permit popups. Account pages are noindex and do not have ad scripts. Verify real email delivery and Google sign-in with a test account after deployment. The public web configuration is not an Admin credential; never commit service account credentials.

## Development

Run `node test/verify.mjs` to verify the website structure and browser JavaScript syntax. Browser tests run in GitHub Actions against the locally served site and sample files. They cover common scenarios, not every document layout or browser.

## Search visibility and launch checklist

- After a deployment, open the public homepage, robots.txt, and both sitemap URLs; verify HTTP success and content types. Search Console may take time to process submissions. Do not repeatedly submit unchanged sitemaps or indexing requests; a valid live test does not guarantee indexing.
- Keep public descriptions and guides visible to signed-out visitors. Account and error pages are excluded from indexing; public tool guide pages remain indexable. Tool controls require sign-in.
- Review Search Console for sitemap fetch failures, canonical selection, coverage, and manual actions. Keep website name and favicon signals consistent; Google chooses how results appear.
- Before AdSense activation, review the actual Sites dashboard rejection reason, check that ad policies and login-access requirements are satisfied, and configure any required consent solution. Do not insert live ad-serving scripts until ready.
- Retest real Google sign-in, registration, verification and reset email delivery after auth/security changes. Monitor Firebase usage and quotas in the console. The automated suite uses mocked auth and does not establish real email delivery.

## QR library license

`qr.js` is from [Kazuhiko Arase's qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), distributed under the MIT license. See `QR-LICENSE.txt`.
