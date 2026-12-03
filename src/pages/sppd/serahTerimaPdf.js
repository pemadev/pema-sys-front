import dayjs from 'dayjs';
import 'dayjs/locale/id';

// "Serah Terima Dokumen SPPD dari Divisi Administrasi ke Divisi Keuangan" (halaman pertama saat admin mencetak dokumen lengkap).
// Format mengikuti lembar yang dipakai selama ini: tabel 9 bukti pendukung (Ada / Tdk Ada / Keterangan), lalu penyerah dan penerima.

const centang = () => ({
  canvas: [{ type: 'polyline', lineWidth: 1.4, closePath: false, points: [{ x: 0, y: 5 }, { x: 4, y: 9 }, { x: 11, y: 0 }] }],
  margin: [0, 3, 0, 1],
  alignment: 'center',
});

const adaBerkas = (daftar, jenis) => (daftar || []).some((x) => (x.rincian?.[jenis] || []).some((b) => b.bukti));

/**
 * Baris tabel dari data SPPD: [{ nama, ada, keterangan }]. Status Ada mengikuti berkas yang benar-benar ada pada SPPD;
 * keterangan terisi otomatis (mis. tiket tidak diperlukan, hotel 30%) dan dapat diedit pengguna sebelum dicetak.
 */
export const barisSerahTerima = (detail) => {
  const tujuan = detail?.tujuan_sppd || [];
  const rb = detail?.realisasi_biaya || [];
  const extend = (detail?.ekstend || []).filter((x) => x.status_approval !== 'dibatalkan');
  const adaUndangan = tujuan.some((t) => t.file_undangan && t.file_undangan !== '-');
  const adaTiket = adaBerkas(rb, 'tiket') || adaBerkas(rb, 'etiket') || adaBerkas(rb, 'boarding') || adaBerkas(rb, 'bbm') || (detail?.proses_tiket || []).some((x) => x.file);
  const adaHotel = adaBerkas(rb, 'hotel');
  const pengesahan = rb.length > 0 && rb.every((r) => (r.rincian?.pengesahan || []).some((b) => b.bukti));

  // keterangan tiket: tidak perlu tiket / kendaraan kantor
  const ketTiket = [];
  if (tujuan.length > 0 && tujuan.every((t) => Number(t.perlu_tiket) === 0)) ketTiket.push('Tidak memerlukan tiket');
  if (tujuan.some((t) => t.transport_lokal === 'kantor')) ketTiket.push('Menggunakan kendaraan kantor');
  // keterangan hotel: klaim 30% (lengkap dengan malam), hotel dipesan admin, atau tidak menginap
  const malam30 = tujuan.reduce((a, t) => {
    if (!t.tigapuluh) return a;
    const rentang = t.tigapuluh.rentang?.length ? t.tigapuluh.rentang : [{ mulai: t.tigapuluh.mulai, selesai: t.tigapuluh.selesai }];

    return a + rentang.reduce((b, g) => b + Math.max(0, dayjs(g.selesai).diff(dayjs(g.mulai), 'day') || 0), 0);
  }, 0);
  const ketHotel = [];
  if (tujuan.some((t) => t.tigapuluh)) ketHotel.push(`Hotel 30%${malam30 > 0 ? ` (${malam30} malam)` : ''}`);
  if (tujuan.some((t) => t.hotel_oleh === 'admin')) ketHotel.push('Dipesan admin');
  if (tujuan.some((t) => t.hotel_oleh === 'tidak')) ketHotel.push('Tidak menginap');

  return [
    { nama: 'Undangan', ada: adaUndangan, keterangan: '' },
    { nama: 'Surat Tugas', ada: true, keterangan: '' },
    { nama: 'SPPD', ada: true, keterangan: '' },
    { nama: 'Pengesahan Pejabat yg dikunjungi', ada: pengesahan, keterangan: '' },
    { nama: 'Tiket/Boarding Pass', ada: adaTiket, keterangan: ketTiket.join('; ') },
    { nama: 'Kuitansi Hotel', ada: adaHotel, keterangan: ketHotel.join('; ') },
    { nama: 'Hasil rapat (Notulensi)/Foto', ada: !!detail?.realisasi?.doc_file, keterangan: '' },
    { nama: 'Surat Penambahan Hari', ada: extend.length > 0, keterangan: extend.length > 1 ? `${extend.length} kali extend` : '' },
    { nama: 'Surat Pernyataan Rill', ada: adaBerkas(rb, 'pernyataan'), keterangan: '' },
  ];
};

/**
 * @param detail  detail SPPD (nomor_sppd, nama)
 * @param baris  [{ nama, ada, keterangan }] (boleh sudah diedit)
 * @param penyerah  { nama, jabatan }   penerima  { nama, jabatan }
 */
export const docSerahTerima = ({ detail, baris, penyerah, penerima }) => {
  dayjs.locale('id');
  const sel = (text, extra = {}) => ({ text, margin: [3, 2, 3, 2], ...extra });
  const tabel = [
    [
      sel('No', { bold: true, alignment: 'center', rowSpan: 2, margin: [0, 10, 0, 0] }),
      sel('Bukti Pendukung', { bold: true, alignment: 'center', rowSpan: 2, margin: [0, 10, 0, 0] }),
      sel('Status', { bold: true, alignment: 'center', colSpan: 2 }),
      {},
      sel('Keterangan', { bold: true, alignment: 'center', rowSpan: 2, margin: [0, 10, 0, 0] }),
    ],
    [{}, {}, sel('Ada', { bold: true, alignment: 'center' }), sel('Tdk Ada', { bold: true, alignment: 'center', fontSize: 9 }), {}],
    ...baris.map((b, i) => [sel(String(i + 1), { alignment: 'center' }), sel(b.nama), b.ada ? centang() : '', b.ada ? '' : centang(), sel(b.keterangan || '', { fontSize: 9 })]),
  ];

  return {
    pageSize: 'A4',
    pageMargins: [56, 56, 56, 56],
    defaultStyle: { font: 'Archivo', fontSize: 10, color: '#000' },
    info: { title: 'Serah Terima Dokumen SPPD', subject: detail?.nomor_sppd },
    content: [
      { text: ['SERAH TERIMA DOKUMEN', '\n', 'SPPD DARI DIVISI ADMINISTRASI KE DIVISI KEUANGAN'], bold: true, alignment: 'center', margin: [0, 0, 0, 18], lineHeight: 1.25 },
      { text: `Rincian Bukti Pendukung SPPD ${detail?.nomor_sppd || ''} An. ${detail?.nama || ''}`, bold: true, margin: [0, 0, 0, 6] },
      { table: { headerRows: 2, widths: [24, '*', 36, 44, 150], body: tabel }, layout: { hLineWidth: () => 0.9, vLineWidth: () => 0.9 } },
      {
        unbreakable: true,
        margin: [0, 34, 0, 0],
        stack: [
          { text: 'Penyerah Bukti SPPD', margin: [0, 0, 0, 14] },
          {
            columns: [
              {
                width: '*',
                stack: [
                  { text: `Banda Aceh, ${dayjs().format('D MMMM YYYY')}` },
                  { text: 'Yang Menyerahkan,', margin: [0, 0, 0, 58] },
                  { text: penyerah?.nama || ' ', bold: true, decoration: 'underline' },
                  { text: penyerah?.jabatan || ' ' },
                ],
              },
              {
                width: 190,
                stack: [
                  { text: ' ' },
                  { text: 'Yang menerima,', margin: [0, 0, 0, 58] },
                  { text: penerima?.nama || ' ', bold: true, decoration: 'underline' },
                  { text: penerima?.jabatan || ' ' },
                ],
              },
            ],
          },
        ],
      },
    ],
  };
};
