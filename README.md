# SmartTools Hub

A free, static website with 21 browser-based tools for PDF, images, text, QR codes, and Word-to-PDF alignment.

## Quick start

Open `index.html` in a modern browser, or serve the directory with `python -m http.server 8000` and visit `http://localhost:8000`.

## Production website (Cloudflare Pages)

https://smarttools-hub-e6q.pages.dev/

Cloudflare Pages deploys the `main` branch automatically. Framework preset: None. Build command: empty. Output directory: `.`. The public sitemap and canonical URLs use the Cloudflare address.

## Important limitations

- PDF merge/split/images-to-PDF require pdf-lib 1.17.1 from jsDelivr, and PDF compression additionally requires pdfjs-dist 4.10.38. They need internet access. Files are handled locally in the browser, not sent to our own server.
- DOCX import uses Mammoth 1.8.0 from jsDelivr. Save to PDF uses your browser's print dialog. Detailed Word formatting may change.
- The QR generator is bundled from the MIT-licensed qrcode-generator project.
- PDF "compression" rasterizes pages and **may increase file size**; selectable text, links, and forms can be lost.
- No registration, payments, analytics, or third-party API credentials are required.

## Development

Run `node test/verify.mjs` to verify the website structure and browser JavaScript syntax. Browser tests run in GitHub Actions against the locally served site and sample files. They cover common scenarios, not every document layout or browser.

## QR library license

`qr.js` is from [Kazuhiko Arase's qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), distributed under the MIT license. See `QR-LICENSE.txt`.
