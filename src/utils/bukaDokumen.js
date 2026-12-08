// Membuka dokumen (PDF / gambar) dengan aman di semua perangkat.
//  - Android (Chrome) tidak punya pembaca PDF bawaan, dan Safari/iOS memblokir tab yang dibuka setelah proses asinkron. Karena itu:
//    1. tab dibuka SEKARANG, saat tombol ditekan (siapkanTab), lalu diarahkan ke dokumen setelah siap (tampilkanBerkas);
//    2. bila tab tidak tersedia (Android, diblokir, atau aplikasi terpasang/PWA), dokumen diunduh dengan nama berkas yang jelas.
import { catatUnduh } from './aktivitas';

const agen = () => (typeof navigator !== 'undefined' ? navigator.userAgent || '' : '');

export const adalahAndroid = () => /Android/i.test(agen());

export const adalahIos = () =>
  /iPad|iPhone|iPod/.test(agen()) || (typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** perangkat yang tidak menampilkan PDF di dalam halaman (iframe/object): Android dan iOS, atau peramban tanpa pembaca PDF */
export const tanpaPratinjauPdf = () => adalahAndroid() || adalahIos() || (typeof navigator !== 'undefined' && navigator.pdfViewerEnabled === false);

/** buka tab kosong sekarang (panggil langsung dari klik tombol); null di Android karena dokumennya akan diunduh */
export const siapkanTab = (pesan = 'Menyiapkan dokumen...') => {
  if (adalahAndroid()) return null;
  try {
    const w = window.open('', '_blank');
    if (!w) return null;
    try {
      w.document.title = 'Dokumen';
      w.document.body.style.cssText = 'font-family:system-ui,Arial,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;color:#555;background:#fafafa';
      w.document.body.textContent = pesan;
    } catch (e) {
      // tab lintas-origin: biarkan kosong
    }

    return w;
  } catch (e) {
    return null;
  }
};

export const tutupTab = (tab) => {
  try {
    if (tab && !tab.closed) tab.close();
  } catch (e) {
    // diabaikan
  }
};

const unduhBlob = (url, namaFile) => {
  const a = document.createElement('a');
  a.href = url;
  a.download = namaFile;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
};

/**
 * Tampilkan dokumen: ke tab yang disiapkan bila masih terbuka, selain itu diunduh.
 * @param tab hasil siapkanTab (boleh null)
 * @param blobUrl URL blob dokumen
 * @returns 'tab' | 'unduh'
 */
export const tampilkanBerkas = (tab, blobUrl, namaFile = 'dokumen.pdf') => {
  // dokumen dibuka atau diunduh: dicatat untuk Setting > Log Aktivitas
  catatUnduh(namaFile);
  let hasil = 'unduh';
  try {
    if (tab && !tab.closed) {
      tab.location.href = blobUrl;
      hasil = 'tab';
    } else {
      unduhBlob(blobUrl, namaFile);
    }
  } catch (e) {
    unduhBlob(blobUrl, namaFile);
  }
  // blob jangan dicabut terlalu cepat: Safari memuatnya belakangan
  setTimeout(() => URL.revokeObjectURL(blobUrl), 5 * 60 * 1000);

  return hasil;
};

/** dari byte / Blob / base64 menjadi URL blob */
export const urlBlob = (isi, jenis = 'application/pdf') => {
  if (isi instanceof Blob) return URL.createObjectURL(isi);
  const bytes = typeof isi === 'string' ? Uint8Array.from(atob(isi.replace(/^data:[^,]*,/, '')), (c) => c.charCodeAt(0)) : isi;

  return URL.createObjectURL(new Blob([bytes], { type: jenis }));
};
