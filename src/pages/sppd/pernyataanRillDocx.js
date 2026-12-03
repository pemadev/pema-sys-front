import dayjs from 'dayjs';
import 'dayjs/locale/id';

/**
 * Template Word (.docx) daftar rincian pengeluaran riil perjalanan dinas, bisa diedit lalu dicetak/ditandatangani manual.
 * Data sama dengan versi PDF (pernyataanRill.js): { nip, nomorSppd, tanggalSppd, baris: [{ nama, ada, keterangan }], pembuat, pelaksana }.
 * Library docx dimuat saat dibutuhkan saja agar tidak memberatkan halaman.
 */
export const unduhTemplateRillDocx = async (data, namaFile) => {
  const { Document, Packer, Paragraph, Table, TableRow, TableCell, TextRun, WidthType, AlignmentType, BorderStyle, VerticalAlign } = await import('docx');
  const { nip, nomorSppd, tanggalSppd, baris, pembuat, pelaksana } = data;
  const tgl = (d) => dayjs(d).locale('id').format('DD MMMM YYYY');
  const FONT = 'Arial';
  const UKURAN = 22; // 11 pt (satuan setengah poin)

  const teks = (text, o = {}) => new TextRun({ text: String(text ?? ''), font: FONT, size: UKURAN, ...o });
  const para = (text, o = {}) => new Paragraph({ children: [teks(text, o.run)], alignment: o.alignment, spacing: { after: o.after ?? 120, before: o.before ?? 0 }, ...(o.extra || {}) });
  const tanpaGaris = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const tanpaBingkai = { top: tanpaGaris, bottom: tanpaGaris, left: tanpaGaris, right: tanpaGaris };
  const garis = { style: BorderStyle.SINGLE, size: 6, color: '000000' };
  const bingkai = { top: garis, bottom: garis, left: garis, right: garis };

  const sel = (isi, lebar, o = {}) =>
    new TableCell({
      width: { size: lebar, type: WidthType.DXA },
      borders: bingkai,
      verticalAlign: VerticalAlign.CENTER,
      rowSpan: o.rowSpan,
      columnSpan: o.columnSpan,
      margins: { top: 60, bottom: 60, left: 80, right: 80 },
      children: [new Paragraph({ alignment: o.alignment || AlignmentType.LEFT, children: [teks(isi, { bold: o.bold, size: o.ukuran || UKURAN })] })],
    });

  // lebar kolom (dxa): total 9638 = A4 dikurangi margin 2 cm di kiri-kanan
  const L = { no: 620, bukti: 3400, ada: 760, tidak: 940, ket: 3918 };
  const tengah = AlignmentType.CENTER;
  const barisTabel = [
    new TableRow({
      children: [
        sel('NO', L.no, { bold: true, alignment: tengah, rowSpan: 2 }),
        sel('BUKTI PENDUKUNG', L.bukti, { bold: true, alignment: tengah, rowSpan: 2 }),
        sel('STATUS KELENGKAPAN', L.ada + L.tidak, { bold: true, alignment: tengah, columnSpan: 2 }),
        sel('KETERANGAN', L.ket, { bold: true, alignment: tengah, rowSpan: 2 }),
      ],
    }),
    new TableRow({ children: [sel('ADA', L.ada, { bold: true, alignment: tengah }), sel('TIDAK ADA', L.tidak, { bold: true, alignment: tengah, ukuran: 18 })] }),
    ...baris.map(
      (b, i) =>
        new TableRow({
          children: [
            sel(`${i + 1}.`, L.no, { alignment: tengah }),
            sel(b.nama, L.bukti),
            sel(b.ada ? '√' : '', L.ada, { alignment: tengah }),
            sel(b.ada ? '' : '√', L.tidak, { alignment: tengah }),
            sel(b.keterangan || '', L.ket, { ukuran: 18 }),
          ],
        }),
    ),
  ];

  const identitas = [
    ['Nama', pelaksana?.nama],
    ['NIP', nip && nip !== '-' ? nip : ''],
    ['Jabatan', pelaksana?.jabatan],
  ];
  const tabelIdentitas = new Table({
    width: { size: 9638, type: WidthType.DXA },
    columnWidths: [1800, 7838],
    borders: { ...tanpaBingkai, insideHorizontal: tanpaGaris, insideVertical: tanpaGaris },
    rows: identitas.map(
      ([k, v]) =>
        new TableRow({
          children: [
            new TableCell({ width: { size: 1800, type: WidthType.DXA }, borders: tanpaBingkai, children: [new Paragraph({ children: [teks(k)] })] }),
            new TableCell({ width: { size: 7838, type: WidthType.DXA }, borders: tanpaBingkai, children: [new Paragraph({ children: [teks(`: ${v || ''}`)] })] }),
          ],
        }),
    ),
  });

  const kosong = (n) => Array.from({ length: n }, () => new Paragraph({ children: [teks('')] }));
  const blokTtd = (isi) => new TableCell({ width: { size: 4819, type: WidthType.DXA }, borders: tanpaBingkai, children: isi });
  const tabelTtd = new Table({
    width: { size: 9638, type: WidthType.DXA },
    columnWidths: [4819, 4819],
    borders: { ...tanpaBingkai, insideHorizontal: tanpaGaris, insideVertical: tanpaGaris },
    rows: [
      new TableRow({
        children: [
          blokTtd([
            new Paragraph({ children: [teks('')] }),
            new Paragraph({ children: [teks('Dibuat oleh,')] }),
            ...kosong(4),
            new Paragraph({ children: [teks(pembuat?.nama || '', { bold: true, underline: {} })] }),
            new Paragraph({ children: [teks(pembuat?.jabatan || '')] }),
          ]),
          blokTtd([
            new Paragraph({ children: [teks(`Banda Aceh, ${tgl(new Date())}`)] }),
            new Paragraph({ children: [teks('Yang melakukan perjalanan dinas')] }),
            ...kosong(4),
            new Paragraph({ children: [teks(pelaksana?.nama || '', { bold: true, underline: {} })] }),
            new Paragraph({ children: [teks(pelaksana?.jabatan || '')] }),
          ]),
        ],
      }),
    ],
  });

  const dokumen = new Document({
    creator: 'PT Pembangunan Aceh',
    title: 'Daftar Rincian Pengeluaran Riil Perjalanan Dinas',
    sections: [
      {
        properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 360 },
            children: [teks('DAFTAR RINCIAN PENGELUARAN RIIL PERJALANAN DINAS', { bold: true, underline: {} })],
          }),
          para('Yang bertanda tangan di bawah ini:'),
          tabelIdentitas,
          para(
            `Berdasarkan Surat Perintah Perjalanan Dinas (SPPD) tanggal ${tanggalSppd ? tgl(tanggalSppd) : '. . . . . . . .'} Nomor ${nomorSppd || '. . . . . . . .'}, dengan ini kami menyatakan dengan sesungguhnya bahwa:`,
            { alignment: AlignmentType.JUSTIFIED, before: 200, after: 160 },
          ),
          para('1.  Rincian seluruh biaya perjalanan dinas pegawai meliputi :', { after: 80 }),
          new Table({ width: { size: 9638, type: WidthType.DXA }, columnWidths: [L.no, L.bukti, L.ada, L.tidak, L.jumlah], rows: barisTabel }),
          para(
            '2.  Jumlah uang tersebut pada angka 1 di atas benar-benar dikeluarkan untuk pelaksanaan perjalanan dinas dimaksud dan apabila di kemudian hari terdapat kekeliruan bukti pendukung, kami bersedia untuk menyetorkan kelebihan tersebut ke Perusahaan.',
            { alignment: AlignmentType.JUSTIFIED, before: 200, after: 160 },
          ),
          para('Demikian pernyataan ini kami buat dengan sebenarnya, untuk dipergunakan sebagaimana mestinya.', { after: 360 }),
          tabelTtd,
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(dokumen);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = namaFile;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};

export default unduhTemplateRillDocx;
