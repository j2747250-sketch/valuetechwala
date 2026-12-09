# ValueTechWala — local image build

All 31 product entries, prices, filters and WhatsApp buttons are preserved. The HTML references ONLY relative product image paths (assets/products/*.webp). The logo remains embedded. This package contains a build script and source manifest, not the product image bytes: external downloads were blocked when packaging. The three previously broken image sources have alternatives. Other source URLs are retained from the previous edition and may need replacement if blocked or stale. Use only images you have permission to reproduce; replace the source URLs or place authorized photos directly in the specified paths before publishing. Existing valid WebP files are preserved by the build script.

## GitHub Pages
1. Extract this ZIP at the root of your existing repository. Include the hidden .github directory. Keep existing CNAME/domain configuration. If you already have a Pages deployment workflow, disable the old conflicting workflow or integrate this build step into it.
2. In GitHub repository Settings > Pages > Build and deployment, select GitHub Actions as the source.
3. Commit/push all files to main (or master). Alternatively use Actions > Build local product images and deploy Pages > Run workflow.
4. Check the workflow log for the count of local photos and download its image-download-report artifact. The ValueTechWala-built-site artifact contains index.html and the actual image assets successfully obtained by the runner; these are also deployed to Pages. Missing files show a graceful unavailable label, not a remote image. The workflow does not commit fetched photos into your repository; download the built-site artifact and commit assets/products/ if you want to persist them and avoid fetching them again.

## Local build (Mac/Windows/Linux with Python 3)
From the extracted directory:

    python3 -m pip install Pillow
    python3 scripts/fetch_images.py

For strict validation (fail when any image is missing): python3 scripts/fetch_images.py --strict
Open index.html after building, or use python3 -m http.server 8000 and visit http://localhost:8000.

## Manual replacement
Use the exact filenames in image-sources.json. Provide valid WebP files, not renamed JPEG/PNG files. Missing or blocked images are reported, not replaced with invented photos. Some laptop images are series references rather than exact model variants. Image sources may not grant commercial republication rights; confirm permission before hosting.
