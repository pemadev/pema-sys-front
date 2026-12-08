import { LEBAR_TEKS } from './gaya';

// Gambar di isi surat: disimpan sebagai data URI di <img data-w="lebar pt" data-align="left|center|right">, jadi ikut tersimpan bersama isi surat
// (dan ikut tercakup tanda tangan elektronik), tidak bergantung berkas luar. Gambar dikecilkan dulu agar isi surat tidak membengkak.
const MAKS_SISI_PX = 1400;
const MAKS_BYTE = 12 * 1024 * 1024; // berkas asli
export const JENIS_GAMBAR = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

const bacaFile = (file) =>
  new Promise((ok, gagal) => {
    const r = new FileReader();
    r.onload = () => ok(r.result);
    r.onerror = () => gagal(new Error('Berkas gambar tidak dapat dibaca.'));
    r.readAsDataURL(file);
  });

const muatGambar = (src) =>
  new Promise((ok, gagal) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => gagal(new Error('Berkas ini bukan gambar yang dapat ditampilkan.'));
    img.src = src;
  });

/** berkas gambar -> { src, lebar (pt, maksimal lebar teks, 96 dpi) }; PNG tetap PNG (transparansi), lainnya dijadikan JPEG */
export const fileKeGambar = async (file) => {
  if (!JENIS_GAMBAR.includes(file.type)) throw new Error('Gunakan gambar PNG, JPG, WEBP, atau GIF.');
  if (file.size > MAKS_BYTE) throw new Error('Ukuran gambar maksimal 12 MB.');
  const img = await muatGambar(await bacaFile(file));
  const skala = Math.min(1, MAKS_SISI_PX / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * skala));
  const h = Math.max(1, Math.round(img.naturalHeight * skala));
  const kanvas = document.createElement('canvas');
  kanvas.width = w;
  kanvas.height = h;
  const ctx = kanvas.getContext('2d');
  const png = file.type === 'image/png';
  if (!png) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(img, 0, 0, w, h);

  return { src: kanvas.toDataURL(png ? 'image/png' : 'image/jpeg', 0.85), lebar: Math.min(LEBAR_TEKS, Math.round(((w * 72) / 96) * 10) / 10) };
};
