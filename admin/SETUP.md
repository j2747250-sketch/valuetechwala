# ValueTechWala — Admin & publishing guide

Everything you need to run the store. **You never need an AI or a developer for product changes — the admin panel handles it all.**

## How it works

```
admin/admin.html  →  you edit products here
        │
        ▼  (publish)
data/catalog.js   →  the single file the store reads
        │
        ▼  (GitHub auto-deploys)
valuetechwala.com →  your visitors see it live (~1 min)
```

- The public site (`index.html` + `styles.css`) is a plain static page — no build step, no frameworks, self-hosted fonts. Fast.
- All products live in one file: `data/catalog.js`.
- The admin dashboard at `https://valuetechwala.com/admin/admin.html` loads that file, lets you add/edit/delete products, upload photos (auto-compressed in your browser), and publish back to GitHub.

## One-time setup (do this ONCE)

### 0. Set a password for the admin panel (10 seconds)
The first time *you* open the panel it asks you to **create a password**. From then on the panel is locked — it shows the product list, the editor and the Publish button only after you enter it.

- The password is stored **only in your own browser**, on your device (a salted SHA-256 hash in localStorage) — it is never sent anywhere and the panel never runs without it.
- If you use a different device or browser, you'll get the "create your password" screen again — set it there too.
- Forgot it? Clear the browser's site data for `valuetechwala.com` (or delete the `vtw.admin.auth` key) and set a new one. That's the same as anyone else's view — the password protects against drive-by visitors, not someone who has your browser profile.

### 1. Create a GitHub token (5 minutes)
1. GitHub → your avatar → **Settings** → **Developer settings** → **Personal access tokens** → **Tokens (fine-grained)** → **Generate new token**.
2. **Expiration:** pick 90+ days (or no expiry if you prefer).
3. **Select repositories:** *Only select repositories* → `valuetechwala`.
4. **Permissions** → Repository permissions → **Contents → Read and write**. Leave everything else off.
5. Generate, then copy the token (`github_pat_…`).

> The token only lets someone push files to *this one repo*. Anyone with it can edit your site — keep it private, and regenerate it (Settings → same page) whenever it leaks.

### 2. Open the admin panel
Go to **`https://valuetechwala.com/admin/admin.html`**.

- It loads your live catalogue automatically.
- In the **Publish** panel at the bottom: keep `j2747250-sketch/valuetechwala` / `main`, paste your token into **GitHub Personal Access Token**, click **Save**.
- The token is stored *only in your own browser* (localStorage). It's sent only to `github.com`. No server, no third party.

That's the one-time setup. Done.

## Daily use (add / change / remove products)

1. Open the admin panel.
2. **Add a product:** `+ Add product` → fill name, brand, category, label, specs, price.
   - For “from ₹” / “ask for a quote” style pricing, leave **Price** blank and put the text in **OR custom price text**.
3. **Photo:** drop an image on the **Photo** box. It's resized to 900px max and compressed to WebP right in your browser — you never upload the original.
4. **Mark it featured** if you want it on the homepage hero.
5. Click **Publish with token** (top bar, or the bottom panel).
6. Wait ~1 minute, refresh the store. Live. ✅

To **remove** a listing: select it on the left → **Delete** → **Publish**.
To **fix a price**: click the product, change the price, **Publish**.
Everything (products *and* store settings like the WhatsApp number) is published with that one button.

## No-token alternative

If you ever don't have a token handy, the **Download files instead** button gives you `catalog.js` (+ a zip of any new photos). Then:

```bash
# put catalog.js at  data/catalog.js
# put the zip's contents in  assets/products/
git add -A && git commit -m "Update catalogue" && git push
```

GitHub Pages picks it up automatically.

## Store settings

In the admin's **Store settings**: WhatsApp number (used by every “Ask on WhatsApp” button), Instagram link, and the public URL used for share links. Publish to apply.

## Files, at a glance

| File | What it is | You edit it? |
|---|---|---|
| `index.html` | The store (structure + store logic) | only to change the design/wording |
| `styles.css` | The look | only for design |
| `data/catalog.js` | **All your products + settings** | **via the admin panel** |
| `admin/admin.html` | The admin dashboard | no |
| `assets/products/*.webp` | Product photos | via the admin's photo uploader |
| `.github/workflows/pages.yml` | Auto-deploys the folder to Pages | no |

## Troubleshooting

- **“Publish failed: 401”** → the token is invalid or expired. Regenerate it (step 1 above) and paste the new one.
- **“Publish failed: 403 / Repository access”** → the token doesn't have *Contents: Read and write* on this repo. Regenerate with that permission.
- **“Publish failed: 404”** → the repo name in the panel is wrong. It should be exactly `j2747250-sketch/valuetechwala`.
- **Changes not showing on the site** → check `Actions` → `Deploy ValueTechWala to GitHub Pages`; it completes in ~1 minute after a push. Also try a hard refresh (Cmd/Ctrl+Shift+R) to beat the browser cache.
- **Photo looks wrong** → the uploader keeps your original *aspect ratio*; for square-ish, light-background product shots it looks best. The card always crops to a 4:3 box with the photo contained (not stretched).

## Security note

- **Password gate** — the admin panel boots locked and only shows the dashboard after your password. It's a client-side lock (GitHub Pages has no server to do real logins), so it stops casual visitors, not someone inspecting the source. The layer that actually protects your repo is the next one:
- **GitHub token** — the only real credential involved lives in *your* browser only. Without it the panel can do nothing (publishing a blank/no-token publish is a friendly no-op), and even with it, the token can only touch this one repo.
- Nothing on the public site holds credentials. If you ever want the panel itself undiscoverable, move `admin/admin.html` to a less obvious path — the gate works anywhere.
