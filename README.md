# SmartTools Hub

A free, static website with 21 browser-based tools for PDF, images, text, QR codes, and Word-to-PDF alignment.

## Quick start

Production uses extensionless URLs. For local development use the Pages-compatible server in `test/browser.mjs` (with the pinned dependencies from the GitHub Actions workflow), or use Cloudflare Pages local development. Plain file URLs and generic servers that do not resolve extensionless routes are not supported.

## Production website (Cloudflare Pages)

https://smarttools-hub-e6q.pages.dev/

Cloudflare Pages deploys the `main` branch automatically. Framework preset: None. Build command: empty. Output directory: `.`. The public sitemap and canonical URLs use the Cloudflare address. Internal HTML and JavaScript links use the exact extensionless routes, not redirecting `.html` URLs. Both `/sitemap.xml` and `/sitemap.txt` list the same 27 public URLs; the XML sitemap records the homepage’s significant content update in its lastmod field; `/robots.txt` declares both. `_headers` sets explicit sitemap/robots MIME types and conservative security headers. No account, private tool, or 404 URL belongs in the sitemap.

## Upload preparation workflow

The homepage now puts public tool links first and provides a local upload readiness checker. It checks JPEG/PNG/WebP/PDF signatures, matching extensions, exact file size and selected image dimensions. The sample file is generated in-browser. It does not inspect PDF pages or guarantee a destination accepts a file. The image compressor offers an optional target in decimal KB; it tries bounded lower-quality encodes and reports whether the actual file meets the target. Resize separately if needed. Optional registration remains below the public guides.

## Important limitations

- PDF merge/split/images-to-PDF require pdf-lib 1.17.1 from jsDelivr, and PDF compression additionally requires pdfjs-dist 4.10.38. They need internet access. Files are handled locally in the browser, not sent to our own server.
- DOCX import uses Mammoth 1.8.0 from jsDelivr. Save to PDF uses your browser's print dialog. Detailed Word formatting may change.
- The QR generator is bundled from the MIT-licensed qrcode-generator project.
- PDF "compression" rasterizes pages and **may increase file size**; selectable text, links, and forms can be lost.
- All tools are free and accessible without an account. Accounts use Firebase Authentication (email/password and Google), on the existing Spark project. No analytics SDK or cloud database is used. Avatar style, favourites and opt-in recent tool links are saved in browser storage only.

## Account integration

All 21 public canonical tool URLs contain working interactive tools and instructions, with no registration or Firebase dependency. The /tools catalogue is public. Legacy /use/ links permanently redirect to canonical tool URLs. The free optional account remains at /account with email/password and Google sign-in, avatar and profile settings, favourites and opt-in browser-local history. Keep Firebase authorized domains and API restrictions intact. The account page remains noindex. Never commit service account credentials.

## Development

Run `node test/verify.mjs` to verify the website structure and browser JavaScript syntax. Browser tests run in GitHub Actions against the locally served site and sample files. They cover common scenarios, not every document layout or browser.

## Search visibility and launch checklist

The **Live SEO health** GitHub Actions workflow runs weekly and can also be started manually after deployment. It checks HTTP status, MIME types, both sitemaps, robots, favicon, canonical URLs, public noindex directives and homepage verification. It reports site-side errors only; Google Search Console remains the authority for indexing. It makes read-only requests and does not submit indexing requests or use paid services.

- After a deployment, open the public homepage, robots.txt, and both sitemap URLs; verify HTTP success and content types. Search Console may take time to process submissions. Do not repeatedly submit unchanged sitemaps or indexing requests; a valid live test does not guarantee indexing.
- Keep public descriptions and guides visible to signed-out visitors. Account and error pages are excluded from indexing. Public tools, catalogue and help content remain eligible; legacy /use/ URLs redirect.
- Review Search Console for sitemap fetch failures, canonical selection, coverage, and manual actions. Keep website name and favicon signals consistent; Google chooses how results appear.
- Before AdSense activation, review the actual Sites dashboard rejection reason, check that ad policies and login-access requirements are satisfied, and configure any required consent solution. Do not insert live ad-serving scripts until ready.
- Retest real Google sign-in, registration, verification and reset email delivery after auth/security changes. Monitor Firebase usage and quotas in the console. The automated suite uses mocked auth and does not establish real email delivery.

## QR library license

`qr.js` is from [Kazuhiko Arase's qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), distributed under the MIT license. See `QR-LICENSE.txt`.
