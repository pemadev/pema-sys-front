import { PX_PER_PT } from './gaya';

// Font Archivo untuk editor surat dan pengukur lebar teks.
// Font TIDAK dimuat oleh halaman aplikasi, padahal PDF memakai Archivo dari vfs_fonts. Di sini font itu didaftarkan ke browser dari berkas yang SAMA
// dengan yang dipakai PDF, sehingga pindah baris di editor sama dengan PDF (tanpa ini editor jatuh ke Arial). Lebar teks yang diukur dari font ini
// dipakai pembuat PDF untuk menghitung titik tab.
const FAMILI = 'Archivo';
const BERKAS = [
  ['Archivo-Regular.ttf', '400', 'normal'],
  ['Archivo-SemiBold.ttf', '600', 'normal'],
  ['Archivo-Italic.ttf', '400', 'italic'],
  ['Archivo-SemiBoldItalic.ttf', '600', 'italic'],
];

let janji = null;

/** daftarkan font Archivo ke browser (sekali). Resolve true bila siap, false bila gagal (pengukuran jatuh ke perkiraan). */
export const siapkanFontSurat = () => {
  if (janji) return janji;
  janji = (async () => {
    try {
      if (typeof FontFace === 'undefined' || typeof document === 'undefined') return false;
      // eslint-disable-next-line global-require
      const { vfs } = require('../../../../assets/vfs_fonts').pdfMake;
      await Promise.all(
        BERKAS.map(async ([nama, berat, gaya]) => {
          const bytes = Uint8Array.from(atob(vfs[nama]), (c) => c.charCodeAt(0));
          const ff = new FontFace(FAMILI, bytes, { weight: berat, style: gaya });
          await ff.load();
          document.fonts.add(ff);
        }),
      );

      return true;
    } catch (e) {
      janji = null;

      return false;
    }
  })();

  return janji;
};

let kanvas = null;

/** lebar teks dalam pt untuk gaya g ({ bold, italics, fontSize }); memakai font Archivo yang sudah didaftarkan */
export const ukurTeksPt = (teks, g = {}) => {
  const ukuran = g.fontSize || 10;
  try {
    if (!kanvas) kanvas = document.createElement('canvas').getContext('2d');
    kanvas.font = `${g.italics ? 'italic ' : ''}${g.bold ? '600' : '400'} ${ukuran}pt ${FAMILI}, Arial`;

    return kanvas.measureText(teks).width / PX_PER_PT;
  } catch (e) {
    return String(teks).length * ukuran * 0.5; // perkiraan kasar bila kanvas tidak tersedia
  }
};
