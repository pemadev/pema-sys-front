import ExcelJS from 'exceljs';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import { kumpulkanBaris, periodeText } from './rincianAktual';
import { terbilang } from './dokumenKeuangan';

// Dokumen Excel "Daftar Rincian Biaya Perjalanan Dinas" (lembar DRBPD + Rincian), dibuat dari berkas templat resmi keuangan
// (public/templates/rincian-biaya-perjalanan-dinas.xlsx, salinan bersih dari "21. Taufik Edi Zulkarnaini.xlsx").
// Templat dimuat apa adanya lalu hanya ISI-nya yang diganti, sehingga desain (logo, huruf, warna, garis, lebar kolom, area cetak) sama persis.
// Hanya jumlah baris rincian yang bisa berubah; bagian di bawah tabel (total, tanda tangan) digeser mengikuti.

const URL_TEMPLAT = `${process.env.PUBLIC_URL || ''}/templates/rincian-biaya-perjalanan-dinas.xlsx`;
const KOLOM = ['B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];
const BARIS_AWAL = 15; // baris rincian pertama pada lembar "Rincian "
const KAPASITAS = 7; // jumlah baris rincian pada templat
const BARIS_AKHIR_LAMA = 34; // baris terakhir yang dipakai templat pada lembar "Rincian "

const klon = (x) => JSON.parse(JSON.stringify(x || {}));
const angka = (v) => Number(v) || 0;
const geser = (rentang, delta) => rentang.replace(/\d+/g, (d) => String(Number(d) + delta));

// "Rincian biaya yang telah dibayarkan (A)": uang muka yang sudah dibayar (termin ber-bukti) per penerima, ditambah tiket divisi umum ke vendor
export const hitungDibayar = (detail) => {
  const h = { vendor: { pergi: 0, pulang: 0, transportasi: 0 }, pelaksana: { saku: 0, transport: 0, makan: 0, hotel: 0 }, admin: { pergi: 0, pulang: 0, hotel: 0 } };
  (detail?.tujuan_sppd || []).forEach((t) => {
    const r = t.rincian_uang_muka;
    if (!r) return;
    const termin = r.termin || [];
    const totalTermin = termin.reduce((a, x) => a + angka(x.jumlah), 0);
    const dibayar = termin.filter((x) => x.bukti && !x.aktual).reduce((a, x) => a + angka(x.jumlah), 0);
    const f = totalTermin > 0 ? dibayar / totalTermin : 0;
    const k = Object.fromEntries((r.komponen || []).map((x) => [x.kode, angka(x.jumlah)]));
    h.pelaksana.saku += angka(k.uang_saku) * f;
    h.pelaksana.transport += (angka(k.transport_lokal) + angka(k.bbm)) * f;
    h.pelaksana.makan += angka(k.uang_makan) * f;
    h.pelaksana.hotel += angka(k.hotel) * f;
    h.admin.hotel += angka(r.hotel_admin) * f;
  });
  (detail?.proses_tiket || []).forEach((x) => {
    if (x.arah === 'pulang') h.vendor.pulang += angka(x.harga);
    else h.vendor.pergi += angka(x.harga);
  });

  return h;
};

/**
 * Mengisi buku kerja templat (sudah dimuat) dengan data satu SPPD.
 * @param wb  ExcelJS.Workbook hasil memuat templat
 * @param detail  detail SPPD (dapi/sppd/pengajuan/{id}): nomor_sppd, nama, jabatan, tujuan_sppd, realisasi_biaya, proses_tiket
 * @param dokumen  data dokumen-keuangan: pencetak, manajer_keuangan, dir_keuangan, dir_utama
 */
export const isiTemplat = (wb, detail, dokumen = {}) => {
  dayjs.locale('id');
  const rc = wb.getWorksheet('Rincian ');
  const dr = wb.getWorksheet('DRBPD');
  const baris = kumpulkanBaris(detail);
  const n = Math.max(baris.length, 1);
  const delta = n - KAPASITAS;
  const akhirItem = BARIS_AWAL + n - 1;
  const barisTotal = BARIS_AWAL + n;
  const total = baris.reduce((a, b) => a + b.jumlah, 0);

  /* ---------- lembar "Rincian ": rekam gaya templat, kosongkan, lalu tulis ulang ---------- */
  const gayaItem = {};
  KOLOM.forEach((c) => {
    gayaItem[c] = klon(rc.getCell(`${c}${BARIS_AWAL}`).style);
  });
  const bawah = [];
  for (let r = BARIS_AWAL + KAPASITAS; r <= BARIS_AKHIR_LAMA; r += 1) {
    bawah.push({
      tinggi: rc.getRow(r).height,
      sel: KOLOM.map((c) => {
        const x = rc.getCell(`${c}${r}`);
        const slave = x.isMerged && x.address !== x.master.address;

        return { c, gaya: klon(x.style), nilai: slave ? null : x.value };
      }),
    });
  }
  const barisMerge = (m) => Number(m.match(/\d+/)[0]);
  const mergeBawah = (rc.model.merges || []).filter((m) => barisMerge(m) >= BARIS_AWAL + KAPASITAS);
  [...(rc.model.merges || [])].filter((m) => barisMerge(m) >= BARIS_AWAL).forEach((m) => rc.unMergeCells(m));

  const batasHapus = Math.max(BARIS_AKHIR_LAMA, BARIS_AKHIR_LAMA + delta) + 1;
  for (let r = BARIS_AWAL; r <= batasHapus; r += 1) {
    const row = rc.getRow(r);
    row.height = undefined;
    ['A', ...KOLOM, 'M'].forEach((c) => {
      const x = rc.getCell(`${c}${r}`);
      x.value = null;
      x.style = {};
    });
  }

  // baris rincian
  baris.forEach((b, i) => {
    const r = BARIS_AWAL + i;
    KOLOM.forEach((c) => {
      rc.getCell(`${c}${r}`).style = klon(gayaItem[c]);
    });
    rc.getCell(`B${r}`).value = b.awalKelompok ? b.no : null;
    rc.getCell(`C${r}`).value = b.awalKelompok ? b.uraian : null;
    rc.getCell(`D${r}`).value = b.tanggal;
    rc.getCell(`E${r}`).value = b.sarana;
    rc.getCell(`F${r}`).value = b.pembelian;
    rc.getCell(`H${r}`).value = Number(b.qty.toFixed(4));
    rc.getCell(`I${r}`).value = Number(b.persen.toFixed(4));
    rc.getCell(`J${r}`).value = Math.round(b.tarif * 100) / 100;
    // rumus Qty x % x @ bila hasilnya sama dengan jumlah; bila tidak (mis. hotel dengan porsi), nilai jumlah ditulis apa adanya
    const hitung = b.qty * b.persen * b.tarif;
    rc.getCell(`K${r}`).value = Math.abs(hitung - b.jumlah) < 1 ? { formula: `H${r}*J${r}*I${r}`, result: Math.round(b.jumlah) } : Math.round(b.jumlah);
    rc.getCell(`L${r}`).value = b.dibayar;
    rc.mergeCells(`F${r}:G${r}`);
  });
  if (baris.length === 0) {
    KOLOM.forEach((c) => {
      rc.getCell(`${c}${BARIS_AWAL}`).style = klon(gayaItem[c]);
    });
    rc.mergeCells(`F${BARIS_AWAL}:G${BARIS_AWAL}`);
  }
  // nomor dan uraian satu kelompok (mis. uang saku: hari pertama dan hari-hari penuh) digabung
  let mulai = null;
  baris.forEach((b, i) => {
    if (b.awalKelompok) mulai = i;
    const akhirKelompok = i === baris.length - 1 || baris[i + 1].awalKelompok;
    if (akhirKelompok && i > mulai) {
      rc.mergeCells(`B${BARIS_AWAL + mulai}:B${BARIS_AWAL + i}`);
      rc.mergeCells(`C${BARIS_AWAL + mulai}:C${BARIS_AWAL + i}`);
    }
  });

  // bagian bawah (total, catatan, tanda tangan) digeser mengikuti jumlah baris
  bawah.forEach((b, k) => {
    const r = BARIS_AWAL + KAPASITAS + k + delta;
    if (b.tinggi) rc.getRow(r).height = b.tinggi;
    b.sel.forEach((x) => {
      const cell = rc.getCell(`${x.c}${r}`);
      cell.style = klon(x.gaya);
      cell.value = x.nilai;
    });
  });
  mergeBawah.forEach((m) => rc.mergeCells(geser(m, delta)));
  rc.getCell(`K${barisTotal}`).value = { formula: `SUM(K${BARIS_AWAL}:K${akhirItem})`, result: Math.round(total) };

  // identitas dan penutup
  const sekarang = dayjs();
  rc.getCell('L10').value = detail?.nama || '';
  rc.getCell('L11').value = detail?.jabatan || '';
  rc.getCell('L12').value = detail?.nomor_sppd || '';
  const rb = detail?.realisasi_biaya || [];
  const periode = rb.length ? periodeText({ rill_wb: rb[0].rill_wb, rill_wt: rb[rb.length - 1].rill_wt }) : '';
  rc.getCell('B13').value = `Tanggal Pelaksanaan SPPD${periode ? ` (${periode})` : ''}`;
  rc.getCell(`J${25 + delta}`).value = `Banda Aceh, ${sekarang.format('DD MMMM YYYY')}`;
  const pencetak = dokumen.pencetak || {};
  const manajer = dokumen.manajer_keuangan || {};
  rc.getCell(`B${30 + delta}`).value = pencetak.nama || '';
  rc.getCell(`E${30 + delta}`).value = manajer.nama || '';
  rc.getCell(`J${30 + delta}`).value = detail?.nama || '';
  rc.getCell(`B${31 + delta}`).value = pencetak.jabatan || 'Staf Keuangan';
  rc.getCell(`E${31 + delta}`).value = manajer.jabatan || 'Manajer Keuangan';
  rc.getCell(`J${31 + delta}`).value = detail?.jabatan || '';
  rc.pageSetup.printArea = `B2:L${31 + delta}`;

  /* ---------- lembar DRBPD ---------- */
  const rumusRincian = (kolom, tetap = true) => (tetap ? `'Rincian '!$${kolom}$${BARIS_AWAL}:$${kolom}$${akhirItem}` : `'Rincian '!${kolom}${barisTotal}`);
  const vendor = baris.filter((b) => b.sarana === 'VENDOR').reduce((a, b) => a + b.jumlah, 0);
  const admin = baris.filter((b) => b.sarana === 'ADMIN').reduce((a, b) => a + b.jumlah, 0);
  const pelaksana = total - vendor - admin;
  const dibayar = hitungDibayar(detail);
  const tujuanNama = [...new Set((detail?.tujuan_sppd || []).map((t) => String(t.detail_tujuan || '').trim()).filter(Boolean))].join(', ');

  dr.getCell('P13').value = { formula: "'Rincian '!L10", result: detail?.nama || '' };
  dr.getCell('P14').value = { formula: "'Rincian '!L11", result: detail?.jabatan || '' };
  dr.getCell('P15').value = { formula: "'Rincian '!L12", result: detail?.nomor_sppd || '' };
  dr.getCell('C15').value = { formula: "'Rincian '!B13", result: rc.getCell('B13').value };
  dr.getCell('E18').value = tujuanNama;
  dr.getCell('E19').value = { formula: 'E18', result: tujuanNama };
  dr.getCell('E20').value = { formula: 'E18', result: tujuanNama };

  const barisA = [
    [18, [dibayar.vendor.pergi, dibayar.vendor.pulang, dibayar.vendor.transportasi, 0, 0, 0, 0]],
    [19, [0, 0, 0, dibayar.pelaksana.saku, dibayar.pelaksana.transport, dibayar.pelaksana.makan, dibayar.pelaksana.hotel]],
    [20, [dibayar.admin.pergi, dibayar.admin.pulang, 0, 0, 0, 0, dibayar.admin.hotel]],
  ];
  const jumlahA = {};
  barisA.forEach(([r, nilai]) => {
    ['H', 'I', 'J', 'K', 'L', 'M', 'N'].forEach((c, i) => {
      dr.getCell(`${c}${r}`).value = Math.round(nilai[i]);
    });
    jumlahA[r] = Math.round(nilai.reduce((a, x) => a + x, 0));
    dr.getCell(`O${r}`).value = { formula: `SUM(H${r}:N${r})`, result: jumlahA[r] };
  });
  const aktual = { 18: vendor, 19: pelaksana, 20: admin };
  dr.getCell('P18').value = { formula: `SUMIF(${rumusRincian('E')},"VENDOR",${rumusRincian('K')})`, result: Math.round(vendor) };
  dr.getCell('P19').value = { formula: `${rumusRincian('K', false)}-P18-P20`, result: Math.round(pelaksana) };
  dr.getCell('P20').value = { formula: `SUMIF(${rumusRincian('E')},"ADMIN",${rumusRincian('K')})`, result: Math.round(admin) };
  [18, 19, 20].forEach((r) => {
    dr.getCell(`Q${r}`).value = { formula: `P${r}-O${r}`, result: Math.round(aktual[r]) - jumlahA[r] };
  });
  const sumA = jumlahA[18] + jumlahA[19] + jumlahA[20];
  dr.getCell('O21').value = { formula: 'SUM(O18:O20)', result: sumA };
  dr.getCell('P21').value = { formula: 'SUM(P18:P20)', result: Math.round(total) };
  dr.getCell('Q21').value = { formula: 'SUM(Q18:Q20)', result: Math.round(total) - sumA };
  dr.getCell('S21').value = null;
  dr.getCell('C25').value = `Terbilang : ${terbilang(total)},-`;

  const tglTtd = `Tgl: (            /            /${sekarang.format('YYYY')})`;
  dr.getCell('C34').value = tglTtd;
  dr.getCell('P34').value = tglTtd;
  ['F34', 'J34', 'N34'].forEach((a) => {
    dr.getCell(a).value = { formula: 'C34', result: tglTtd };
  });
  dr.getCell('C40').value = { formula: `'Rincian '!B${30 + delta}`, result: pencetak.nama || '' };
  dr.getCell('F40').value = { formula: `'Rincian '!E${30 + delta}`, result: manajer.nama || '' };
  dr.getCell('J40').value = { formula: `'Rincian '!J${30 + delta}`, result: detail?.nama || '' };
  dr.getCell('C41').value = pencetak.jabatan || 'Staf Keuangan';
  dr.getCell('F41').value = { formula: `'Rincian '!E${31 + delta}`, result: manajer.jabatan || 'Manajer Keuangan' };
  dr.getCell('J41').value = { formula: `'Rincian '!J${31 + delta}`, result: detail?.jabatan || '' };
  dr.getCell('N40').value = dokumen.dir_keuangan?.nama || '';
  dr.getCell('P40').value = dokumen.dir_utama?.nama || '';

  wb.calcProperties = { fullCalcOnLoad: true };

  return { jumlahBaris: n, total };
};

const namaBerkas = (detail) => {
  const urut = String(detail?.nomor_sppd || '').split('/')[0] || 'SPPD';
  const nama = String(detail?.nama || '').replace(/[\\/:*?"<>|]+/g, ' ').trim();

  return `${urut}. ${nama || 'Rincian Biaya'}.xlsx`;
};

export const unduhRincianDinas = async ({ detail, dokumen }) => {
  const res = await fetch(URL_TEMPLAT);
  if (!res.ok) throw new Error('Templat dokumen tidak ditemukan.');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await res.arrayBuffer());
  isiTemplat(wb, detail, dokumen);
  const blob = new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = namaBerkas(detail);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
};
