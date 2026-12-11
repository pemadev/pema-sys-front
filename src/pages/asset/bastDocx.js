import kopSurat from './logoKop';

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const SATUAN = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];

// angka (0-9999) menjadi kata
export const bilang = (nilai) => {
  const n = Math.min(999999, Math.max(0, Math.floor(Number(nilai) || 0))); // cegah rekursi tak berujung pada nilai tak valid
  if (n < 12) return SATUAN[n];
  if (n < 20) return `${SATUAN[n - 10]} belas`;
  if (n < 100) return `${SATUAN[Math.floor(n / 10)]} puluh${n % 10 ? ` ${SATUAN[n % 10]}` : ''}`;
  if (n < 200) return `seratus${n > 100 ? ` ${bilang(n - 100)}` : ''}`;
  if (n < 1000) return `${SATUAN[Math.floor(n / 100)]} ratus${n % 100 ? ` ${bilang(n % 100)}` : ''}`;
  if (n < 2000) return `seribu${n > 1000 ? ` ${bilang(n - 1000)}` : ''}`;

  return `${bilang(Math.floor(n / 1000))} ribu${n % 1000 ? ` ${bilang(n % 1000)}` : ''}`;
};
const kapital = (t) => t.replace(/\b\w/g, (c) => c.toUpperCase());

// "2026-10-26" -> teks tanggal untuk kalimat pembuka berita acara
export const kalimatTanggal = (iso) => {
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  const tgl = new Date(y, m - 1, d);

  return `${HARI[tgl.getDay()]} Tanggal ${kapital(bilang(d))} Bulan ${BULAN[m - 1]} Tahun ${kapital(bilang(y))} (${String(d).padStart(2, '0')}-${String(m).padStart(2, '0')}-${y})`;
};

const FONT = 'Archivo';
const baris = (t, per) => Math.max(1, Math.ceil(String(t || '').length / per));

// data URI -> Uint8Array
const dataUriKeBytes = (uri) => {
  const biner = atob(String(uri).split(',')[1]);
  const out = new Uint8Array(biner.length);
  for (let i = 0; i < biner.length; i += 1) out[i] = biner.charCodeAt(i);

  return out;
};

/**
 * Berita acara serah terima / serah kembali dalam bentuk Word (.docx), memakai kop surat PEMA dan font Archivo.
 * data: { jenis, tanggal, pihak1_*, pihak2_*, unit[], barang[]?, kelengkapan[], kondisi, mengetahui_nama, mengetahui_jabatan }
 * Kerapatan otomatis menyesuaikan agar dokumen tetap satu halaman.
 */
export const buatBuktiSerahDocx = async (data, namaAset) => {
  const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, BorderStyle, ImageRun, Header, UnderlineType, TabStopType, HorizontalPositionRelativeFrom, VerticalPositionRelativeFrom, TextWrappingType } = await import('docx');

  const kembali = data.jenis === 'serah_kembali';
  const unit = data.unit || [];
  // serah kembali: format "Bukti Serah Terima"; serah terima: format "Berita Acara Serah Terima Barang Inventaris Perusahaan"
  // (dipinjam sementara sebagai alat kerja, lengkap dengan kewajiban pihak kedua)
  const barang = [
    ...(data.barang || [
      kembali
        ? { nama: `${namaAset}${unit.length ? ` (${unit.join(', ')})` : ''}`, jumlah: unit.length || 1, satuan: 'Unit', kondisi: data.kondisi || 'Baik' }
        : { nama: namaAset, jumlah: unit.length || 1, satuan: 'Unit', kondisi: data.kondisi || 'Baik', kode: unit },
    ]),
    ...(data.kelengkapan || []),
  ];
  const KEWAJIBAN = [
    'Merawat dan memelihara unit inventaris Perusahaan yang dipinjam.',
    'Mengganti unit yang dipinjam apabila terjadi kehilangan / kerusakan berat akibat kelalaian.',
    'Memperbaiki unit yang dipinjam apabila terjadi kerusakan ringan akibat kelalaian.',
    'Mengembalikan unit apabila sewaktu-waktu Perusahaan membutuhkan.',
    'Mengembalikan unit apabila yang bersangkutan tidak lagi bekerja di PT. PEMA.',
  ];
  const baris1 = (b, i) => {
    if (kembali) return `${i + 1}.\t${b.nama} ${b.jumlah} (${bilang(Number(b.jumlah))}) ${b.satuan || 'Unit'} dalam kondisi ${String(b.kondisi || 'Baik').toLowerCase()}`;
    const kode = b.kode && b.kode.length ? ` dengan Kode Aset (${b.kode.join(', ')})` : '';
    const kondisi = b.kode !== undefined || String(b.kondisi || 'Baik').toLowerCase() !== 'baik' ? ` dalam kondisi ${String(b.kondisi || 'Baik').toLowerCase()}` : '';

    return `${i + 1}.\t${b.nama} ${b.jumlah}${b.kode !== undefined ? ` (${bilang(Number(b.jumlah))})` : ''} ${b.satuan || 'Unit'}${kondisi}${kode}`;
  };

  // perkiraan beban isi -> tingkat kerapatan (0 longgar, 2 paling rapat)
  const beban =
    barang.reduce((n, b) => n + baris(b.nama, 70), 0) +
    (kembali ? 0 : KEWAJIBAN.length + 3) +
    Math.max(baris(data.pihak1_jabatan, 30), baris(data.pihak2_jabatan, 30)) +
    (data.mengetahui_nama ? baris(data.mengetahui_jabatan, 30) : 0);
  const lv = beban <= 12 ? 0 : beban <= 20 ? 1 : 2;
  const UKURAN = [23, 22, 20][lv]; // setengah poin
  const JARAK = [140, 90, 50][lv]; // twip sesudah paragraf
  const RUANG = [1000, 760, 560][lv]; // ruang tanda tangan
  const GARIS = [276, 259, 240][lv];
  const MARGIN_ATAS = [2200, 2120, 2060][lv];
  const MARGIN_BAWAH = [1440, 1380, 1340][lv];

  const t = (text, o = {}) => new TextRun({ text: String(text ?? ''), font: FONT, size: UKURAN, ...o });
  const p = (anak, o = {}) => new Paragraph({ children: anak, spacing: { after: JARAK, line: GARIS }, ...o });

  const detailPihak = (nama, jabatan, peran) => [
    new Paragraph({ children: [t('Nama\t:  '), t(nama)], tabStops: [{ type: TabStopType.LEFT, position: 1300 }], indent: { left: 1300, hanging: 1300 }, spacing: { after: 0, line: GARIS } }),
    new Paragraph({
      children: [t('Jabatan\t:  '), t(jabatan ? `${jabatan} PT. Pembangunan Aceh` : 'PT. Pembangunan Aceh')],
      tabStops: [{ type: TabStopType.LEFT, position: 1300 }],
      indent: { left: 1300, hanging: 1300 },
      spacing: { after: 0, line: GARIS },
    }),
    p([t('yang selanjutnya disebut '), t(peran, { bold: true })]),
  ];

  const tanpaGaris = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const tanpaBingkai = { top: tanpaGaris, bottom: tanpaGaris, left: tanpaGaris, right: tanpaGaris };
  const kolomTtd = (judul, nama, jabatan) =>
    new TableCell({
      width: { size: 4525, type: WidthType.DXA },
      borders: tanpaBingkai,
      children: [
        new Paragraph({ children: [t(judul)], alignment: AlignmentType.CENTER, spacing: { after: RUANG } }),
        new Paragraph({ children: [t(nama, { bold: true, underline: { type: UnderlineType.SINGLE } })], alignment: AlignmentType.CENTER, spacing: { after: 0 } }),
        new Paragraph({ children: [t(jabatan || '')], alignment: AlignmentType.CENTER, spacing: { after: 0 } }),
      ],
    });

  const kop = new ImageRun({
    type: 'png',
    data: dataUriKeBytes(kopSurat),
    transformation: { width: 794, height: 1123 }, // A4 pada 96 dpi
    floating: {
      horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, offset: 0 },
      verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, offset: 0 },
      behindDocument: true,
      allowOverlap: true,
      wrap: { type: TextWrappingType.NONE },
    },
  });

  const isi = [
    p([t(kembali ? 'BUKTI SERAH TERIMA' : 'BERITA ACARA SERAH TERIMA BARANG INVENTARIS PERUSAHAAN', { bold: true, underline: { type: UnderlineType.SINGLE }, size: UKURAN + 3 })], {
      alignment: AlignmentType.CENTER,
      spacing: { after: JARAK + 60 },
    }),
    p(
      [
        t(
          kembali
            ? `Pada hari ini ${kalimatTanggal(data.tanggal)} Bertempat di kantor PT Pembangunan Aceh dilakukan serah terima kembali barang yang dipinjam.`
            : `Pada hari ini ${kalimatTanggal(data.tanggal)} bertempat di kantor PT. Pembangunan Aceh dilakukan serah terima.`,
        ),
      ],
      { alignment: AlignmentType.JUSTIFIED },
    ),
    p([t('Yang bertanda tangan di bawah ini :')], { spacing: { after: 60 } }),
    ...detailPihak(data.pihak1_nama, data.pihak1_jabatan, 'PIHAK PERTAMA'),
    ...detailPihak(data.pihak2_nama, data.pihak2_jabatan, 'PIHAK KEDUA'),
    p([t(kembali ? 'Pihak PERTAMA menyerahkan/mengembalikan Kepada PIHAK KEDUA berupa:' : 'Pihak PERTAMA menyerahkan Kepada PIHAK KEDUA barang Inventaris Perusahaan berupa:')], { spacing: { after: 60 } }),
    ...barang.map(
      (b, i) =>
        new Paragraph({
          children: [t(baris1(b, i))],
          tabStops: [{ type: TabStopType.LEFT, position: 400 }],
          indent: { left: 400, hanging: 400 },
          spacing: { after: 20, line: GARIS },
        }),
    ),
    ...(kembali
      ? [p([t(`Pihak PERTAMA menyerahkan kembali barang tersebut di atas dalam kondisi ${data.kondisi || 'Baik'}`)], { spacing: { before: JARAK, after: 40 } })]
      : [
          p([t('Barang Inventaris tersebut diatas akan dipinjam sementara sebagai alat kerja PIHAK KEDUA')], { spacing: { before: JARAK, after: JARAK } }),
          p([t('PIHAK KEDUA berkewajiban dan bertanggung jawab:')], { spacing: { after: 40 } }),
          ...KEWAJIBAN.map(
            (k, i) =>
              new Paragraph({
                children: [t(`${i + 1}.\t${k}`)],
                tabStops: [{ type: TabStopType.LEFT, position: 400 }],
                indent: { left: 400, hanging: 400 },
                alignment: AlignmentType.JUSTIFIED,
                spacing: { after: 20, line: GARIS },
              }),
          ),
        ]),
    p([t(kembali ? 'Demikian berita serah terima ini dibuat untuk dapat dipergunakan sebagaimana mestinya' : 'Demikian berita serah terima ini dibuat untuk dapat dipergunakan seperlunya.')], { spacing: { before: kembali ? 0 : JARAK, after: JARAK } }),
    new Table({
      width: { size: 9050, type: WidthType.DXA },
      columnWidths: [4525, 4525],
      borders: { ...tanpaBingkai, insideHorizontal: tanpaGaris, insideVertical: tanpaGaris },
      rows: [new TableRow({ cantSplit: true, children: [kolomTtd('PIHAK PERTAMA', data.pihak1_nama, data.pihak1_jabatan), kolomTtd('PIHAK KEDUA', data.pihak2_nama, data.pihak2_jabatan)] })],
    }),
    ...(data.mengetahui_nama
      ? [
          new Paragraph({ children: [t('Mengetahui')], alignment: AlignmentType.CENTER, spacing: { before: JARAK + 40, after: RUANG }, keepNext: true }),
          new Paragraph({ children: [t(data.mengetahui_nama, { bold: true, underline: { type: UnderlineType.SINGLE } })], alignment: AlignmentType.CENTER, spacing: { after: 0 }, keepNext: true }),
          new Paragraph({ children: [t(data.mengetahui_jabatan || '')], alignment: AlignmentType.CENTER, spacing: { after: 0 } }),
        ]
      : []),
  ];

  const dokumen = new Document({
    creator: 'PT Pembangunan Aceh',
    title: `Bukti Serah Terima - ${namaAset}`,
    styles: { default: { document: { run: { font: FONT, size: UKURAN } } } },
    sections: [
      {
        properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: MARGIN_ATAS, bottom: MARGIN_BAWAH, left: 1440, right: 1416, header: 0, footer: 0 } } },
        headers: { default: new Header({ children: [new Paragraph({ children: [kop], spacing: { after: 0, line: 20 } })] }) },
        children: isi,
      },
    ],
  });

  return Packer.toBlob(dokumen);
};

// buat lalu unduh sebagai berkas Word
export const unduhBuktiSerahDocx = async (data, namaAset, namaBerkas) => {
  const blob = await buatBuktiSerahDocx(data, namaAset);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${namaBerkas}.docx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};
