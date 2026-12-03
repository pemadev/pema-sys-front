// Pembuat berkas dari spesifikasi dokumen yang ditulis Alischa (blok ```dokumen berisi JSON).
// Berkas dibuat di peramban (DOCX, PDF, XLSX, CSV, Markdown); library dimuat hanya saat tombol unduh ditekan.
//
// Bentuk spesifikasi:
// { judul, nama_file?, blok: [
//     { jenis: 'judul', teks, tingkat: 1..3 } | { jenis: 'paragraf', teks, rata?: 'kiri|tengah|kanan|rata' }
//   | { jenis: 'daftar', urut?: bool, butir: [teks] } | { jenis: 'tabel', nama?, kepala: [..], baris: [[..]] }
//   | { jenis: 'pemisah_halaman' } ] }
// Teks boleh memuat **tebal** dan *miring*.

const MAKS_BLOK = 600;
const MAKS_TEKS = 20000;

const teks = (v) => String(v ?? '').slice(0, MAKS_TEKS);

export const namaAman = (nama) =>
  String(nama || 'dokumen')
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .replace(/[\\/:*?"<>|\r\n]+/g, ' ')
    .trim()
    .slice(0, 80) || 'dokumen';

// kembalikan spesifikasi yang sudah dirapikan, atau null bila bukan dokumen yang valid
export const bacaSpesifikasi = (json) => {
  let data;
  try {
    data = JSON.parse(String(json).trim());
  } catch (e) {
    return null;
  }
  if (!data || typeof data !== 'object' || !Array.isArray(data.blok)) return null;

  const blok = [];
  data.blok.slice(0, MAKS_BLOK).forEach((b) => {
    if (!b || typeof b !== 'object') return;
    if (b.jenis === 'judul') blok.push({ jenis: 'judul', teks: teks(b.teks), tingkat: Math.min(3, Math.max(1, Number(b.tingkat) || 1)) });
    else if (b.jenis === 'paragraf') blok.push({ jenis: 'paragraf', teks: teks(b.teks), rata: ['kiri', 'tengah', 'kanan', 'rata'].includes(b.rata) ? b.rata : 'kiri' });
    else if (b.jenis === 'daftar' && Array.isArray(b.butir)) blok.push({ jenis: 'daftar', urut: !!b.urut, butir: b.butir.slice(0, 200).map(teks) });
    else if (b.jenis === 'tabel' && Array.isArray(b.baris)) {
      const kepala = Array.isArray(b.kepala) ? b.kepala.map(teks) : [];
      const baris = b.baris.slice(0, 5000).map((r) => (Array.isArray(r) ? r.map(teks) : [teks(r)]));
      const lebar = Math.max(kepala.length, ...baris.map((r) => r.length), 1);
      blok.push({
        jenis: 'tabel',
        nama: teks(b.nama).slice(0, 31),
        kepala: kepala.length ? kepala.concat(Array(lebar - kepala.length).fill('')) : [],
        baris: baris.map((r) => r.concat(Array(lebar - r.length).fill(''))),
      });
    } else if (b.jenis === 'pemisah_halaman') blok.push({ jenis: 'pemisah_halaman' });
  });
  if (!blok.length) return null;

  const judul = teks(data.judul) || 'Dokumen';

  return { judul, namaFile: namaAman(data.nama_file || judul), blok };
};

export const punyaTabel = (spek) => spek.blok.some((b) => b.jenis === 'tabel');

// potong teks menjadi bagian { t, tebal, miring } dari tanda **...** dan *...*
const bagianTeks = (s) => {
  const hasil = [];
  String(s)
    .split(/(\*\*[^*]+\*\*|\*[^*\n]+\*)/g)
    .filter((x) => x !== '')
    .forEach((x) => {
      if (x.startsWith('**') && x.endsWith('**') && x.length > 4) hasil.push({ t: x.slice(2, -2), tebal: true });
      else if (x.startsWith('*') && x.endsWith('*') && x.length > 2) hasil.push({ t: x.slice(1, -1), miring: true });
      else hasil.push({ t: x });
    });

  return hasil;
};
export const polos = (s) => bagianTeks(s).map((b) => b.t).join('');

const simpanBlob = (blob, nama) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nama;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
};

/* ---------------------------------- DOCX ---------------------------------- */
export const unduhDocx = async (spek) => {
  const { Document, Packer, Paragraph, Table, TableRow, TableCell, TextRun, WidthType, AlignmentType, BorderStyle, HeadingLevel, PageBreak, ShadingType } = await import('docx');
  const FONT = 'Arial';
  const run = (b, o = {}) => new TextRun({ text: b.t, bold: b.tebal || o.bold, italics: b.miring, font: FONT, size: o.size || 22 });
  const anak = (s, o) => bagianTeks(s).map((b) => run(b, o));
  const rata = { kiri: AlignmentType.LEFT, tengah: AlignmentType.CENTER, kanan: AlignmentType.RIGHT, rata: AlignmentType.JUSTIFIED };
  const tingkat = { 1: HeadingLevel.HEADING_1, 2: HeadingLevel.HEADING_2, 3: HeadingLevel.HEADING_3 };
  const ukuranJudul = { 1: 32, 2: 28, 3: 24 };
  const garis = { style: BorderStyle.SINGLE, size: 4, color: '808080' };
  const bingkai = { top: garis, bottom: garis, left: garis, right: garis };

  const isi = [new Paragraph({ heading: HeadingLevel.TITLE, alignment: AlignmentType.CENTER, spacing: { after: 240 }, children: [new TextRun({ text: polos(spek.judul), bold: true, font: FONT, size: 36 })] })];

  spek.blok.forEach((b) => {
    if (b.jenis === 'judul') isi.push(new Paragraph({ heading: tingkat[b.tingkat], spacing: { before: 240, after: 120 }, children: anak(b.teks, { bold: true, size: ukuranJudul[b.tingkat] }) }));
    else if (b.jenis === 'paragraf') isi.push(new Paragraph({ alignment: rata[b.rata], spacing: { after: 120, line: 300 }, children: anak(b.teks) }));
    else if (b.jenis === 'daftar') {
      b.butir.forEach((t, i) =>
        isi.push(
          b.urut
            ? new Paragraph({ spacing: { after: 60 }, indent: { left: 540, hanging: 360 }, tabStops: [{ type: 'left', position: 540 }], children: [run({ t: `${i + 1}.\t` }), ...anak(t)] })
            : new Paragraph({ bullet: { level: 0 }, spacing: { after: 60 }, children: anak(t) }),
        ),
      );
    } else if (b.jenis === 'tabel') {
      const lebar = b.baris[0]?.length || b.kepala.length || 1;
      const sel = (t, kepala) =>
        new TableCell({
          borders: bingkai,
          margins: { top: 60, bottom: 60, left: 90, right: 90 },
          shading: kepala ? { type: ShadingType.CLEAR, fill: 'E7EBF0', color: 'auto' } : undefined,
          children: [new Paragraph({ children: anak(t, { bold: kepala, size: 20 }) })],
        });
      const baris = [];
      if (b.kepala.length) baris.push(new TableRow({ tableHeader: true, children: b.kepala.map((t) => sel(t, true)) }));
      b.baris.forEach((r) => baris.push(new TableRow({ children: r.map((t) => sel(t, false)) })));
      if (b.nama) isi.push(new Paragraph({ spacing: { before: 120, after: 60 }, children: [run({ t: b.nama, tebal: true })] }));
      isi.push(new Table({ width: { size: 9638, type: WidthType.DXA }, columnWidths: Array(lebar).fill(Math.floor(9638 / lebar)), rows: baris }));
      isi.push(new Paragraph({ spacing: { after: 120 }, children: [] }));
    } else if (b.jenis === 'pemisah_halaman') isi.push(new Paragraph({ children: [new PageBreak()] }));
  });

  const dok = new Document({
    creator: 'Alischa - PT Pembangunan Aceh',
    title: polos(spek.judul),
    sections: [{ properties: { page: { margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } }, children: isi }],
  });
  simpanBlob(await Packer.toBlob(dok), `${spek.namaFile}.docx`);
};

/* ----------------------------------- PDF ---------------------------------- */
export const unduhPdf = async (spek) => {
  const pdfMakeModul = await import('pdfmake/build/pdfmake');
  const fontModul = await import('../../assets/vfs_fonts');
  const pdfMake = pdfMakeModul.default || pdfMakeModul;
  const fonts = fontModul.default || fontModul;
  pdfMake.vfs = (fonts.pdfMake || fonts).vfs;
  pdfMake.fonts = { Archivo: { normal: 'Archivo-Regular.ttf', bold: 'Archivo-SemiBold.ttf', italics: 'Archivo-Italic.ttf', bolditalics: 'Archivo-SemiBoldItalic.ttf' } };

  const teksPdf = (s) => bagianTeks(s).map((b) => ({ text: b.t, bold: !!b.tebal, italics: !!b.miring }));
  const rata = { kiri: 'left', tengah: 'center', kanan: 'right', rata: 'justify' };
  const ukuran = { 1: 16, 2: 13.5, 3: 12 };
  const isi = [{ text: polos(spek.judul), fontSize: 18, bold: true, alignment: 'center', margin: [0, 0, 0, 14] }];

  spek.blok.forEach((b) => {
    if (b.jenis === 'judul') isi.push({ text: teksPdf(b.teks), fontSize: ukuran[b.tingkat], bold: true, margin: [0, 10, 0, 5] });
    else if (b.jenis === 'paragraf') isi.push({ text: teksPdf(b.teks), alignment: rata[b.rata], margin: [0, 0, 0, 6], lineHeight: 1.25 });
    else if (b.jenis === 'daftar') isi.push({ [b.urut ? 'ol' : 'ul']: b.butir.map((t) => ({ text: teksPdf(t) })), margin: [0, 0, 0, 6] });
    else if (b.jenis === 'tabel') {
      const lebar = b.baris[0]?.length || b.kepala.length || 1;
      const sel = (t, kepala) => ({ text: teksPdf(t), bold: kepala, fillColor: kepala ? '#E7EBF0' : undefined, fontSize: 9.5, margin: [2, 3, 2, 3] });
      const tubuh = [];
      if (b.kepala.length) tubuh.push(b.kepala.map((t) => sel(t, true)));
      b.baris.forEach((r) => tubuh.push(r.map((t) => sel(t, false))));
      if (b.nama) isi.push({ text: b.nama, bold: true, margin: [0, 4, 0, 3] });
      isi.push({
        table: { headerRows: b.kepala.length ? 1 : 0, widths: Array(lebar).fill('*'), body: tubuh },
        layout: { hLineColor: () => '#808080', vLineColor: () => '#808080', hLineWidth: () => 0.5, vLineWidth: () => 0.5 },
        margin: [0, 0, 0, 10],
      });
    } else if (b.jenis === 'pemisah_halaman') isi.push({ text: '', pageBreak: 'after' });
  });

  const definisi = {
    info: { title: polos(spek.judul), author: 'Alischa - PT Pembangunan Aceh' },
    pageSize: 'A4',
    pageMargins: [56, 56, 56, 56],
    defaultStyle: { font: 'Archivo', fontSize: 11 },
    footer: (halaman, total) => ({ text: `${halaman} / ${total}`, alignment: 'center', fontSize: 8, color: '#777777', margin: [0, 18, 0, 0] }),
    content: isi,
  };
  await new Promise((selesai, gagal) => {
    try {
      pdfMake.createPdf(definisi).getBlob((blob) => {
        simpanBlob(blob, `${spek.namaFile}.pdf`);
        selesai();
      });
    } catch (e) {
      gagal(e);
    }
  });
};

/* ---------------------------------- XLSX ---------------------------------- */
export const unduhXlsx = async (spek) => {
  const modul = await import('exceljs');
  const ExcelJS = modul.default || modul;
  const buku = new ExcelJS.Workbook();
  buku.creator = 'Alischa - PT Pembangunan Aceh';
  const dipakai = new Set();
  const namaLembar = (nama, i) => {
    let n = (nama || `Lembar ${i}`).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || `Lembar ${i}`;
    let k = 2;
    while (dipakai.has(n.toLowerCase())) {
      n = `${n.slice(0, 28)} ${k}`;
      k += 1;
    }
    dipakai.add(n.toLowerCase());

    return n;
  };

  const tabel = spek.blok.filter((b) => b.jenis === 'tabel');
  const garis = { style: 'thin', color: { argb: 'FFBFBFBF' } };
  tabel.forEach((t, i) => {
    const ws = buku.addWorksheet(namaLembar(t.nama, i + 1));
    if (t.kepala.length) {
      const r = ws.addRow(t.kepala.map(polos));
      r.font = { bold: true };
      r.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE7EBF0' } };
    }
    t.baris.forEach((baris) =>
      ws.addRow(
        baris.map((v) => {
          const s = polos(v);
          // angka murni disimpan sebagai angka agar bisa dihitung di Excel (nol di depan dan angka sangat panjang tetap teks)
          return /^-?\d+(\.\d+)?$/.test(s) && s.replace(/[-.]/g, '').length <= 15 && !/^-?0\d/.test(s) ? Number(s) : s;
        }),
      ),
    );
    ws.columns.forEach((kol) => {
      let maks = 8;
      kol.eachCell({ includeEmpty: false }, (c) => {
        maks = Math.max(maks, Math.min(60, String(c.value ?? '').length + 2));
      });
      // eslint-disable-next-line no-param-reassign
      kol.width = maks;
    });
    ws.eachRow((r) =>
      r.eachCell((c) => {
        // eslint-disable-next-line no-param-reassign
        c.border = { top: garis, bottom: garis, left: garis, right: garis };
      }),
    );
    if (t.kepala.length) ws.views = [{ state: 'frozen', ySplit: 1 }];
  });

  if (!tabel.length) {
    const ws = buku.addWorksheet(namaLembar(spek.judul, 1));
    ws.addRow([polos(spek.judul)]).font = { bold: true, size: 14 };
    spek.blok.forEach((b) => {
      if (b.jenis === 'judul' || b.jenis === 'paragraf') ws.addRow([polos(b.teks)]);
      else if (b.jenis === 'daftar') b.butir.forEach((t) => ws.addRow([polos(t)]));
    });
    ws.getColumn(1).width = 100;
  }
  simpanBlob(new Blob([await buku.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${spek.namaFile}.xlsx`);
};

/* ------------------------------ CSV dan Markdown --------------------------- */
const selCsv = (v) => {
  const s = polos(v);

  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const unduhCsv = (spek) => {
  const t = spek.blok.find((b) => b.jenis === 'tabel');
  if (!t) return;
  const baris = [...(t.kepala.length ? [t.kepala] : []), ...t.baris].map((r) => r.map(selCsv).join(','));
  simpanBlob(new Blob([`${String.fromCharCode(0xfeff)}${baris.join('\r\n')}`], { type: 'text/csv;charset=utf-8' }), `${spek.namaFile}.csv`);
};

export const unduhMarkdown = (spek) => {
  const k = [`# ${polos(spek.judul)}`, ''];
  spek.blok.forEach((b) => {
    if (b.jenis === 'judul') k.push(`${'#'.repeat(b.tingkat + 1)} ${b.teks}`, '');
    else if (b.jenis === 'paragraf') k.push(b.teks, '');
    else if (b.jenis === 'daftar') k.push(...b.butir.map((t, i) => (b.urut ? `${i + 1}. ${t}` : `- ${t}`)), '');
    else if (b.jenis === 'tabel') {
      const kepala = b.kepala.length ? b.kepala : b.baris[0].map(() => '');
      const lurus = (r) => `| ${r.map((c) => String(c).replace(/\|/g, '\\|').replace(/\n/g, ' ')).join(' | ')} |`;
      k.push(lurus(kepala), lurus(kepala.map(() => '---')), ...b.baris.map(lurus), '');
    }
  });
  simpanBlob(new Blob([k.join('\n')], { type: 'text/markdown;charset=utf-8' }), `${spek.namaFile}.md`);
};
