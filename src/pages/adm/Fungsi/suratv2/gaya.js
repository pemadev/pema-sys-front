// Gaya bersama editor surat baru (v2) dan pembuat PDF-nya.
// Semua ukuran editor (CSS) dan PDF (pdfmake) diturunkan dari angka di sini, supaya pindah baris, jarak, daftar, dan tabel di editor
// sama dengan PDF yang dihasilkan. Surat lama (tanpa penanda v2) tidak memakai berkas ini: ia tetap dibuat oleh jalur lama di Generate.js.

/** penanda isi surat yang dibuat editor baru: pembungkus <div data-surat-v="2">…</div> pada HTML yang disimpan */
export const ATRIBUT_VERSI = 'data-surat-v';
export const VERSI = '2';

// Halaman A4 (satuan pt) sama dengan docDefinition di Generate.js: pageSize A4, pageMargins [50, 70, 50, 70]
export const HALAMAN = { lebar: 595.28, tinggi: 841.89, kiri: 50, kanan: 50, atas: 70, bawah: 70 };
export const LEBAR_TEKS = HALAMAN.lebar - HALAMAN.kiri - HALAMAN.kanan; // 495.28 pt
export const TINGGI_TEKS = HALAMAN.tinggi - HALAMAN.atas - HALAMAN.bawah; // 701.89 pt
export const PX_PER_PT = 96 / 72;

export const FONT_DASAR = 10; // pt, Archivo
// ascent + descent Archivo dalam em (diukur dari berkas font: 878 + 210 per 1000). pdfmake mengukur lineHeight sebagai kelipatan ini,
// browser sebagai kelipatan ukuran font, jadi CSS = lineHeight pdfmake x RASIO_BARIS
export const RASIO_BARIS = 1.088;
export const BARIS_DASAR = 1.3; // kelipatan jarak baris isi surat (sama dengan surat lama)
export const PILIHAN_BARIS = [1, 1.15, 1.3, 1.5, 2];
export const SPASI_SESUDAH = 6; // pt di bawah paragraf
export const PILIHAN_SPASI = [0, 6, 12];
export const INDENT_PT = 36; // pt per tingkat indentasi (seperti Google Docs: 0,5 inci)
export const MAKS_INDENT = 8;
export const MENJOROK_BARIS_PERTAMA = 36; // pt, indentasi baris pertama
export const TAB_PT = 36; // pt (1,27 cm = 0,5 inci, titik tab bawaan Word): karakter tab berhenti di kelipatan ini dari tepi kiri isi paragraf
export const PENJOROK_DAFTAR = 22; // pt: lebar kolom penanda (angka/butir) per tingkat daftar
export const TABEL = { garis: 0.75, padX: 3, padY: 1.5 }; // pt, sama dengan 1px garis dan padding 2px 4px
export const UKURAN_FONT = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24];

export const TIPE_ANGKA = {
  decimal: '1. 2. 3.',
  'lower-alpha': 'a. b. c.',
  'upper-alpha': 'A. B. C.',
  'lower-roman': 'i. ii. iii.',
  'upper-roman': 'I. II. III.',
};
export const TIPE_BUTIR = { disc: 'Bulat ●', circle: 'Lingkaran ○', square: 'Kotak ■' };

// Format paragraf/daftar disimpan sebagai atribut (data-lh, data-indent, data-first, data-sa, data-list-type) dan ditampilkan oleh aturan CSS ini,
// bukan oleh style inline, jadi HTML yang tersimpan tampil sama di editor dan di mana pun CSS ini dimuat; pembuat PDF membaca atribut yang sama.
const atributParagraf = (s) => {
  const aturan = [];
  PILIHAN_BARIS.forEach((lh) => aturan.push(`${s} p[data-lh="${lh}"] { line-height: ${+(lh * RASIO_BARIS).toFixed(4)}; }`));
  for (let i = 1; i <= MAKS_INDENT; i += 1) aturan.push(`${s} p[data-indent="${i}"] { margin-left: ${i * INDENT_PT}pt; }`);
  PILIHAN_SPASI.forEach((sa) => aturan.push(`${s} p[data-sa="${sa}"] { margin-bottom: ${sa}pt; }`));
  aturan.push(`${s} p[data-first="1"] { text-indent: ${MENJOROK_BARIS_PERTAMA}pt; }`);
  Object.keys(TIPE_ANGKA).forEach((t) => aturan.push(`${s} ol[data-list-type="${t}"] { list-style-type: ${t}; }`));
  Object.keys(TIPE_BUTIR).forEach((t) => aturan.push(`${s} ul[data-list-type="${t}"] { list-style-type: ${t}; }`));

  return aturan.join('\n');
};

/** CSS untuk isi surat v2, dipakai editor (dan halaman uji). `s` = selektor akar, mis. '.sv2' */
export const cssIsiSurat = (s = '.sv2') => {
  const cssBaris = +(BARIS_DASAR * RASIO_BARIS).toFixed(4);

  return `
${s} { font-family: Archivo, Arial, sans-serif; font-size: ${FONT_DASAR}pt; line-height: ${cssBaris}; color: #000; word-break: normal; overflow-wrap: break-word; }
${s} p { margin: 0 0 ${SPASI_SESUDAH}pt; text-align: justify; white-space: pre-wrap; tab-size: ${TAB_PT}pt; -moz-tab-size: ${TAB_PT}pt; }
${s} .sv2-tab, ${s} [data-tab] { white-space: pre; }
${s} img[data-w] { display: block; max-width: 100%; height: auto; margin: 0 0 ${SPASI_SESUDAH}pt; }
${s} img[data-align='center'] { margin-left: auto; margin-right: auto; }
${s} img[data-align='right'] { margin-left: auto; }
${s} strong, ${s} b { font-weight: 600; }
${s} ul, ${s} ol { margin: 0 0 ${SPASI_SESUDAH}pt; padding: 0 0 0 ${PENJOROK_DAFTAR}pt; }
${s} li ul, ${s} li ol { margin: 0; }
${s} li > p { margin: 0 !important; }
/* lebar tabel selalu selebar teks (lebar kolom hanya perbandingan), sama dengan PDF; TipTap memasang lebar piksel inline sehingga perlu !important */
${s} table { border-collapse: collapse; table-layout: fixed; width: 100% !important; min-width: 0 !important; margin: 0 0 ${SPASI_SESUDAH}pt; }
${s} td, ${s} th { border: ${TABEL.garis}pt solid #000; padding: ${TABEL.padY}pt ${TABEL.padX}pt; vertical-align: top; text-align: left; font-weight: normal; position: relative; }
${s} table[data-border="0"] td, ${s} table[data-border="0"] th { border: 0; }
${s} td p, ${s} th p { margin: 0 !important; text-align: left; }
${atributParagraf(s)}
${s} .sv2-halaman { display: block; margin: 0; padding: 0; border: 0; border-top: 1px dashed #8a93a0; height: 0; position: relative; }
`;
};

/** bungkus HTML dari editor dengan penanda versi (disimpan ke database) */
export const bungkusSurat = (html) => `<div ${ATRIBUT_VERSI}="${VERSI}">${html || ''}</div>`;

/** apakah isi surat dibuat oleh editor baru (v2)? Surat lama (TinyMCE) tidak punya penanda ini. */
export const adalahSuratV2 = (isi) => typeof isi === 'string' && new RegExp(`^\\s*<div\\s+${ATRIBUT_VERSI}="${VERSI}"`, 'i').test(isi);

/** buka pembungkus: HTML bagian dalam untuk dimuat ke editor */
export const bukaBungkusSurat = (isi) => {
  if (!adalahSuratV2(isi)) return isi;
  const mulai = isi.indexOf('>') + 1;
  const akhir = isi.lastIndexOf('</div>');

  return akhir > mulai ? isi.slice(mulai, akhir) : '';
};
