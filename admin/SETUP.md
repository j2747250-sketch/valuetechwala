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

### 0. Log in with a code by email (OTP)
The panel is locked for everyone. To open it you press **Send login code**, and a **6-digit code is emailed to your inbox** — currently `j2747250@gmail.com` (the relay's `LOGIN_EMAIL`). Enter the code and you're in. Only someone who can read that inbox can get in. The code is single-use, valid 10 minutes; after a successful login the panel stays unlocked on your device for 10 minutes.

> **Changing the login inbox:** edit the worker's `LOGIN_EMAIL` var (Cloudflare → Workers → vtw-login → Settings → Variables; or `cd admin && npx wrangler variables set "LOGIN_EMAIL=you@x.com" --config wrangler.json`) and keep the display constant `RELAY_TARGET` in `admin/admin.html` in sync (display-only).
> **Using `support@valuetechwala.com` instead:** Resend's free plan can only mail your *own verified* address or a *verified domain*. To mail support@ on valuetechwala.com: Resend → **Domains** → verify `valuetechwala.com` (DNS records, ~minutes–hours), set the worker var `RESEND_FROM` to e.g. `ValueTechWala <support@valuetechwala.com>`, then set `LOGIN_EMAIL` to that address. Until then it's your Gmail.

**How it's wired (already deployed for you):**
- The panel's source contains *no* secret. It just calls a tiny **relay** — a Cloudflare Worker at `https://vtw-login.rupeeresolve-tools.workers.dev` (free tier).
- The relay is where the sensitive things live, server-side: your **Resend API key** (sends the email) and an **OTP signing secret** (issues 10-minute login sessions). GitHub Pages is static and can't send mail, and a key in the panel would be readable in DevTools — so both live only in the worker.
- The worker source is in [`admin/login-worker.mjs`](login-worker.mjs); its Cloudflare config (KV namespace `OTPS`, `LOGIN_EMAIL`) is in [`admin/wrangler.json`](wrangler.json). `OTP_SECRET` is already set in Cloudflare; `RESEND_API_KEY` is set from your Resend account.

**If the relay ever needs re-deploying** (e.g. you move hosts or a secret rotates): `cd admin && npx wrangler deploy --config wrangler.json`, then set the two secrets with `npx wrangler secret put RESEND_API_KEY` / `OTP_SECRET`. The panel already points at the deployed URL by default, so no panel change is needed unless the URL changes.

Notes:
- Resend's free tier is ~100 emails/day — plenty. By default mail shows as from Resend's onboarding domain; to brand it, verify your domain at Resend → Domains and set the worker's `RESEND_FROM` variable.
- The relay rate-limits both `/send` (3/10min/IP) and `/verify` (10/10min/IP) and voids a code after 5 wrong guesses, so brute-forcing the 6-digit code isn't viable.
- If you rotate `OTP_SECRET`, in-flight sessions (max 10 min) just die — you log in again.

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

1. Open the admin panel and **sign in**: *Send login code* → check the login inbox (`j2747250@gmail.com` today; see step 0 to change it) → enter the 6-digit code. (You stay signed in for 10 minutes.)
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
| `admin/login-worker.mjs` | The OTP relay (deployed to Cloudflare, step 0) | only on Cloudflare |
| `admin/wrangler.json` | The relay's Cloudflare config (KV + vars) | only when re-deploying the relay |
| `assets/products/*.webp` | Product photos | via the admin's photo uploader |
| `.github/workflows/pages.yml` | Auto-deploys the folder to Pages | no |

## Troubleshooting

- **“Send login code” says `relay not configured: RESEND_API_KEY missing`** → the relay's email key isn't set yet. Create one at [resend.com → API Keys](https://resend.com/api/keys) and set it: `cd admin && echo "re_…" | npx wrangler secret put RESEND_API_KEY --config wrangler.json`.
- **“Relay unreachable / didn't respond”** → the Cloudflare worker is down or the URL changed. Re-check the relay URL in the panel's **Relay settings**, or re-deploy (step 0 above).
- **“too many requests — wait a few minutes”** → rate limit (3 codes / 10 min / IP). Wait, or verify you're on a stable connection.
- **“Publish failed: 401”** → the token is invalid or expired. Regenerate it (step 1 above) and paste the new one.
- **“Publish failed: 403 / Repository access”** → the token doesn't have *Contents: Read and write* on this repo. Regenerate with that permission.
- **“Publish failed: 404”** → the repo name in the panel is wrong. It should be exactly `j2747250-sketch/valuetechwala`.
- **Changes not showing on the site** → check `Actions` → `Deploy ValueTechWala to GitHub Pages`; it completes in ~1 minute after a push. Also try a hard refresh (Cmd/Ctrl+Shift+R) to beat the browser cache.
- **Photo looks wrong** → the uploader keeps your original *aspect ratio*; for square-ish, light-background product shots it looks best. The card always crops to a 4:3 box with the photo contained (not stretched).

## Security note

- **OTP by email** — the panel boots locked and only opens with a code emailed to your login inbox (`j2747250@gmail.com` today — the relay's `LOGIN_EMAIL`). The code is 6 digits, single-use, expires in 10 minutes, and the relay limits sends (3 per IP per 10 min) and verify attempts (10 per IP, 5 per code). The credential that matters is **your email inbox**, not anything in the page source.
- **Relay holds the secrets** — the Resend API key and the session-signing secret live in the Cloudflare Worker's *Secrets*, never in the repo or the panel. A leaked repo still can't send logins.
- **GitHub token** — the other credential involved lives only in *your* browser. Without it the panel can do nothing, and with it the token can only touch this one repo.
- If the relay worker is ever deleted/lost: it's ~150 lines, re-deploy it in 5 minutes, and set the same `OTP_SECRET` if you want old sessions to keep working (otherwise just log in again).
