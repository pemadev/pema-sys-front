import dayjs from 'dayjs';
import 'dayjs/locale/id';

// Baris "Daftar Rincian Biaya Aktual Perjalanan Dinas" per tujuan, mengikuti format formulir keuangan (FPR-KEU-PEMA-06-02):
//   No | Uraian | Tanggal | Sarana Pembayaran ST | Pembelian Sarana ST | Quantity | % | @ | Jumlah | Dibayar Oleh
// Sumber data: satu baris realisasi_biaya (r) dan tujuan SPPD yang sama (t). Jumlah semua baris = jumlah_rill, dengan hotel 30% (bila ada)
// menggantikan hotel riil (hotel tidak dibayar 100% melainkan 30% dari standar biaya).

export const NOMOR_FORMULIR = { nomor: 'FPR-KEU-PEMA-06-02', revisi: '0', berlaku: '09/09/2024' };

const fmt = (d) => dayjs(d).format('DD/MM/YYYY');
const angka = (v) => Number(v) || 0;
const rp = (n) => `Rp ${Math.round(n).toLocaleString('id-ID')}`;
const sama = (a, b) => Math.abs(a - b) < 1e-6; // pecahan hari

const SARANA_TIKET = { 1: 'Vendor (divisi umum)', 2: 'Admin / mandiri', 0: '-' };
const SARANA_TRANSPORT = { vendor: 'Vendor', kantor: 'Kendaraan kantor', mandiri: 'Admin / mandiri' };

// pilihan admin pada pengajuan: PEMA, Sharing, atau Sponsor (+ rujukan ST yang di-sharing bila ada)
export const dibayarOleh = (r, t) => {
  const sumber = String(t?.sumber_biaya || r?.sumber_biaya || '').trim();
  const nama = !sumber || sumber.toUpperCase() === 'PEMA' ? 'PT. PEMA' : sumber;

  return t?.share_label ? `${nama} (sharing: ${t.share_label})` : nama;
};

// uang makan / uang saku per tanggal: hari berangkat (porsi jam berangkat), hari penuh, hari tiba (porsi jam tiba)
const barisHarian = (uraian, total, r) => {
  const wb = dayjs(r?.rill_wb);
  const wt = dayjs(r?.rill_wt);
  const fb = Number(r?.rate_wb);
  const ft = Number(r?.rate_wt);
  const jumlah = angka(total);
  if (!wb.isValid() || !wt.isValid() || Number.isNaN(fb) || Number.isNaN(ft)) return [{ uraian, tanggal: '-', qty: 1, persen: 1, tarif: jumlah, jumlah }];
  const selisih = wt.startOf('day').diff(wb.startOf('day'), 'day');
  const hari = selisih === 0 ? fb + ft - 1 : selisih - 1 + fb + ft;
  if (!(hari > 0)) return [{ uraian, tanggal: fmt(wb), qty: 1, persen: 1, tarif: jumlah, jumlah }];
  const tarif = jumlah / hari; // tarif per hari penuh
  const baris = [];
  if (selisih === 0) {
    baris.push({ uraian, tanggal: fmt(wb), qty: 1, persen: hari, tarif, jumlah: tarif * hari });

    return baris;
  }
  baris.push({ uraian, tanggal: fmt(wb), qty: 1, persen: fb, tarif, jumlah: tarif * fb });
  // hari tiba penuh digabung dengan hari-hari penuh sebelumnya
  const penuh = selisih - 1 + (sama(ft, 1) ? 1 : 0);
  if (penuh > 0) {
    const awal = wb.add(1, 'day');
    const akhir = sama(ft, 1) ? wt : wt.subtract(1, 'day');
    baris.push({ uraian, tanggal: penuh === 1 ? fmt(awal) : `${fmt(awal)} sd ${fmt(akhir)}`, qty: penuh, persen: 1, tarif, jumlah: tarif * penuh });
  }
  if (!sama(ft, 1)) baris.push({ uraian, tanggal: fmt(wt), qty: 1, persen: ft, tarif, jumlah: tarif * ft });

  return baris;
};

/**
 * @param r  baris realisasi_biaya (rill_*, fix_*, p_*, rate_wb / rate_wt, rincian, hotel30*, sumber_biaya)
 * @param t  tujuan SPPD yang sama (perlu_tiket, transport_lokal, tigapuluh.rentang), boleh kosong
 * @returns {{ baris: object[], total: number }}  baris: { no, uraian, tanggal, sarana, pembelian, qty, persen (pecahan), tarif, jumlah, dibayar }
 */
export const susunRincianAktual = (r, t, tiketUmum = []) => {
  const dibayar = dibayarOleh(r, t);
  const hasil = [];
  const tambah = (no, b) => hasil.push({ no, sarana: '', pembelian: '', dibayar, ...b });
  let no = 0;

  // keterangan berkas yang diunggah per jenis (mis. nama maskapai pada tiket); kosong bila tidak ada
  const ketBerkas = (kode) => [...new Set((r?.rincian?.[kode] || []).map((x) => String(x.keterangan || '').trim()).filter(Boolean))].join(' / ');

  // tiket: baris dari rincian yang diunggah admin; atau dari tiket yang diunggah divisi umum bila jumlahnya cocok dengan total tiket;
  // keterangan tiket yang diunggah menjadi "Pembelian sarana". Jumlah semua baris selalu sama dengan total tiket realisasi.
  const tiket = (r?.rincian?.tiket || []).filter((x) => angka(x.jumlah) > 0);
  const umum = (tiketUmum || []).filter((x) => angka(x.harga) > 0);
  const saranaTiket = SARANA_TIKET[t?.perlu_tiket] ?? '-';
  const totalTiket = angka(r?.rill_tiket);
  no += 1;
  if (tiket.length && sama(tiket.reduce((a, x) => a + angka(x.jumlah), 0), totalTiket)) {
    tiket.forEach((x) => tambah(no, { uraian: 'Tiket', tanggal: '-', sarana: saranaTiket, pembelian: String(x.keterangan || '').trim(), qty: 1, persen: 1, tarif: angka(x.jumlah), jumlah: angka(x.jumlah) }));
  } else if (umum.length && sama(umum.reduce((a, x) => a + angka(x.harga), 0), totalTiket)) {
    umum.forEach((x) => tambah(no, { uraian: `Tiket ${x.arah === 'pulang' ? 'Pulang' : 'Pergi'}`, tanggal: '-', sarana: saranaTiket, pembelian: String(x.keterangan || '').trim(), qty: 1, persen: 1, tarif: angka(x.harga), jumlah: angka(x.harga) }));
  } else {
    tambah(no, { uraian: 'Tiket', tanggal: '-', sarana: saranaTiket, pembelian: [...new Set([...tiket.map((x) => x.keterangan), ...umum.map((x) => x.keterangan)].map((x) => String(x || '').trim()).filter(Boolean))].join(' / '), qty: totalTiket > 0 ? 1 : 0, persen: 1, tarif: totalTiket, jumlah: totalTiket });
  }

  // penginapan: hotel 30% (rentang klaim, 30% dari standar biaya per malam) menggantikan hotel riil
  no += 1;
  if (r?.hotel30 !== undefined && r?.hotel30 !== null) {
    const rentang = (t?.tigapuluh?.rentang?.length ? t.tigapuluh.rentang : null) || [];
    if (rentang.length) {
      rentang.forEach((g) => {
        const malam = Math.max(0, dayjs(g.selesai).diff(dayjs(g.mulai), 'day'));
        tambah(no, { uraian: 'Penginapan', tanggal: malam > 1 ? `${fmt(g.mulai)} sd ${fmt(dayjs(g.selesai).subtract(1, 'day'))}` : fmt(g.mulai), sarana: 'Pelaksana SPPD', pembelian: '30% dari Standar Biaya', qty: malam, persen: 0.3, tarif: angka(r.hotel30_rate), jumlah: 0.3 * angka(r.hotel30_rate) * malam });
      });
    } else {
      tambah(no, { uraian: 'Penginapan', tanggal: '-', sarana: 'Pelaksana SPPD', pembelian: '30% dari Standar Biaya', qty: angka(r.hotel30_malam), persen: 0.3, tarif: angka(r.hotel30_rate), jumlah: angka(r.hotel30) });
    }
  } else {
    // hotel dari input realisasi: yang dibayar paling banyak rate hotel x malam (bayar_hotel); nilai input tetap ditampilkan pada catatan
    const input = angka(r?.rill_hotel);
    const bayar = r?.bayar_hotel !== undefined && r?.bayar_hotel !== null ? angka(r.bayar_hotel) : input;
    const lebih = bayar + 0.5 < input;
    const malam = angka(r?.malam_hotel);
    tambah(no, {
      uraian: 'Penginapan',
      tanggal: '-',
      sarana: t?.hotel_oleh === 'admin' ? 'Admin' : 'Pelaksana SPPD',
      pembelian: ketBerkas('hotel'),
      qty: lebih ? malam : bayar > 0 ? 1 : 0,
      persen: angka(r?.p_hotel) / 100 || 1,
      tarif: lebih ? angka(r.rate_hotel) : bayar,
      jumlah: bayar,
      catatan: lebih ? `Diinput ${rp(input)}, melebihi rate ${rp(angka(r.rate_hotel))} × ${malam} malam; dibayar sesuai rate` : '',
      diinput: lebih ? input : null,
    });
  }

  // transportasi lokal, BBM, transportasi umum: hanya bila ada nilainya (transportasi lokal juga bila memakai vendor / kendaraan kantor)
  const transportLokal = t?.transport_lokal || 'mandiri';
  // transport lokal dari input realisasi: dibayar paling banyak rate x hari riil x porsi (bayar_t_lokal dari view realisasi_biaya)
  const inputTl = angka(r?.fix_tr);
  const bayarTl = r?.bayar_t_lokal !== undefined && r?.bayar_t_lokal !== null ? angka(r.bayar_t_lokal) : inputTl;
  const lebihTl = bayarTl + 0.5 < inputTl;
  // vendor atau kendaraan kantor (pilihan admin): transportasi lokal tidak dihitung di realisasi, jadi tidak ada barisnya
  if (transportLokal === 'mandiri' && inputTl > 0) {
    no += 1;
    const hariTl = angka(r?.rate_hari);
    const porsiTl = angka(r?.p_tl) / 100 || 1;
    const rateTl = hariTl > 0 && porsiTl > 0 ? angka(r?.batas_t_lokal) / (hariTl * porsiTl) : 0;
    tambah(no, {
      uraian: 'Transportasi Lokal',
      tanggal: '-',
      sarana: SARANA_TRANSPORT[transportLokal] || '-',
      pembelian: ketBerkas('t_lokal'),
      qty: lebihTl ? Number(hariTl.toFixed(2)) : bayarTl > 0 ? 1 : 0,
      persen: porsiTl,
      tarif: lebihTl ? rateTl : bayarTl,
      jumlah: bayarTl,
      catatan: lebihTl ? `Diinput ${rp(inputTl)}, melebihi rate ${rp(rateTl)} × ${String(Number(hariTl.toFixed(2))).replace('.', ',')} hari; dibayar sesuai rate` : '',
      diinput: lebihTl ? inputTl : null,
    });
  }
  if (angka(r?.rill_bbm) > 0) {
    no += 1;
    tambah(no, { uraian: 'Uang BBM', tanggal: '-', sarana: 'Pelaksana SPPD', pembelian: ketBerkas('bbm'), qty: 1, persen: 1, tarif: angka(r.rill_bbm), jumlah: angka(r.rill_bbm) });
  }
  if (angka(r?.rill_t_umum) > 0) {
    no += 1;
    tambah(no, { uraian: 'Transportasi Umum', tanggal: '-', sarana: 'Pelaksana SPPD', pembelian: ketBerkas('t_umum'), qty: 1, persen: 1, tarif: angka(r.rill_t_umum), jumlah: angka(r.rill_t_umum) });
  }

  // uang saku lalu uang makan, masing-masing per tanggal
  [['Uang Saku', r?.fix_us], ['Uang Makan', r?.fix_um]].forEach(([nama, total]) => {
    no += 1;
    barisHarian(nama, total, r).forEach((b) => tambah(no, { sarana: 'Pelaksana SPPD', ...b }));
  });

  return { baris: hasil, total: hasil.reduce((a, b) => a + b.jumlah, 0) };
};

// "21 September - 02 Oktober 2026" dari waktu berangkat dan tiba riil
export const periodeText = (r) => {
  const a = dayjs(r?.rill_wb);
  const b = dayjs(r?.rill_wt);
  if (!a.isValid() || !b.isValid()) return '';
  const bulan = (d) => d.locale('id').format('MMMM');

  return a.isSame(b, 'day') ? a.locale('id').format('DD MMMM YYYY') : a.isSame(b, 'year') ? `${a.format('DD')} ${bulan(a)} - ${b.format('DD')} ${bulan(b)} ${b.format('YYYY')}` : `${a.locale('id').format('DD MMMM YYYY')} - ${b.locale('id').format('DD MMMM YYYY')}`;
};

// nama pada kolom "Sarana Pembayaran ST": VENDOR dan ADMIN dipakai rumus SUMIF di lembar DRBPD
export const normalSarana = (s) => {
  const t = String(s || '');
  if (/vendor/i.test(t)) return 'VENDOR';
  if (/admin/i.test(t)) return 'ADMIN';

  return t === '-' ? '' : t;
};

// baris tabel rincian dari data realisasi per tujuan; nomor berlanjut lintas tujuan
export const kumpulkanBaris = (detail) => {
  const tujuan = detail?.tujuan_sppd || [];
  const rb = detail?.realisasi_biaya || [];
  const hasil = [];
  let no = 0;
  let kunciTerakhir = null;
  rb.forEach((r, i) => {
    const tj = tujuan.find((t) => t.id === r.id_tujuan);
    const tiketUmum = (detail?.proses_tiket || []).filter((x) => String(x.id_tujuan) === String(r.id_tujuan));
    susunRincianAktual(r, tj, tiketUmum).baris.forEach((b) => {
      const kunci = `${i}:${b.no}`;
      const baru = kunci !== kunciTerakhir;
      if (baru) no += 1;
      kunciTerakhir = kunci;
      hasil.push({
        no,
        awalKelompok: baru,
        uraian: rb.length > 1 ? `${b.uraian} - ${r.detail_tujuan}` : b.uraian,
        tanggal: b.tanggal === '-' ? '' : b.tanggal,
        sarana: normalSarana(b.sarana),
        pembelian: b.pembelian || '',
        catatan: b.catatan || '',
        qty: b.qty,
        persen: b.persen,
        tarif: b.tarif,
        jumlah: b.jumlah,
        dibayar: b.dibayar,
      });
    });
  });

  return hasil;
};
