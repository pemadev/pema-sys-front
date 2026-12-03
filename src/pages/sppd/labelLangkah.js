// nama jenis langkah approval yang mudah dibaca (nilai asli: type pada verif_steps)
const LABEL_LANGKAH = {
  verifikasi_biaya: 'Verifikasi biaya',
  paraf: 'Paraf',
  sign: 'Tanda tangan',
  pemohon: 'Pemohon hotel 30%',
  approval_hotel: 'Approval hotel 30%',
  extend: 'Extend',
  rill_admin: 'Rill: dibuat oleh',
  rill_pelaksana: 'Rill: pelaksana',
  check_document: 'Cek dokumen',
  verif_document: 'Verifikasi dokumen',
  verif_realisasi: 'Verifikasi realisasi',
};

const labelLangkah = (t) => LABEL_LANGKAH[t] || (/^extend-\d+$/.test(t || '') ? `Extend ${t.slice(7)}` : t || '-');

// versi singkat untuk ruang sempit (mis. di dalam tombol)
const SINGKAT = {
  verifikasi_biaya: 'Biaya',
  paraf: 'Paraf',
  sign: 'TTD',
  pemohon: 'Pemohon',
  approval_hotel: 'Hotel 30%',
  extend: 'Extend',
  rill_admin: 'Rill',
  rill_pelaksana: 'Rill',
  check_document: 'Cek Dok',
  verif_document: 'Verif Dok',
  verif_realisasi: 'Realisasi',
};

export const labelLangkahSingkat = (t) => SINGKAT[t] || (/^extend-\d+$/.test(t || '') ? `Extend ${t.slice(7)}` : t || '-');

// nama lengkap jenis persetujuan untuk lembar persetujuan (tahap yang sedang direview)
const JENIS_PERSETUJUAN = {
  verifikasi_biaya: 'Verifikasi biaya perjalanan',
  paraf: 'Paraf SPPD',
  sign: 'Persetujuan dan tanda tangan SPPD',
  pemohon: 'Permohonan hotel 30%',
  approval_hotel: 'Persetujuan hotel 30%',
  extend: 'Persetujuan penambahan hari (extend)',
  rill_admin: 'Daftar rincian pengeluaran riil (dibuat oleh)',
  rill_pelaksana: 'Tanda tangan daftar rincian pengeluaran riil',
  check_document: 'Pemeriksaan dokumen realisasi',
  verif_document: 'Verifikasi dokumen realisasi',
  verif_realisasi: 'Verifikasi realisasi',
};

export const jenisPersetujuan = (t) => JENIS_PERSETUJUAN[t] || (/^extend-\d+$/.test(t || '') ? `Persetujuan penambahan hari (extend ${t.slice(7)})` : 'Persetujuan SPPD');

export default labelLangkah;

