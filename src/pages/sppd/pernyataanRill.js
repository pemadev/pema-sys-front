import pdfMake from 'pdfmake/build/pdfmake';
import dayjs from 'dayjs';
import 'dayjs/locale/id';

const pdfFonts = require('../../assets/vfs_fonts');

pdfMake.vfs = pdfFonts.pdfMake.vfs;
pdfMake.fonts = {
  Archivo: {
    normal: 'Archivo-Regular.ttf',
    bold: 'Archivo-SemiBold.ttf',
    italics: 'Archivo-Italic.ttf',
    bolditalics: 'Archivo-SemiBoldItalic.ttf',
  },
};

// Bukti pendukung pada daftar (urutan dan nama mengikuti master_docs / checklist cek dokumen)
export const DOK_RILL = [
  'Rincian Biaya',
  'Undangan',
  'Surat Tugas Yang sudah ditandatangani oleh direksi/komisaris',
  'Pengesahan Pejabat yang dikunjungi',
  'Tiket / Kuitansi BBM / Boarding pass',
  'Kuitansi Hotel',
  'Hasil Rapat (Notulensi) / Foto',
  'Surat Permohonan Penambahan Hari',
  'Surat Permohonan 30%',
  'Surat Pernyataan Rill',
];

// Posisi kotak tanda tangan (pt). HARUS sama dengan PernyataanRillService::KOTAK di backend: server menaruh stempel TTE di kotak ini.
const POSISI = {
  labelY: 600,
  kiri: { x: 60, nama: 692 },
  kanan: { x: 335, nama: 692 },
};

const centang = () => ({
  canvas: [{ type: 'polyline', lineWidth: 1.4, closePath: false, points: [{ x: 0, y: 5 }, { x: 4, y: 9 }, { x: 11, y: 0 }] }],
  margin: [9, 4, 0, 2],
});

/**
 * Definisi pdfmake daftar rincian pengeluaran riil perjalanan dinas (surat pernyataan rill).
 * baris: [{ nama, ada, keterangan }]. pembuat / pelaksana: { nama, jabatan }.
 * Kotak tanda tangan dibiarkan kosong: untuk template ditandatangani manual, untuk versi digital diisi stempel TTE oleh server.
 */
export const docPernyataan = ({ nip, nomorSppd, tanggalSppd, baris, pembuat, pelaksana }) => {
  dayjs.locale('id');
  const tgl = (d) => dayjs(d).locale('id').format('DD MMMM YYYY');
  const sel = (text, extra = {}) => ({ text, margin: [2, 3, 2, 3], ...extra });
  const identitas = [
    ['Nama', pelaksana?.nama],
    ['NIP', nip && nip !== '-' ? nip : ''],
    ['Jabatan', pelaksana?.jabatan],
  ];

  const tabel = [
    [
      sel('NO', { bold: true, alignment: 'center', rowSpan: 2, margin: [0, 12, 0, 0] }),
      sel('BUKTI PENDUKUNG', { bold: true, alignment: 'center', rowSpan: 2, margin: [0, 12, 0, 0] }),
      sel('STATUS KELENGKAPAN', { bold: true, alignment: 'center', colSpan: 2 }),
      {},
      sel('KETERANGAN', { bold: true, alignment: 'center', rowSpan: 2, margin: [0, 12, 0, 0] }),
    ],
    [{}, {}, sel('ADA', { bold: true, alignment: 'center' }), sel('TIDAK ADA', { bold: true, alignment: 'center', fontSize: 8 }), {}],
    ...baris.map((b, i) => [
      sel(`${i + 1}.`, { alignment: 'center' }),
      sel(b.nama),
      b.ada ? centang() : '',
      b.ada ? '' : centang(),
      sel(b.keterangan || '', { fontSize: 8.5 }),
    ]),
  ];

  const blok = (x, y, node) => ({ ...node, absolutePosition: { x, y } });

  return {
    pageSize: 'A4',
    pageMargins: [60, 50, 60, 60],
    defaultStyle: { font: 'Archivo', fontSize: 9.5, color: '#000' },
    info: { title: 'Daftar Rincian Pengeluaran Riil Perjalanan Dinas', subject: nomorSppd },
    content: [
      { text: 'DAFTAR RINCIAN PENGELUARAN RIIL PERJALANAN DINAS', bold: true, decoration: 'underline', alignment: 'center', margin: [0, 0, 0, 16] },
      { text: 'Yang bertanda tangan di bawah ini:', margin: [0, 0, 0, 4] },
      {
        table: { widths: [70, '*'], body: identitas.map(([k, v]) => [{ text: k, margin: [0, 1, 0, 1] }, { text: `: ${v || ''}`, margin: [0, 1, 0, 1] }]) },
        layout: 'noBorders',
        margin: [0, 0, 0, 8],
      },
      {
        text: `Berdasarkan Surat Perintah Perjalanan Dinas (SPPD) tanggal ${tanggalSppd ? tgl(tanggalSppd) : '. . . . . . . .'} Nomor ${nomorSppd || '. . . . . . . .'}, dengan ini kami menyatakan dengan sesungguhnya bahwa:`,
        alignment: 'justify',
        margin: [0, 0, 0, 8],
      },
      { text: '1.  Rincian seluruh biaya perjalanan dinas pegawai meliputi :', margin: [0, 0, 0, 3] },
      { table: { headerRows: 2, widths: [22, '*', 30, 42, 130], body: tabel }, layout: { hLineWidth: () => 0.8, vLineWidth: () => 0.8 } },
      {
        text: '2.  Jumlah uang tersebut pada angka 1 di atas benar-benar dikeluarkan untuk pelaksanaan perjalanan dinas dimaksud dan apabila di kemudian hari terdapat kekeliruan bukti pendukung, kami bersedia untuk menyetorkan kelebihan tersebut ke Perusahaan.',
        alignment: 'justify',
        margin: [0, 8, 0, 6],
      },
      { text: 'Demikian pernyataan ini kami buat dengan sebenarnya, untuk dipergunakan sebagaimana mestinya.', margin: [0, 0, 0, 0] },

      // tanda tangan: posisi tetap (kotak kosong di y 622, tinggi 64, diisi stempel TTE oleh server pada versi digital)
      blok(POSISI.kiri.x, POSISI.labelY, { text: 'Dibuat oleh,' }),
      blok(POSISI.kanan.x, POSISI.labelY - 16, { text: `Banda Aceh, ${tgl(new Date())}` }),
      blok(POSISI.kanan.x, POSISI.labelY, { text: 'Yang melakukan perjalanan dinas' }),
      blok(POSISI.kiri.x, POSISI.kiri.nama, { stack: [{ text: pembuat?.nama || '', bold: true, decoration: 'underline' }, { text: pembuat?.jabatan || '' }] }),
      blok(POSISI.kanan.x, POSISI.kanan.nama, { stack: [{ text: pelaksana?.nama || '', bold: true, decoration: 'underline' }, { text: pelaksana?.jabatan || '' }] }),
    ],
  };
};

export const unduhTemplateRill = (data, namaFile) => pdfMake.createPdf(docPernyataan(data)).download(namaFile);

// PDF untuk dilampirkan (tanda tangan digital): base64 tanpa awalan
export const pdfRillBase64 = (data) =>
  new Promise((selesai, gagal) => {
    try {
      pdfMake.createPdf(docPernyataan(data)).getBase64(selesai);
    } catch (e) {
      gagal(e);
    }
  });
