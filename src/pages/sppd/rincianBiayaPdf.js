import dayjs from 'dayjs';
import 'dayjs/locale/id';
import { kumpulkanBaris, periodeText } from './rincianAktual';
import { kursPdf } from './kursDokumen';

// PDF "Daftar Rincian Biaya Aktual Perjalanan Dinas" (dokumen R Biaya di halaman Doc), mengikuti lembar "Rincian" pada formulir keuangan
// FPR-KEU-PEMA-06-02 (contoh: "21. Taufik Edi Zulkarnaini.xlsx"): kotak nomor dokumen, banner biru, identitas, tabel rincian, total, dan tanda tangan.
// Isi baris sama dengan dokumen Excel (rincianAktual.kumpulkanBaris). Lampiran bukti (bila ada) ditaruh di halaman berikutnya oleh pemanggil.

const BIRU = '#0070C0';
const GARIS = 0.7;
const angka = (n) => Math.round(Number(n) || 0).toLocaleString('id-ID');
const persen = (p) => `${Math.round((Number(p) || 0) * 100)}%`;
const qty = (n) => String(Number((Number(n) || 0).toFixed(2)));

/**
 * @param detail  detail SPPD (nomor_sppd, nama, jabatan, tujuan_sppd, realisasi_biaya, proses_tiket, approval)
 * @param logo  data URL logo (templat formulir)
 * @param penandatangan  { verifikasi: {nama, jabatan}, qrVerifikasi: data URL kode QR TTE verifikasi realisasi (atau placeholder), tanggal }
 * @returns {{ content: object[], total: number }}
 */
export const isiRincianBiayaPdf = (detail, logo, penandatangan = {}) => {
  dayjs.locale('id');
  const baris = kumpulkanBaris(detail);
  const total = baris.reduce((a, b) => a + b.jumlah, 0);
  const rb = detail?.realisasi_biaya || [];
  const periode = rb.length ? periodeText({ rill_wb: rb[0].rill_wb, rill_wt: rb[rb.length - 1].rill_wt }) : '';
  const kecil = { fontSize: 8.5 };
  const sel = (text, extra = {}) => ({ text, margin: [2, 2, 2, 2], ...extra });

  // kotak nomor dokumen formulir (kanan atas)
  const meta = [
    ['No. Dokumen', 'FPR-KEU-PEMA-06-02'],
    ['Revisi', '0'],
    ['Tanggal Berlaku', '09/09/2024'],
    ['Halaman', '1 dari 1'],
  ];
  const kotakMeta = {
    table: { widths: [74, 8, 120], body: meta.map(([k, v]) => [{ text: k, ...kecil, margin: [2, 1, 2, 1] }, { text: ':', ...kecil, alignment: 'center', margin: [0, 1, 0, 1] }, { text: v, ...kecil, margin: [2, 1, 2, 1] }]) },
    layout: { hLineWidth: () => 0.6, vLineWidth: () => 0.6 },
  };

  // tabel rincian: nomor dan uraian satu kelompok digabung (rowSpan)
  const kepala = ['No', 'Uraian', 'Tanggal', 'Sarana Pembayaran ST', 'Pembelian Sarana ST', 'Quantity', '%', '@', 'Jumlah', 'Dibayar Oleh'].map((t) => sel(t, { bold: true, alignment: 'center', ...kecil }));
  const isi = [];
  const posisi = []; // indeks baris tabel untuk tiap baris data (baris keterangan menggeser indeks)
  baris.forEach((b, n) => {
    posisi[n] = isi.length;
    const noUraian = b.awalKelompok ? [sel(String(b.no), { alignment: 'center', ...kecil }), sel(b.uraian, { alignment: 'center', ...kecil })] : [{}, {}];
    isi.push([
      ...noUraian,
      sel(b.tanggal, { alignment: 'center', ...kecil }),
      sel(b.sarana, { alignment: 'center', ...kecil }),
      sel(b.pembelian, { alignment: 'center', ...kecil }),
      sel(qty(b.qty), { alignment: 'center', ...kecil }),
      sel(persen(b.persen), { alignment: 'center', ...kecil }),
      sel(angka(b.tarif), { alignment: 'right', ...kecil }),
      sel(angka(b.jumlah), { alignment: 'right', ...kecil }),
      sel(b.dibayar, { alignment: 'center', ...kecil }),
    ]);
    // biaya yang melebihi batas (hotel, transport lokal): baris keterangan di bawahnya, "Diinput Rp ..., melebihi rate ...; dibayar sesuai rate"
    if (b.catatan) {
      isi.push([
        sel(`${b.uraian}: ${b.catatan}`, { colSpan: 10, italics: true, color: '#8A5200', fontSize: 8, margin: [4, 2, 2, 3] }),
        ...Array.from({ length: 9 }, () => ({})),
      ]);
    }
  });
  // pdfmake butuh rowSpan di baris pertama kelompok: tetapkan setelah panjang kelompok diketahui
  let k = 0;
  while (k < baris.length) {
    let j = k;
    while (j + 1 < baris.length && !baris[j + 1].awalKelompok) j += 1;
    if (j > k) {
      isi[posisi[k]][0].rowSpan = j - k + 1;
      isi[posisi[k]][1].rowSpan = j - k + 1;
    }
    k = j + 1;
  }
  if (isi.length === 0) isi.push(Array.from({ length: 10 }, () => sel('-', { alignment: 'center', ...kecil })));
  const barisTotal = [sel('Total Jumlah', { bold: true, alignment: 'center', colSpan: 8, ...kecil }), {}, {}, {}, {}, {}, {}, {}, sel(angka(total), { bold: true, alignment: 'right', ...kecil }), sel('')];

  const content = [
    { columns: [{ image: logo, width: 150 }, { width: '*', text: '' }, { width: 206, stack: [{ text: '', margin: [0, 6, 0, 0] }, kotakMeta] }], margin: [0, 0, 0, 8] },
    {
      table: { widths: ['*'], body: [[{ text: 'DAFTAR RINCIAN BIAYA AKTUAL PERJALANAN DINAS', bold: true, alignment: 'center', color: '#FFFFFF', fillColor: BIRU, margin: [0, 6, 0, 6], fontSize: 10.5 }]] },
      layout: 'noBorders',
      margin: [0, 0, 0, 8],
    },
    {
      columns: [
        { width: '*', text: '' },
        {
          width: 300,
          table: {
            widths: [80, 8, '*'],
            body: [
              ['Nama', detail?.nama],
              ['Jabatan', detail?.jabatan],
              ['No Surat Tugas', detail?.nomor_sppd],
            ].map(([a, b]) => [{ text: a, bold: true, ...kecil, fontSize: 9.5 }, { text: ':', bold: true, fontSize: 9.5 }, { text: b || '', bold: true, fontSize: 9.5 }]),
          },
          layout: 'noBorders',
        },
      ],
      margin: [0, 0, 0, 4],
    },
    { text: `Tanggal Pelaksanaan SPPD${periode ? ` (${periode})` : ''}`, bold: true, fontSize: 9.5, margin: [0, 0, 0, 4] },
    {
      table: { headerRows: 1, widths: [22, 92, 110, 88, 100, 40, 36, 62, 70, '*'], body: [kepala, ...isi, barisTotal] },
      layout: { hLineWidth: () => GARIS, vLineWidth: () => GARIS },
    },
    // SPPD luar negeri: perhitungan USD -> rupiah dengan kurs BI
    ...kursPdf(detail),
    {
      // hanya tanda tangan verifikasi realisasi: tanggal, kode QR TTE (placeholder bila belum disetujui), nama dan jabatan
      unbreakable: true,
      margin: [0, 8, 0, 0],
      columns: [
        { width: '*', text: '' },
        {
          width: 230,
          stack: [
            { text: `Banda Aceh, ${dayjs(penandatangan.tanggal || undefined).format('DD MMMM YYYY')}`, fontSize: 9.5 },
            { text: 'Diverifikasi Oleh,', margin: [0, 0, 0, 4], fontSize: 9.5 },
            ...(penandatangan.qrVerifikasi ? [{ image: penandatangan.qrVerifikasi, width: 52, margin: [0, 0, 0, 3] }] : [{ text: ' ', margin: [0, 0, 0, 56] }]),
            { text: penandatangan.verifikasi?.nama || ' ', bold: true, fontSize: 9.5 },
            { text: penandatangan.verifikasi?.jabatan || ' ', fontSize: 9.5 },
          ],
        },
      ],
    },
  ];

  return { content, total };
};

export const docRincianBiayaPdf = (detail, logo, penandatangan, lampiranContent = []) => ({
  pageSize: 'A4',
  pageOrientation: 'landscape',
  pageMargins: [28, 18, 28, 26],
  defaultStyle: { font: 'Archivo', fontSize: 9.5, color: '#000' },
  info: { title: 'Daftar Rincian Biaya Aktual Perjalanan Dinas', subject: detail?.nomor_sppd },
  content: [...isiRincianBiayaPdf(detail, logo, penandatangan).content, ...lampiranContent],
  footer: (halaman, jumlah) => ({ text: `${halaman} / ${jumlah}`, alignment: 'center', fontSize: 8, color: '#777777', margin: [0, 10, 0, 0] }),
});
