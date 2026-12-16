// ValueTechWala — admin login relay (Cloudflare Worker)
// -------------------------------------------------------
// This is the server side of the admin panel's OTP login. It is the ONLY
// place the Resend key ever lives (never in the panel's source). It:
//
//   POST /send   → emails a fresh 6-digit code to LOGIN_EMAIL via Resend
//   POST /verify → checks the code, mints a signed 10-minute session token
//   POST /check  → validates a stored session token (panel auto-login)
//
// One-time deploy (full steps in admin/SETUP.md, "Login relay"):
//   1. cloudflare.com → Workers → Create Worker → paste this file
//   2. Settings → Variables and Secrets:
//        RESEND_API_KEY  (secret)  your key from resend.com/api/keys
//        OTP_SECRET      (secret)  any long random string, e.g. `openssl rand -hex 32`
//        LOGIN_EMAIL      (var)    j2747250@gmail.com (today; your verified
//                                   Resend address — see header note for domains)
//        RESEND_FROM      (var, optional) e.g. "ValueTechWala <admin@valuetechwala.com>"
//                                   (only if you verify your domain at Resend → Domains)
//   3. Workers → your worker → Storage → KV Namespace → create "OTPS", bind as OTPS
//   4. Deploy. The panel already defaults to the live URL
//      (https://vtw-login.rupeeresolve-tools.workers.dev); if you move it,
//      update DEFAULT_RELAY in admin/admin.html.
//
//   Config already set on the live worker:
//     vars:    LOGIN_EMAIL=j2747250@gmail.com (Resend free plan: your own
//              verified address; to use a domain like support@valuetechwala.com,
//              verify it at Resend → Domains, set RESEND_FROM, then LOGIN_EMAIL)
//     secrets: RESEND_API_KEY, OTP_SECRET

const CODE_TTL = 10 * 60;   // code lifetime (seconds)
const MAX_TRIES = 5;        // wrong-code attempts per code, then the code is voided
const MAX_SENDS = 3;        // /send per IP per window
const MAX_VERIFY = 10;      // /verify per IP per window
const SEND_WINDOW = 10 * 60;
const SESSION_MIN = 10;     // session token lifetime (minutes)

const PANEL_URL = "https://valuetechwala.com/admin/admin.html";

function corsHeaders(origin) {
  const h = new Headers({ "content-type": "application/json" });
  if (origin) {
    h.set("access-control-allow-origin", origin);
    h.set("access-control-allow-methods", "POST, OPTIONS");
    h.set("access-control-allow-headers", "content-type");
    h.set("access-control-max-age", "86400");
  }
  return h;
}
function json(obj, status = 200, origin = null) {
  return new Response(JSON.stringify(obj), { status, headers: corsHeaders(origin) });
}

function originAllowed(origin) {
  if (!origin || origin === "null") return true; // file:// / same-tab edge cases
  try {
    const u = new URL(origin);
    return (
      u.hostname === "valuetechwala.com" || u.hostname.endsWith(".valuetechwala.com") ||
      u.hostname === "localhost" || u.hostname === "127.0.0.1"
    );
  } catch { return false; }
}

/* ---- signed session tokens: "<expMs>.<base64url(HMAC-SHA256(expMs))>" ---- */
function b64url(buf) {
  return btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function sessionSig(exp, secret) {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(String(exp)));
  return b64url(sig);
}
function b64urlToBytes(s) {
  const pad = s + "=".repeat((4 - (s.length % 4)) % 4);
  return Uint8Array.from(atob(pad.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
}
async function sessionValid(token, secret) {
  const [exp, sig] = String(token || "").split(".");
  const n = Number(exp);
  if (!Number.isFinite(n) || n < Date.now() || !sig) return false;
  const expect = await sessionSig(n, secret);
  const a = b64urlToBytes(sig), b = b64urlToBytes(expect);
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

/* ---- the three routes ---- */
async function doSend(env, ip, origin) {
  if (!env.LOGIN_EMAIL) return json({ error: "relay not configured: LOGIN_EMAIL missing" }, 500, origin);
  if (!env.RESEND_API_KEY) return json({ error: "relay not configured: RESEND_API_KEY missing — set it in the worker's Secrets, then retry" }, 500, origin);
  const rlKey = "rl:" + ip;
  const n = Number((await env.OTPS.get(rlKey)) || "0");
  if (n >= MAX_SENDS) return json({ error: "too many requests — wait a few minutes", retry_in: SEND_WINDOW }, 429, origin);
  await env.OTPS.put(rlKey, String(n + 1), { expirationTtl: SEND_WINDOW });

  const rnd = new Uint32Array(1);
  crypto.getRandomValues(rnd);
  const code = String(100000 + (rnd[0] % 900000));
  await env.OTPS.put("otp:current", JSON.stringify({ code, exp: Date.now() + CODE_TTL * 1000, tries: 0 }), { expirationTtl: CODE_TTL });

  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: "Bearer " + env.RESEND_API_KEY,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      from: env.RESEND_FROM || "ValueTechWala <onboarding@resend.dev>",
      to: env.LOGIN_EMAIL,
      subject: "ValueTechWala admin login code",
      html:
        '<div style="font-family:ui-sans-serif,system-ui,sans-serif;max-width:440px;margin:0 auto;padding:24px">' +
        '<h2 style="margin:0 0 8px">ValueTechWala — store admin</h2>' +
        '<p style="color:#555">Use this one-time code to open the admin panel. It expires in ' +
        CODE_TTL / 60 + ' minutes. If this wasn\'t you, ignore this email.</p>' +
        '<div style="font-family:ui-monospace,monospace;font-size:28px;letter-spacing:8px;background:#f3f4f0;border:1px solid #e2e4dc;border-radius:8px;padding:14px;text-align:center;margin:16px 0">' +
        code + '</div>' +
        '<p><a href="' + PANEL_URL + '" style="display:inline-block;padding:10px 16px;background:#141714;color:#fff;border-radius:8px;text-decoration:none">Open the admin panel</a></p>' +
        '<p style="font-size:12px;color:#999">Do not share this email. Only this address can log in.</p></div>',
    }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return json({ error: "email failed: " + (j.message || "HTTP " + r.status) }, 502, origin);
  return json({ ok: true, code_ttl: CODE_TTL, cooldown: 30, to: env.LOGIN_EMAIL }, 200, origin);
}

async function doVerify(env, body, ip, origin) {
  // brute-force guard: cap /verify per IP regardless of code state
  const vKey = "v:" + ip;
  const vn = Number((await env.OTPS.get(vKey)) || "0");
  if (vn >= MAX_VERIFY) return json({ error: "too many attempts — wait a few minutes, then request a new code" }, 429, origin);
  await env.OTPS.put(vKey, String(vn + 1), { expirationTtl: SEND_WINDOW });

  const cur = JSON.parse((await env.OTPS.get("otp:current")) || "null");
  if (!cur) return json({ error: "no active code — request one first" }, 400, origin);
  if (cur.exp < Date.now()) { await env.OTPS.delete("otp:current"); return json({ error: "code expired — request a new one" }, 400, origin); }
  if (cur.tries >= MAX_TRIES) return json({ error: "too many wrong codes — request a new one" }, 400, origin);
  const code = String(body.code || "").replace(/\D/g, "");
  if (code !== cur.code) {
    cur.tries++;
    if (cur.tries >= MAX_TRIES) { await env.OTPS.delete("otp:current"); } // 5 wrong = code voided
    else await env.OTPS.put("otp:current", JSON.stringify(cur), { expirationTtl: Math.max(1, Math.round((cur.exp - Date.now()) / 1000)) });
    return json({ error: "wrong code", tries_left: Math.max(0, MAX_TRIES - cur.tries) }, 400, origin);
  }
  await env.OTPS.delete("otp:current"); // code is single-use
  const exp = Date.now() + SESSION_MIN * 60 * 1000;
  const sig = await sessionSig(exp, env.OTP_SECRET);
  return json({ ok: true, token: exp + "." + sig, exp }, 200, origin);
}

async function doCheck(env, body, origin) {
  if (!env.OTP_SECRET) return json({ error: "relay not configured: OTP_SECRET missing" }, 500, origin);
  if (!await sessionValid(body.token, env.OTP_SECRET)) return json({ error: "not logged in" }, 401, origin);
  return json({ ok: true }, 200, origin);
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get("origin");
    if (!originAllowed(origin)) return json({ error: "origin not allowed" }, 403);
    const ip = req.headers.get("cf-connecting-ip") || "local";
    const body = await req.json().catch(() => ({}));
    const path = new URL(req.url).pathname;
    try {
      if (req.method === "OPTIONS") return originAllowed(origin) ? new Response(null, { status: 204, headers: corsHeaders(origin) }) : new Response(null, { status: 403 });
      if (req.method !== "POST") return json({ error: "POST only" }, 405, origin);
      if (path === "/send") return await doSend(env, ip, origin);
      if (path === "/verify") return await doVerify(env, body, ip, origin);
      if (path === "/check") return await doCheck(env, body, origin);
      return json({ error: "not found" }, 404, origin);
    } catch (e) {
      return json({ error: e.message || "relay error" }, 500, origin);
    }
  },
};
