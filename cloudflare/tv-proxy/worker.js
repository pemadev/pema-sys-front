// Cloudflare Worker: proxy Netwatch dan Komoditas supaya bisa di-embed di Dashboard TV.
//   tv-netwatch.pema.co.id   -> https://netwatch.pema.co.id   (login otomatis memakai akun di secret)
//   tv-komoditas.pema.co.id  -> https://komoditas.pema.co.id  (tanpa login)
// Yang dilakukan: menghapus X-Frame-Options, mengganti frame-ancestors pada CSP menjadi domain Dashboard TV,
// dan (Netwatch) menyisipkan cookie sesi hasil login server-side, jadi TV tidak perlu login.
//
// Variabel (Settings > Variables and Secrets pada Worker):
//   FRAME_ALLOW      teks, domain Dashboard TV yang boleh meng-embed, mis. "https://sistem.pema.co.id"
//   ALLOW_IPS        teks, opsional: daftar IP yang boleh mengakses dipisah koma. Kosong = hanya bisa dibuka di dalam Dashboard TV.
//   NETWATCH_EMAIL   secret
//   NETWATCH_PASSWORD secret

const SITES = {
  'tv-netwatch.pema.co.id': { origin: 'https://netwatch.pema.co.id', login: true },
  'tv-komoditas.pema.co.id': { origin: 'https://komoditas.pema.co.id', login: false },
};

// cookie sesi disimpan di memori isolate (hilang saat isolate diganti; otomatis login ulang)
let session = { cookie: '', at: 0 };
const SESSION_MAX_MS = 6 * 3600 * 1000;

async function login(env, origin) {
  const res = await fetch(`${origin}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin, referer: `${origin}/` },
    body: JSON.stringify({ email: env.NETWATCH_EMAIL, password: env.NETWATCH_PASSWORD }),
  });
  if (!res.ok) return false;
  const cookies = res.headers.getSetCookie().map((c) => c.split(';')[0]).filter(Boolean);
  if (cookies.length === 0) return false;
  session = { cookie: cookies.join('; '), at: Date.now() };
  return true;
}

function cleanHeaders(headers, env) {
  const h = new Headers(headers);
  h.delete('x-frame-options');
  h.delete('set-cookie'); // cookie asli tidak dipakai; sesi disisipkan oleh Worker
  const csp = h.get('content-security-policy');
  if (csp) {
    const parts = csp.split(';').map((p) => p.trim()).filter((p) => p && !/^frame-ancestors\b/i.test(p));
    parts.push(`frame-ancestors ${env.FRAME_ALLOW || "'self'"}`);
    h.set('content-security-policy', parts.join('; '));
  }
  return h;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const site = SITES[url.hostname];
    if (!site) return new Response('Not found', { status: 404 });

    // proxy ini melewati login Netwatch, jadi hanya IP yang diizinkan yang boleh masuk
    // Pembatasan: bila ALLOW_IPS diisi, hanya IP itu. Bila kosong, hanya boleh dibuka sebagai iframe dari Dashboard TV
    // (Sec-Fetch-Dest: iframe dan Referer = FRAME_ALLOW); isi halaman itu sendiri meminta berkas dengan Referer dari subdomain ini.
    // Ini mencegah orang membuka alamat proxy langsung di tab browser, bukan pengaman penuh terhadap klien yang memalsukan header.
    const allow = String(env.ALLOW_IPS || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (allow.length > 0) {
      if (!allow.includes(request.headers.get('cf-connecting-ip') || '')) return new Response('Forbidden', { status: 403 });
    } else {
      const ref = request.headers.get('referer') || '';
      const dest = request.headers.get('sec-fetch-dest') || '';
      const fromTv = !!env.FRAME_ALLOW && ref.startsWith(env.FRAME_ALLOW) && dest === 'iframe';
      const fromSelf = ref.startsWith(`https://${url.hostname}/`);
      if (!fromTv && !fromSelf) return new Response('Forbidden', { status: 403 });
    }

    const target = new URL(url.pathname + url.search, site.origin);
    const build = () => {
      const h = new Headers(request.headers);
      h.set('host', new URL(site.origin).host);
      h.set('origin', site.origin);
      h.set('referer', `${site.origin}/`);
      h.delete('cf-connecting-ip');
      h.delete('cookie');
      if (site.login && session.cookie) h.set('cookie', session.cookie);
      return h;
    };
    const send = () => fetch(target, { method: request.method, headers: build(), body: ['GET', 'HEAD'].includes(request.method) ? undefined : request.body, redirect: 'manual' });

    if (site.login && (!session.cookie || Date.now() - session.at > SESSION_MAX_MS)) await login(env, site.origin);

    let res = await send();
    // sesi habis: login ulang sekali lalu ulangi (hanya untuk permintaan tanpa body)
    if (site.login && res.status === 401 && ['GET', 'HEAD'].includes(request.method)) {
      if (await login(env, site.origin)) res = await send();
    }

    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: cleanHeaders(res.headers, env) });
  },
};
