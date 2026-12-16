# Proxy Cloudflare untuk Dashboard TV (Netwatch dan Komoditas)

Memasang `worker.js` agar `tv-netwatch.pema.co.id` dan `tv-komoditas.pema.co.id` bisa di-embed di Dashboard TV.
Netwatch login otomatis; TV tidak perlu login.

## Langkah di Cloudflare (akun yang mengelola pema.co.id)

1. **Workers & Pages > Create > Worker**, nama `tv-proxy`, tempel isi `worker.js`, Deploy.
2. **Settings > Variables and Secrets** pada Worker:
   - `FRAME_ALLOW` (teks): alamat Dashboard TV, `https://sys.pema.co.id` (halaman `/dashboard-tv`; isi domainnya saja, tanpa path)
   - `ALLOW_IPS` (teks, boleh dikosongkan): bila kosong, proxy hanya bisa dibuka di dalam Dashboard TV (tidak bisa langsung di tab browser).
   - `NETWATCH_EMAIL` (secret) dan `NETWATCH_PASSWORD` (secret): akun Netwatch khusus TV.
3. **Settings > Domains & Routes**: tambahkan Custom Domain `tv-netwatch.pema.co.id` dan `tv-komoditas.pema.co.id`
   (DNS dibuat otomatis oleh Cloudflare).
4. Buka `https://tv-netwatch.pema.co.id/` dari jaringan kantor: harus langsung masuk dashboard tanpa login.

## Catatan

- Gunakan akun Netwatch khusus TV (hak baca saja), bukan akun pribadi. Ganti kata sandi akun yang pernah ditulis di chat.
- Kata sandi hanya ada di secret Cloudflare, tidak di kode maupun browser.
- Dashboard TV menunjuk ke dua alamat ini lewat `EMBED_URL` di `src/pages/absen/DashboardTv.js`.
- Bila Netwatch mengubah cara login (bukan `POST /api/v1/auth/login` dengan email dan password), fungsi `login()` perlu disesuaikan.
- Belum diuji langsung terhadap login Netwatch (kata sandi tidak dipakai dari sini); uji di langkah 4.
