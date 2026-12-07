import dayjs from 'dayjs';

// Blok "Perhitungan Kurs BI" untuk dokumen Pengajuan Biaya dan R Biaya pada SPPD luar negeri.
// Sumber: tujuan_sppd[].rincian_uang_muka.luar_negeri dari backend (negara, tarif USD per hari, total USD, kurs tengah BI).
// Kurs "final" = tanggal terakhir yang diset Keuangan pada voucher; selain itu kurs hari ini / kurs tersimpan terakhir (perkiraan).

const f = (n, d = 2) => Number(n || 0).toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
/** hari berbobot (mis. 2,4) tanpa nol berlebih */
export const hariTeks = (n) => Number(n || 0).toLocaleString('id-ID', { maximumFractionDigits: 2 });
const pct = (r) => `${Math.round((Number(r) || 0) * 100)}%`;
const tgl = (t) => (t ? dayjs(t).format('DD/MM/YYYY') : '-');

/** daftar tujuan luar negeri beserta hitungannya: [{ tujuan, negara, benua, tarifUsd, hari, usd, kurs, rupiah }] */
export const daftarKursLuarNegeri = (detail) =>
  (detail?.tujuan_sppd || [])
    .filter((t) => t.rincian_uang_muka?.luar_negeri)
    .map((t) => {
      const ln = t.rincian_uang_muka.luar_negeri;

      return { tujuan: t.detail_tujuan, negara: ln.negara, benua: ln.benua, tarifUsd: Number(ln.tarif_usd) || 0, hari: Number(ln.hari) || 0, rateBerangkat: Number(ln.rate_berangkat) || 0, rateTiba: Number(ln.rate_tiba) || 0, usd: Number(ln.usd_total) || 0, kurs: ln.kurs || null, rupiah: Number(ln.rupiah) || 0, rupiahLain: Number(ln.rupiah_lain) || 0 };
    });

const KETERANGAN_BELUM = 'Belum ada rate yang diverifikasi oleh tim keuangan';

/** keterangan sumber kurs: kurs voucher yang diset Keuangan, atau belum ada rate terverifikasi */
export const keteranganKurs = (kurs) => (kurs ? `Kurs BI tanggal ${tgl(kurs.tanggal_kurs)} (sesuai voucher tanggal ${tgl(kurs.tanggal)}, diverifikasi tim keuangan)` : `${KETERANGAN_BELUM}; ditampilkan dalam dolar`);

/** baris tabel [label, nilai] perhitungan satu tujuan */
const barisHitungan = (x) => [
  ['Negara tujuan', `${x.negara} (${x.benua})`],
  ['Uang harian', `USD ${f(x.tarifUsd)} x ${hariTeks(x.hari)} hari = USD ${f(x.usd)}`],
  ...(x.rateBerangkat || x.rateTiba ? [['Persentase hari', `Hari berangkat ${pct(x.rateBerangkat)}, hari tiba ${pct(x.rateTiba)} (sesuai jam berangkat / tiba)`]] : []),
  ['Kurs jual BI', x.kurs ? `Rp ${f(x.kurs.jual)}` : '-'],
  ['Kurs beli BI', x.kurs ? `Rp ${f(x.kurs.beli)}` : '-'],
  ['Kurs tengah ((jual + beli) / 2)', x.kurs ? `Rp ${f(x.kurs.tengah)}` : '-'],
  ['Keterangan kurs', keteranganKurs(x.kurs)],
  ['Uang muka (uang harian)', x.kurs ? `USD ${f(x.usd)} x kurs tengah = Rp ${f(x.rupiah, 0)}` : `USD ${f(x.usd)}`],
  ...(x.rupiahLain > 0 ? [['Hotel (rate luar provinsi)', `Rp ${f(x.rupiahLain, 0)}`]] : []),
];

// ---- tampilan dolar di Pengajuan Biaya selama Keuangan belum menentukan tanggal voucher (kurs belum diverifikasi)
const belumVerifikasi = (t) => {
  const ln = t?.rincian_uang_muka?.luar_negeri;

  return !!ln && !ln.kurs;
};

/** nilai komponen: uang harian luar negeri yang belum berkurs tampil dalam dolar; selain itu rupiah */
export const teksKomponen = (t, k, bidang, rupiah) => (belumVerifikasi(t) && k.kode === 'uang_harian' ? `USD ${f(k.usd)}` : rupiah(k[bidang]));

/** total perkiraan/uang muka satu tujuan: dolar bila luar negeri belum berkurs */
export const teksTotalTujuan = (t, nilai, rupiah) => {
  if (!belumVerifikasi(t)) return rupiah(nilai);
  const ln = t.rincian_uang_muka.luar_negeri;

  return Number(ln.rupiah_lain) > 0 ? `${rupiah(ln.rupiah_lain)} + USD ${f(ln.usd_total)}` : `USD ${f(ln.usd_total)}`;
};

/** total keseluruhan: rupiah, ditambah " + USD n" untuk tujuan luar negeri yang belum berkurs (hanya USD bila rupiahnya nol) */
export const gabungUang = (detail, nilaiRupiah, rupiah) => {
  const usd = (detail?.tujuan_sppd || []).filter(belumVerifikasi).reduce((a, t) => a + (Number(t.rincian_uang_muka.luar_negeri.usd_total) || 0), 0);
  if (usd <= 0) return rupiah(nilaiRupiah);

  return Number(nilaiRupiah) > 0 ? `${rupiah(nilaiRupiah)} + USD ${f(usd)}` : `USD ${f(usd)}`;
};

/** rincian luar negeri satu tujuan untuk lembar persetujuan: { negara, benua, tarifUsd, hari, usd, kurs } atau null (dalam negeri) */
export const rincianLuarNegeri = (t) => {
  const ln = t?.rincian_uang_muka?.luar_negeri;

  return ln ? { negara: ln.negara, benua: ln.benua, tarifUsd: Number(ln.tarif_usd) || 0, hari: Number(ln.hari) || 0, rateBerangkat: Number(ln.rate_berangkat) || 0, rateTiba: Number(ln.rate_tiba) || 0, usd: Number(ln.usd_total) || 0, kurs: ln.kurs || null } : null;
};

/** nilai hotel tujuan luar negeri (rate luar provinsi, rupiah) untuk lembar persetujuan; mengikuti pilihan hotel admin / tidak menginap */
export const teksHotelLn = (t, rupiah) => {
  const h = (t?.rincian_uang_muka?.komponen || []).find((k) => k.kode === 'hotel');
  if (!h) return '-';
  if (t.hotel_oleh === 'tidak') return 'Tidak menginap';
  if (t.hotel_oleh === 'admin') return `${rupiah(h.dasar)} (dipesan admin, tidak masuk uang muka)`;
  if (!(Number(h.dasar) > 0)) return `Sharing${t.share_label ? ` SPPD ${t.share_label}` : ''}`;

  return rupiah(h.jumlah);
};

/** ada tujuan luar negeri yang kursnya belum ditentukan Keuangan */
export const adaLuarNegeriBelumKurs = (detail) => (detail?.tujuan_sppd || []).some(belumVerifikasi);

/** catatan di lembar persetujuan: uang muka luar negeri tampil dalam dolar, kurs dihitung Keuangan saat penyajian uang muka */
export const CATATAN_KURS_PERSETUJUAN = 'Perjalanan luar negeri: uang muka ditampilkan dalam dolar (USD). Kurs BI dihitung nanti saat penyajian uang muka oleh tim keuangan.';

/** teks USD untuk tampilan ringkas, mis. "USD 2.015,00" */
export const teksUsd = (n) => `USD ${f(n)}`;

/** catatan kaki HTML bila ada tujuan luar negeri yang belum berkurs */
export const catatanBelumVerifikasiHtml = (detail) => ((detail?.tujuan_sppd || []).some(belumVerifikasi) ? `<p style="font-size:10px">USD: ${KETERANGAN_BELUM}. Rupiah dihitung saat Keuangan mengunduh voucher, dengan kurs tengah BI pada tanggal voucher.</p>` : '');

/** HTML (untuk html-to-pdfmake pada dokumen Pengajuan Biaya) satu tujuan; kosong bila bukan luar negeri */
export const kursHtml = (tujuan) => {
  const ln = tujuan?.rincian_uang_muka?.luar_negeri;
  if (!ln) return '';
  const x = daftarKursLuarNegeri({ tujuan_sppd: [tujuan] })[0];
  const td = 'margin-bottom:4px; margin-top:3px; border-right:none;border-left:none';

  return `<p style="margin-top:8"><strong>Perhitungan Kurs BI - Uang Muka Luar Negeri</strong></p>
      <table cellspacing="0" width="100%" style="margin-top:4">
        <tbody>
        ${barisHitungan(x)
          .map(([k, v]) => `<tr><td style="width:40%;${td}">${k}</td><td style="width:60%;${td}">: ${v}</td></tr>`)
          .join('')}
        </tbody>
      </table>`;
};

/** konten pdfmake blok perhitungan kurs untuk R Biaya (seluruh tujuan luar negeri); kosong bila tidak ada */
export const kursPdf = (detail) => {
  const daftar = daftarKursLuarNegeri(detail);
  if (daftar.length === 0) return [];
  const kecil = { fontSize: 8.5 };
  const isi = [{ text: 'PERHITUNGAN KURS BI (UANG MUKA LUAR NEGERI)', bold: true, fontSize: 9.5, margin: [0, 10, 0, 4] }];
  daftar.forEach((x) => {
    isi.push({
      unbreakable: true,
      margin: [0, 0, 0, 6],
      table: {
        widths: [150, '*'],
        body: [
          ...(daftar.length > 1 ? [[{ text: x.tujuan || '-', bold: true, colSpan: 2, ...kecil, margin: [2, 2, 2, 2] }, {}]] : []),
          ...barisHitungan(x).map(([k, v]) => [{ text: k, ...kecil, margin: [2, 2, 2, 2] }, { text: v, ...kecil, margin: [2, 2, 2, 2] }]),
        ],
      },
      layout: { hLineWidth: () => 0.5, vLineWidth: () => 0.5 },
    });
  });

  return isi;
};
