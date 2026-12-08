import axios from 'axios';

// Pencatat aktivitas pengguna untuk Setting > Log Aktivitas (SuperAdmin).
//  - ID perangkat: ID acak yang disimpan di browser dan dikirim di header X-Device-Id pada setiap permintaan. Web tidak bisa membaca alamat MAC
//    (browser tidak pernah memberikannya), jadi ID ini yang dipakai server untuk mengenali perangkat/browser yang sama.
//  - Buka menu dan unduhan dikumpulkan di antrean lalu dikirim berkelompok (bukan satu per satu) agar tidak membebani server.
//  - Unduhan/pembukaan berkas yang dibuat di browser (PDF, Excel, Word) tidak melewati server, jadi ditangkap dari klik tautan unduhan
//    dan dari pembuatan tautan unduhan oleh pustaka (pdfMake, ExcelJS, file-saver).
const KUNCI_ID = 'perangkatId';
const JEDA_KIRIM_MS = 5000;
const MAKS_ANTREAN = 100;
const PAKET = 30;
const NAMA_BERKAS = /\.(pdf|xlsx?|docx?|pptx?|csv|zip|rar|png|jpe?g|heic|txt)(\?|#|$)/i;

let idMemori = null;
const antrean = [];
let timer = null;
let pengirim = null;
let terpasang = false;
const terakhir = {};

const bangkitkanId = () => {
  try {
    if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  } catch (e) {
    // lanjut ke cadangan
  }

  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);

    return (c === 'x' ? r : (r % 4) + 8).toString(16);
  });
};

/** ID perangkat ini (dibuat sekali, disimpan di browser) */
export const idPerangkat = () => {
  if (idMemori) return idMemori;
  try {
    let id = localStorage.getItem(KUNCI_ID);
    if (!id) {
      id = bangkitkanId();
      localStorage.setItem(KUNCI_ID, id);
    }
    idMemori = id;
  } catch (e) {
    // penyimpanan diblokir: ID berlaku selama tab terbuka
    idMemori = bangkitkanId();
  }

  return idMemori;
};

/** header X-Device-Id untuk semua permintaan axios yang dibuat sesudah ini */
export const pasangIdPerangkat = () => {
  axios.defaults.headers.common['X-Device-Id'] = idPerangkat();
};

/** fungsi pengirim paket aktivitas ke server (disediakan hook yang punya axios dengan token dan perpanjangan sesi) */
export const aturPengirim = (fn) => {
  pengirim = fn;
};

const kirimSekarang = async () => {
  timer = null;
  if (!pengirim || antrean.length === 0) return;
  const paket = antrean.splice(0, PAKET);
  try {
    await pengirim(paket);
  } catch (e) {
    // gagal (offline/sesi berakhir): paket dibuang agar antrean tidak menumpuk
  }
  if (antrean.length > 0) timer = setTimeout(kirimSekarang, JEDA_KIRIM_MS);
};

/** catat satu aktivitas dari browser: jenis 'menu' atau 'unduh' */
export const catatAktivitas = (jenis, judul, path) => {
  const bersih = String(path || '').split(/[?#]/)[0].slice(0, 255);
  const kunci = `${jenis}|${bersih}|${judul}`;
  const kini = Date.now();
  // satu unduhan bisa melewati beberapa jalur penangkap: abaikan yang sama dalam 1,5 detik
  if (terakhir[kunci] && kini - terakhir[kunci] < 1500) return;
  terakhir[kunci] = kini;
  antrean.push({ jenis, judul: String(judul || '').slice(0, 200), path: bersih, waktu: new Date().toISOString() });
  if (antrean.length > MAKS_ANTREAN) antrean.shift();
  if (!timer) timer = setTimeout(kirimSekarang, JEDA_KIRIM_MS);
};

/** kirim sisa antrean saat tab ditutup/disembunyikan (fetch keepalive tetap berjalan walau halaman ditinggalkan) */
export const kirimSebelumTutup = (token) => {
  if (!token || antrean.length === 0) return;
  const paket = antrean.splice(0, PAKET);
  const base = String(process.env.REACT_APP_BASEURL || '').replace(/\/+$/, '');
  try {
    fetch(`${base}/dapi/aktivitas/catat`, {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'X-Device-Id': idPerangkat() },
      body: JSON.stringify({ events: paket }),
    }).catch(() => {});
  } catch (e) {
    // diabaikan
  }
};

const namaDariUrl = (href) => {
  try {
    return decodeURIComponent(String(href).split(/[?#]/)[0].split('/').pop() || '');
  } catch (e) {
    return '';
  }
};

/** catat unduhan/pembukaan berkas; jalur dan judul sama di semua penangkap agar tidak tercatat ganda */
export const catatUnduh = (namaFile) => {
  const nama = String(namaFile || '').trim() || 'berkas';
  catatAktivitas('unduh', `Unduh/buka dokumen: ${nama}`, `/berkas/${nama}`);
};

/** pasang penangkap unduhan sekali untuk seluruh aplikasi */
export const pasangPelacakUnduh = () => {
  if (terpasang || typeof document === 'undefined') return;
  terpasang = true;

  // klik pada tautan yang mengunduh atau membuka berkas
  document.addEventListener(
    'click',
    (e) => {
      const a = e.target?.closest ? e.target.closest('a[href]') : null;
      if (!a) return;
      if (a.hasAttribute('download')) {
        catatUnduh(a.getAttribute('download') || namaDariUrl(a.href));
      } else if (NAMA_BERKAS.test(a.href)) {
        catatUnduh(namaDariUrl(a.href));
      }
    },
    true,
  );

  // tautan unduhan yang dibuat dan diklik oleh kode tanpa dipasang di halaman (pdfMake, ExcelJS, file-saver)
  const asliClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function klikTautan(...args) {
    if (!this.isConnected && this.hasAttribute('download')) catatUnduh(this.getAttribute('download'));

    return asliClick.apply(this, args);
  };
  const asliDispatch = EventTarget.prototype.dispatchEvent;
  HTMLAnchorElement.prototype.dispatchEvent = function kirimEvent(ev) {
    if (ev && ev.type === 'click' && !this.isConnected && this.hasAttribute('download')) catatUnduh(this.getAttribute('download'));

    return asliDispatch.call(this, ev);
  };

  // window.open langsung ke berkas
  const asliOpen = window.open;
  window.open = function bukaJendela(url, ...args) {
    try {
      const u = String(url || '');
      if (u && (u.startsWith('blob:') || NAMA_BERKAS.test(u))) catatUnduh(namaDariUrl(u) || 'dokumen');
    } catch (e) {
      // diabaikan
    }

    return asliOpen.call(window, url, ...args);
  };
};
