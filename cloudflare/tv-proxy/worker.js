// tv-proxy: proxy Netwatch & Dashboard Komoditas agar bisa di-embed di Dashboard TV (sys.pema.co.id/dashboard-tv)
// Halaman yang tampil juga digulir otomatis (turun pelan, jeda, kembali ke atas) lewat skrip yang disisipkan Worker.
//
// Variabel (Settings > Variables and Secrets):
//   FRAME_ALLOW        teks   : origin yang boleh meng-embed, mis. https://sys.pema.co.id (boleh beberapa, pisahkan spasi/koma)
//   ALLOW_IPS          teks   : opsional, IP publik yang boleh membuka proxy langsung di tab browser (pisahkan spasi/koma)
//   NETWATCH_EMAIL     secret : akun Netwatch khusus TV (hak baca saja)
//   NETWATCH_PASSWORD  secret
//
// Custom Domain: tv-netwatch.pema.co.id dan tv-komoditas.pema.co.id

// Netwatch dibuat untuk layar biasa (kolom tengah maksimal ~1150px, teks kecil). Di TV: skala huruf mengikuti lebar layar
// (semua ukuran Tailwind berbasis rem ikut membesar), kolom dilebarkan penuh, dan tabel tidak lagi memaksa lebar 720px.
const NETWATCH_CSS = `
html { font-size: 16px !important; font-size: clamp(15px, 1.12vw, 46px) !important; }
.max-w-6xl, .max-w-5xl, .max-w-3xl, .max-w-2xl { max-width: 100% !important; }
.min-w-\\[720px\\] { min-width: 0 !important; }
`;

const UPSTREAM = {
  "tv-netwatch.pema.co.id": { origin: "https://netwatch.pema.co.id", autoLogin: true, css: NETWATCH_CSS },
  "tv-komoditas.pema.co.id": { origin: "https://komoditas.pema.co.id", autoLogin: false },
};

const NETWATCH_LOGIN_PATH = "/api/v1/auth/login";
// Endpoint yang tidak boleh dipanggil lewat proxy (sesi bersama milik TV).
const BLOCKED_PATHS = [/^\/api\/v1\/auth\/(login|logout|password|register)/i];

const SCROLL_PATH = "/__tv-scroll.js";
// Skrip gulir otomatis: cari wadah yang paling panjang bisa digulir, turun pelan, jeda di bawah, lalu kembali ke atas.
const SCROLL_JS = `(function () {
  var SPEED = 40;      // px per detik
  var HOLD = 5000;     // jeda di atas dan di bawah (ms)
  var last = 0, wait = 0, dir = 1, target = null, pick = 0;
  function scrollable() {
    var best = document.scrollingElement || document.documentElement;
    var bestMax = best.scrollHeight - best.clientHeight;
    var all = document.body ? document.body.getElementsByTagName('*') : [];
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      var max = el.scrollHeight - el.clientHeight;
      if (max > bestMax + 4 && max > 40) {
        var oy = getComputedStyle(el).overflowY;
        if (oy === 'auto' || oy === 'scroll' || oy === 'overlay') { best = el; bestMax = max; }
      }
    }
    return best;
  }
  function tick(t) {
    if (!last) last = t;
    var dt = t - last; last = t;
    if (!target || t - pick > 5000) { target = scrollable(); pick = t; }
    var max = target.scrollHeight - target.clientHeight;
    if (max <= 4) { requestAnimationFrame(tick); return; }
    if (wait > 0) { wait -= dt; requestAnimationFrame(tick); return; }
    var y = target.scrollTop + dir * SPEED * dt / 1000;
    if (y >= max) { y = max; dir = -1; wait = HOLD; }
    else if (y <= 0) { y = 0; dir = 1; wait = HOLD; }
    target.scrollTop = y;
    requestAnimationFrame(tick);
  }
  function start() { requestAnimationFrame(tick); }
  if (document.readyState === 'complete') setTimeout(start, 3000);
  else window.addEventListener('load', function () { setTimeout(start, 3000); });
})();`;

// Cookie sesi Netwatch disimpan di memori isolate Worker; login ulang otomatis bila kedaluwarsa (401).
let sessionCookie = null;
let loginPromise = null;

const list = (v) => (v || "").split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const target = UPSTREAM[url.hostname];
    if (!target) return text(404, "Not found");

    const frameAllow = list(env.FRAME_ALLOW).map((o) => o.replace(/\/+$/, ""));
    if (!isAllowed(request, frameAllow, list(env.ALLOW_IPS))) {
      return text(403, "Hanya bisa dibuka dari Dashboard TV.");
    }

    if (url.pathname === SCROLL_PATH) {
      return new Response(SCROLL_JS, { headers: { "content-type": "application/javascript; charset=utf-8", "cache-control": "no-store" } });
    }

    // TV hanya membaca: tolak semua method yang mengubah data, dan endpoint auth.
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) return text(405, "Read-only");
    if (BLOCKED_PATHS.some((re) => re.test(url.pathname))) return text(403, "Blocked");

    const upstreamUrl = target.origin + url.pathname + url.search;
    let res = await forward(request, upstreamUrl, target, env);

    // Sesi Netwatch habis: login ulang sekali lalu ulangi request.
    if (target.autoLogin && res.status === 401) {
      sessionCookie = null;
      try {
        await ensureLogin(target, env);
      } catch (e) {
        return text(502, "Login Netwatch gagal: " + e.message);
      }
      res = await forward(request, upstreamUrl, target, env);
    }

    return rewriteResponse(res, url, target, frameAllow);
  },
};

function isAllowed(request, frameAllow, allowIps) {
  const ip = request.headers.get("cf-connecting-ip") || "";
  if (allowIps.includes(ip)) return true;

  const dest = request.headers.get("sec-fetch-dest");
  const site = request.headers.get("sec-fetch-site");
  if (!dest) return false; // bukan browser modern (curl, dsb.)
  if (dest === "document") return false; // dibuka langsung di tab

  if (dest === "iframe") {
    // Halaman awal di dalam iframe: harus dari Dashboard TV.
    const ref = request.headers.get("referer") || "";
    let refOrigin = "";
    try { refOrigin = new URL(ref).origin; } catch {}
    return frameAllow.includes(refOrigin) || site === "same-origin";
  }
  // Aset, API, dan stream dari dalam halaman yang sudah ter-embed.
  return site === "same-origin";
}

async function ensureLogin(target, env) {
  if (sessionCookie) return sessionCookie;
  if (!loginPromise) {
    loginPromise = login(target, env).finally(() => { loginPromise = null; });
  }
  return loginPromise;
}

async function login(target, env) {
  if (!env.NETWATCH_EMAIL || !env.NETWATCH_PASSWORD) {
    throw new Error("secret NETWATCH_EMAIL / NETWATCH_PASSWORD belum diisi");
  }
  const res = await fetch(target.origin + NETWATCH_LOGIN_PATH, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ email: env.NETWATCH_EMAIL, password: env.NETWATCH_PASSWORD }),
    redirect: "manual",
  });
  if (!res.ok) {
    throw new Error("HTTP " + res.status + " (email " + String(env.NETWATCH_EMAIL).length + " karakter, sandi " + String(env.NETWATCH_PASSWORD).length + " karakter)");
  }
  const cookies = (res.headers.getSetCookie ? res.headers.getSetCookie() : [res.headers.get("set-cookie")])
    .filter(Boolean)
    .map((c) => c.split(";")[0].trim());
  if (!cookies.length) throw new Error("tidak ada cookie sesi di respons login");
  sessionCookie = cookies.join("; ");
  return sessionCookie;
}

async function forward(request, upstreamUrl, target, env) {
  const headers = new Headers();
  for (const h of ["accept", "accept-language", "cache-control", "if-none-match", "if-modified-since", "last-event-id", "range"]) {
    const v = request.headers.get(h);
    if (v) headers.set(h, v);
  }
  // Cookie dari browser TV tidak diteruskan; Netwatch memakai cookie sesi milik Worker.
  if (target.autoLogin) {
    try {
      headers.set("cookie", await ensureLogin(target, env));
    } catch (e) {
      return text(502, "Login Netwatch gagal: " + e.message);
    }
  } else {
    const c = request.headers.get("cookie");
    if (c) headers.set("cookie", c);
  }

  return fetch(upstreamUrl, { method: request.method, headers, redirect: "manual" });
}

function rewriteResponse(res, url, target, frameAllow) {
  const headers = new Headers(res.headers);

  // Izinkan di-embed hanya oleh Dashboard TV.
  headers.delete("x-frame-options");
  const csp = headers.get("content-security-policy");
  const fa = "frame-ancestors " + (frameAllow.length ? frameAllow.join(" ") : "'none'");
  headers.set(
    "content-security-policy",
    csp ? csp.replace(/frame-ancestors[^;]*;?/i, "").replace(/;?\s*$/, "") + "; " + fa : fa
  );

  // Cookie sesi Netwatch tidak pernah dikirim ke browser.
  if (target.autoLogin) headers.delete("set-cookie");

  // Redirect ke host asli diarahkan kembali ke host proxy.
  const loc = headers.get("location");
  if (loc && loc.startsWith(target.origin)) {
    headers.set("location", url.origin + loc.slice(target.origin.length));
  }

  headers.set("referrer-policy", "same-origin");
  headers.set("x-robots-tag", "noindex");

  // Halaman HTML: sisipkan skrip gulir otomatis (dimuat dari host proxy sendiri, jadi lolos CSP script-src 'self').
  const type = headers.get("content-type") || "";
  if (res.status === 200 && type.includes("text/html")) {
    headers.delete("content-length");
    headers.delete("etag");
    headers.delete("last-modified");
    // jangan di-cache browser TV, supaya skrip gulir selalu ikut termuat
    headers.set("cache-control", "no-store");
    const out = new Response(res.body, { status: res.status, statusText: res.statusText, headers });
    const rw = new HTMLRewriter();
    if (target.css) rw.on("head", { element(el) { el.append("<style>" + target.css + "</style>", { html: true }); } });
    return rw
      .on("body", { element(el) { el.append('<script src="' + SCROLL_PATH + '"></script>', { html: true }); } })
      .transform(out);
  }

  // Selain HTML diteruskan apa adanya (termasuk stream EventSource).
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

function text(status, msg) {
  return new Response(msg, { status, headers: { "content-type": "text/plain; charset=utf-8" } });
}
