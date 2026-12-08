import { ukurTeksPt } from './ukurTeks';
import { TAB_PT, ATRIBUT_VERSI, BARIS_DASAR, FONT_DASAR, INDENT_PT, LEBAR_TEKS, MAKS_INDENT, MENJOROK_BARIS_PERTAMA, PENJOROK_DAFTAR, PX_PER_PT, RASIO_BARIS, SPASI_SESUDAH, TABEL } from './gaya';

// Mengubah isi surat v2 (HTML terbatas dari editor) menjadi konten pdfmake.
// Bukan html-to-pdfmake: setiap elemen dipetakan secara tertutup dengan angka dari gaya.js (yang juga dipakai CSS editor), sehingga hasil PDF
// sama dengan tampilan editor. Elemen di luar daftar di bawah diabaikan, bukan ditebak:
//   blok   : p (rata, jarak baris, indentasi, baris pertama, jarak bawah), ul/ol/li (tipe angka/butir, bersarang), table/tr/td/th (colspan, rowspan, lebar kolom,
//            warna sel, tanpa garis), div[data-page-break]
//   inline : strong/b, em/i, u, s, mark, span (font-size, color, background-color), br

// ukuran dan jarak baris baris pertama tiap paragraf, dipakai penanda daftar agar sejajar dengan teks (tidak ikut masuk ke node pdfmake)
const INFO_PARAGRAF = new WeakMap();

const PERLU_DIABAIKAN = new Set(['script', 'style', 'img', 'svg', 'iframe', 'object']);
const RATA = { left: 'left', right: 'right', center: 'center', justify: 'justify', start: 'left', end: 'right' };

const gayaDari = (el) => {
  const hasil = {};
  String(el.getAttribute('style') || '')
    .split(';')
    .forEach((bagian) => {
      const i = bagian.indexOf(':');
      if (i > 0) hasil[bagian.slice(0, i).trim().toLowerCase()] = bagian.slice(i + 1).trim();
    });

  return hasil;
};

/** '12pt' -> 12, '16px' -> 12, '12' -> 12; null bila tidak terbaca */
export const keUkuranPt = (nilai) => {
  const m = /^\s*(-?[\d.]+)\s*(pt|px)?\s*$/i.exec(String(nilai || ''));
  if (!m) return null;
  const n = parseFloat(m[1]);

  return m[2] && m[2].toLowerCase() === 'px' ? n / PX_PER_PT : n;
};

/** warna CSS (#abc, #aabbcc, rgb()) -> '#rrggbb'; null bila tidak dikenal */
export const keWarna = (nilai) => {
  const v = String(nilai || '').trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(v)) return v;
  if (/^#[0-9a-f]{3}$/.test(v)) return `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`;
  const m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(v);
  if (m) return `#${[m[1], m[2], m[3]].map((x) => Math.min(255, +x).toString(16).padStart(2, '0')).join('')}`;

  return null;
};

const ROMAWI = [['m', 1000], ['cm', 900], ['d', 500], ['cd', 400], ['c', 100], ['xc', 90], ['l', 50], ['xl', 40], ['x', 10], ['ix', 9], ['v', 5], ['iv', 4], ['i', 1]];

/** nomor urut -> teks penanda daftar menurut tipe (decimal, lower-alpha, upper-alpha, lower-roman, upper-roman) */
export const formatNomor = (n, tipe) => {
  if (tipe === 'lower-alpha' || tipe === 'upper-alpha') {
    let s = '';
    let x = n;
    while (x > 0) {
      x -= 1;
      s = String.fromCharCode(97 + (x % 26)) + s;
      x = Math.floor(x / 26);
    }

    return tipe === 'upper-alpha' ? s.toUpperCase() : s;
  }
  if (tipe === 'lower-roman' || tipe === 'upper-roman') {
    let s = '';
    let x = n;
    ROMAWI.forEach(([r, v]) => {
      while (x >= v) {
        s += r;
        x -= v;
      }
    });

    return tipe === 'upper-roman' ? s.toUpperCase() : s;
  }

  return String(n);
};

// ---- inline: kumpulkan potongan teks beserta gayanya
const kumpulkanRun = (simpul, warisan, hasil) => {
  simpul.childNodes.forEach((c) => {
    if (c.nodeType === 3) {
      if (c.nodeValue) hasil.push({ ...warisan, text: c.nodeValue });

      return;
    }
    if (c.nodeType !== 1) return;
    const tag = c.tagName.toLowerCase();
    if (PERLU_DIABAIKAN.has(tag)) return;
    if (tag === 'span' && c.hasAttribute('data-tab')) {
      hasil.push({ ...warisan, text: '	' });

      return;
    }
    if (tag === 'br') {
      hasil.push({ ...warisan, text: '\n' });

      return;
    }
    const g = { ...warisan };
    if (tag === 'strong' || tag === 'b') g.bold = true;
    if (tag === 'em' || tag === 'i') g.italics = true;
    if (tag === 'u') g.garisBawah = true;
    if (tag === 's' || tag === 'strike' || tag === 'del') g.coret = true;
    const st = gayaDari(c);
    if (tag === 'mark') g.background = keWarna(st['background-color']) || '#ffff00';
    else if (st['background-color'] && keWarna(st['background-color'])) g.background = keWarna(st['background-color']);
    if (st['font-size'] && keUkuranPt(st['font-size'])) g.fontSize = keUkuranPt(st['font-size']);
    if (st.color && keWarna(st.color)) g.color = keWarna(st.color);
    if (st['font-weight'] && (st['font-weight'] === 'bold' || parseInt(st['font-weight'], 10) >= 600)) g.bold = true;
    if (st['font-style'] === 'italic') g.italics = true;
    if (/underline/.test(st['text-decoration'] || '')) g.garisBawah = true;
    if (/line-through/.test(st['text-decoration'] || '')) g.coret = true;
    kumpulkanRun(c, g, hasil);
  });
};

// pdfMake tidak mengenal karakter tab: tiap tab diganti spasi tak terputus sebanyak yang dibutuhkan agar teks berikutnya berhenti di titik tab
// berikutnya (kelipatan TAB_PT dari tepi kiri paragraf), dihitung dari lebar teks terukur dengan font Archivo.
const SPASI_KERAS = ' ';
const luruskanTab = (runs) => {
  if (!runs.some((r) => r.text === '\t')) return runs;
  const hasil = [];
  let x = 0;
  runs.forEach((r) => {
    if (r.text === '\t') {
      const stop = (Math.floor((x + 0.01) / TAB_PT) + 1) * TAB_PT;
      const lebarSpasi = ukurTeksPt(SPASI_KERAS, { bold: r.bold, italics: r.italics, fontSize: r.fontSize || FONT_DASAR }) || 2.5;
      const jumlah = Math.max(1, Math.round((stop - x) / lebarSpasi));
      hasil.push({ ...r, text: SPASI_KERAS.repeat(jumlah) });
      x = stop;
    } else if (r.text === '\n') {
      hasil.push(r);
      x = 0;
    } else {
      hasil.push(r);
      x += ukurTeksPt(r.text, { bold: r.bold, italics: r.italics, fontSize: r.fontSize || FONT_DASAR });
    }
  });

  return hasil;
};

const keNodePdf = (run) => {
  const n = { text: run.text };
  if (run.bold) n.bold = true;
  if (run.italics) n.italics = true;
  if (run.fontSize && run.fontSize !== FONT_DASAR) n.fontSize = +run.fontSize.toFixed(2);
  if (run.color && run.color !== '#000000') n.color = run.color;
  if (run.background) n.background = run.background;
  if (run.garisBawah && run.coret) n.decoration = ['underline', 'lineThrough'];
  else if (run.garisBawah) n.decoration = 'underline';
  else if (run.coret) n.decoration = 'lineThrough';

  return n;
};

// ---- blok
const paragraf = (p, ctx) => {
  const st = gayaDari(p);
  const runs = [];
  kumpulkanRun(p, {}, runs);
  const runsAkhir = luruskanTab(runs);
  const lh = parseFloat(p.getAttribute('data-lh')) || BARIS_DASAR;
  const indent = Math.min(MAKS_INDENT, Math.max(0, parseInt(p.getAttribute('data-indent') || '0', 10) || 0)) * INDENT_PT;
  const sa = p.hasAttribute('data-sa') ? parseFloat(p.getAttribute('data-sa')) || 0 : ctx.dalamDaftar || ctx.dalamSel ? 0 : SPASI_SESUDAH;
  const rata = RATA[(st['text-align'] || '').toLowerCase()] || (ctx.dalamSel ? 'left' : 'justify');
  const node = {
    text: runsAkhir.length ? runsAkhir.map(keNodePdf) : [{ text: ' ' }],
    alignment: rata,
    lineHeight: lh,
    margin: [indent, 0, 0, sa],
    preserveLeadingSpaces: true,
  };
  if (p.getAttribute('data-first') === '1') node.leadingIndent = MENJOROK_BARIS_PERTAMA;
  INFO_PARAGRAF.set(node, { ukuran: (runs[0] && runs[0].fontSize) || FONT_DASAR, lh });

  return node;
};

const penandaDaftar = (label, bentuk, info) => {
  const tinggiBaris = info.ukuran * info.lh * RASIO_BARIS;
  if (!bentuk) {
    return { width: PENJOROK_DAFTAR, text: label, alignment: 'right', margin: [0, 0, 4, 0], lineHeight: info.lh, fontSize: info.ukuran, noWrap: true };
  }
  // butir digambar (font tidak punya glif ○ dan ■); pusatnya di tengah ketinggian huruf kecil baris pertama
  const r = Math.max(1.6, info.ukuran * 0.2);
  const cx = PENJOROK_DAFTAR - 4 - r - 1;
  const cy = tinggiBaris * 0.5 + info.ukuran * 0.05;
  const bentukCanvas =
    bentuk === 'square'
      ? { type: 'rect', x: cx - r, y: cy - r, w: 2 * r, h: 2 * r, color: '#000000' }
      : bentuk === 'circle'
      ? { type: 'ellipse', x: cx, y: cy, r1: r, r2: r, lineWidth: 0.8, lineColor: '#000000' }
      : { type: 'ellipse', x: cx, y: cy, r1: r, r2: r, color: '#000000' };

  return { width: PENJOROK_DAFTAR, canvas: [bentukCanvas] };
};

const daftar = (el, tingkat, ctx) => {
  const urut = el.tagName.toLowerCase() === 'ol';
  const tipe = el.getAttribute('data-list-type') || (urut ? 'decimal' : 'disc');
  let n = (parseInt(el.getAttribute('start') || '1', 10) || 1) - 1;
  const items = [];
  Array.from(el.children).forEach((li) => {
    if (li.tagName.toLowerCase() !== 'li') return;
    n += 1;
    const isi = [];
    let info = { ukuran: FONT_DASAR, lh: BARIS_DASAR };
    Array.from(li.children).forEach((c) => {
      const tag = c.tagName.toLowerCase();
      if (tag === 'p') {
        const node = paragraf(c, { ...ctx, dalamDaftar: true });
        if (isi.length === 0) info = INFO_PARAGRAF.get(node) || info;
        isi.push(node);
      } else if (tag === 'ul' || tag === 'ol') {
        isi.push(daftar(c, tingkat + 1, ctx));
      } else {
      // eslint-disable-next-line no-use-before-define
        blok(c, { ...ctx, dalamDaftar: true }, isi);
      }
    });
    if (isi.length === 0) {
      const node = paragraf(li, { ...ctx, dalamDaftar: true });
      info = INFO_PARAGRAF.get(node) || info;
      isi.push(node);
    }
    items.push({ columns: [penandaDaftar(urut ? `${formatNomor(n, tipe)}.` : '', urut ? null : tipe, info), { width: '*', stack: isi }], columnGap: 0 });
  });

  return { stack: items, margin: [0, 0, 0, tingkat === 0 && !ctx.dalamSel ? SPASI_SESUDAH : 0] };
};

const tabel = (tbl, ctx) => {
  const baris = [];
  tbl.querySelectorAll('tr').forEach((tr) => {
    if (tr.closest('table') === tbl) baris.push(tr);
  });
  const grid = [];
  const terisi = [];
  const lebarKolom = [];
  baris.forEach((tr, r) => {
    grid[r] = grid[r] || [];
    terisi[r] = terisi[r] || [];
    let c = 0;
    Array.from(tr.children).forEach((sel) => {
      const tag = sel.tagName.toLowerCase();
      if (tag !== 'td' && tag !== 'th') return;
      while (terisi[r][c]) c += 1;
      const cs = Math.max(1, parseInt(sel.getAttribute('colspan') || '1', 10) || 1);
      const rs = Math.max(1, parseInt(sel.getAttribute('rowspan') || '1', 10) || 1);
      const isi = [];
      // eslint-disable-next-line no-use-before-define
      Array.from(sel.children).forEach((a) => blok(a, { ...ctx, dalamSel: true }, isi));
      if (isi.length === 0) isi.push(paragraf(sel, { ...ctx, dalamSel: true }));
      const node = { stack: isi };
      if (cs > 1) node.colSpan = cs;
      if (rs > 1) node.rowSpan = rs;
      const warna = keWarna(gayaDari(sel)['background-color']);
      if (warna) node.fillColor = warna;
      grid[r][c] = node;
      // lebar kolom dari atribut colwidth (px, dipisah koma untuk sel yang menggabung kolom)
      const cw = String(sel.getAttribute('colwidth') || sel.getAttribute('data-colwidth') || '')
        .split(',')
        .map((x) => parseFloat(x))
        .filter((x) => x > 0);
      for (let k = 0; k < cs; k += 1) {
        if (cw[k] && lebarKolom[c + k] === undefined) lebarKolom[c + k] = cw[k];
      }
      for (let i = 0; i < rs; i += 1) {
        for (let j = 0; j < cs; j += 1) {
          terisi[r + i] = terisi[r + i] || [];
          terisi[r + i][c + j] = true;
          if (i || j) {
            grid[r + i] = grid[r + i] || [];
            grid[r + i][c + j] = {};
          }
        }
      }
      c += cs;
    });
  });
  const nKolom = Math.max(1, ...grid.map((b) => b.length));
  const body = grid.map((b) => Array.from({ length: nKolom }, (_, i) => b[i] || { text: ' ' }));
  // lebar: yang diketahui dipakai sebagai perbandingan; yang tidak diketahui memakai rata-rata. Total selalu = lebar teks (tabel width 100%, kolom tetap)
  const diketahui = lebarKolom.filter((x) => x > 0);
  const rata = diketahui.length ? diketahui.reduce((a, b) => a + b, 0) / diketahui.length : 1;
  const bobot = Array.from({ length: nKolom }, (_, i) => (lebarKolom[i] > 0 ? lebarKolom[i] : rata));
  const total = bobot.reduce((a, b) => a + b, 0);
  const tanpaGaris = tbl.getAttribute('data-border') === '0';
  // pdfmake menambahkan padding kiri-kanan dan garis tegak DI LUAR lebar kolom (lebar total = jumlah lebar + n x 2 x padding + (n+1) x garis),
  // sedangkan tabel di editor lebarnya 100% dari lebar teks. Lebar kolom dikurangi supaya total sama persis dengan lebar teks.
  const garis = tanpaGaris ? 0 : TABEL.garis;
  const widths = bobot.map((b) => +Math.max(1, (b / total) * (LEBAR_TEKS - garis) - 2 * TABEL.padX - garis).toFixed(3));

  return {
    table: { widths, body },
    layout: {
      hLineWidth: () => (tanpaGaris ? 0 : TABEL.garis),
      vLineWidth: () => (tanpaGaris ? 0 : TABEL.garis),
      hLineColor: () => '#000000',
      vLineColor: () => '#000000',
      paddingLeft: () => TABEL.padX,
      paddingRight: () => TABEL.padX,
      paddingTop: () => TABEL.padY,
      paddingBottom: () => TABEL.padY,
    },
    margin: [0, 0, 0, ctx.dalamSel ? 0 : SPASI_SESUDAH],
  };
};

function blok(el, ctx, keluar) {
  if (el.nodeType !== 1) return;
  const tag = el.tagName.toLowerCase();
  if (PERLU_DIABAIKAN.has(tag) && tag !== 'img') return;
  if (tag === 'p' || tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4' || tag === 'h5' || tag === 'h6') {
    keluar.push(paragraf(el, ctx));
  } else if (tag === 'ul' || tag === 'ol') {
    keluar.push(daftar(el, 0, ctx));
  } else if (tag === 'table') {
    keluar.push(tabel(el, ctx));
  } else if (tag === 'img' && /^data:image\//.test(el.getAttribute('src') || '')) {
    const lebar = Math.min(parseFloat(el.getAttribute('data-w')) || 200, LEBAR_TEKS);
    keluar.push({ image: el.getAttribute('src'), width: +lebar.toFixed(2), alignment: el.getAttribute('data-align') || 'left', margin: [0, 0, 0, ctx.dalamSel ? 0 : SPASI_SESUDAH] });
  } else if (tag === 'div' && el.hasAttribute('data-page-break')) {
    keluar.push({ text: '', pageBreak: 'after', margin: [0, 0, 0, 0] });
  } else if (tag === 'div' || tag === 'section' || tag === 'blockquote') {
    Array.from(el.children).forEach((a) => blok(a, ctx, keluar));
  } else if (tag === 'br') {
    // <br> sebagai blok sendiri: baris kosong
    keluar.push({ text: ' ', lineHeight: BARIS_DASAR, margin: [0, 0, 0, 0] });
  } else {
    // elemen inline di tingkat blok (mis. teks yang terlepas): dibungkus paragraf
    keluar.push(paragraf(el, ctx));
  }
}

/**
 * @param {string} html isi surat (dengan atau tanpa pembungkus data-surat-v)
 * @param {Document} [dokumen] DOM hasil parse (bawaan: DOMParser browser); diberikan oleh pengujian di Node
 * @returns {object[]} konten pdfmake
 */
const htmlSuratKePdfmake = (html, dokumen) => {
  const doc = dokumen || new window.DOMParser().parseFromString(`<body>${html || ''}</body>`, 'text/html');
  let akar = doc.body;
  const pembungkus = akar.firstElementChild;
  if (pembungkus && pembungkus.hasAttribute(ATRIBUT_VERSI) && akar.children.length === 1) akar = pembungkus;
  const keluar = [];
  Array.from(akar.children).forEach((el) => blok(el, {}, keluar));

  return keluar;
};

export default htmlSuratKePdfmake;
