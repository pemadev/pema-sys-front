// Draft form realisasi di browser (IndexedDB): berkas yang sudah dipilih dan isian disimpan otomatis supaya tidak hilang bila halaman
// tertutup atau browser mati sebelum "Submit realisasi". Satu draft per SPPD dan per pengguna browser; dihapus setelah submit berhasil.
// IndexedDB dipakai (bukan localStorage) karena berkas bukti bisa puluhan MB.
const NAMA_DB = 'pema-draft';
const NAMA_STORE = 'realisasi';

const buka = () =>
  new Promise((ok, gagal) => {
    if (typeof indexedDB === 'undefined') {
      gagal(new Error('IndexedDB tidak tersedia'));
      return;
    }
    const r = indexedDB.open(NAMA_DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(NAMA_STORE);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => gagal(r.error);
  });

const jalankan = (mode, fn) =>
  buka().then(
    (db) =>
      new Promise((ok, gagal) => {
        const tx = db.transaction(NAMA_STORE, mode);
        const req = fn(tx.objectStore(NAMA_STORE));
        tx.oncomplete = () => {
          db.close();
          ok(req ? req.result : undefined);
        };
        tx.onerror = () => {
          db.close();
          gagal(tx.error);
        };
        tx.onabort = () => {
          db.close();
          gagal(tx.error);
        };
      }),
  );

const kunci = (userId, idSppd) => `${userId || 'u'}:${idSppd}`;

export const bacaDraft = (userId, idSppd) => jalankan('readonly', (s) => s.get(kunci(userId, idSppd))).catch(() => null);
export const simpanDraft = (userId, idSppd, isi) => jalankan('readwrite', (s) => s.put({ ...isi, waktu: new Date().toISOString() }, kunci(userId, idSppd)));
export const hapusDraft = (userId, idSppd) => jalankan('readwrite', (s) => s.delete(kunci(userId, idSppd))).catch(() => null);
