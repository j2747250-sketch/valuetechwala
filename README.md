# ValueTechWala — store website

A fast, static product store (phones, laptops, accessories, AppleCare+) that deploys to
[valuetechwala.com](https://valuetechwala.com) via GitHub Pages.

## Run it locally

No build step. Just serve the folder:

```bash
python3 -m http.server 8000
# open http://localhost:8000            (store)
# open http://localhost:8000/admin/admin.html  (admin dashboard)
```

The admin panel works fully offline against a saved copy; "Publish" only needs the token.

## How it's wired

```
index.html + styles.css      → the store (plain static files, self-hosted fonts, no JS frameworks)
data/catalog.js              → ALL products + store settings (the only file that holds listings)
admin/admin.html             → dashboard: add / edit / remove products, upload photos, publish
.github/workflows/pages.yml  → deploys the whole folder to GitHub Pages on every push
```

## Managing the store (no AI, no developer needed)

Full instructions are in **[admin/SETUP.md](admin/SETUP.md)** — a one-time token
setup, then daily publishing is one button at
**`valuetechwala.com/admin/admin.html`**.

## Notes

- `logo.webp` is the brand mark used in the header, footer and favicon.
- Product photos live in `assets/products/` as compressed WebP; the admin
  uploader writes new ones there automatically when you publish.
- `scripts/fetch_images.py` and `image-sources.json` are from an older
  image-download pipeline and are no longer used by the site or the workflow.
