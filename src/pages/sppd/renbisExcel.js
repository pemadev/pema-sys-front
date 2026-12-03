import ExcelJS from 'exceljs';

// Excel untuk menu Renbis: format impor (unduh dulu, isi, lalu impor), pembacaan berkas impor, dan unduhan daftar renbis per tahun.
// Kolom format: Renbis | Tahun | RKAP (Rp). Pemeriksaan isi dan penolakan baris yang tidak valid dilakukan di server (RenbisController::impor).

const BIRU = 'FF0070C0';
const GARIS = { style: 'thin', color: { argb: 'FFBFBFBF' } };
const TEPI = { top: GARIS, bottom: GARIS, left: GARIS, right: GARIS };
const FORMAT_RUPIAH = '#,##0';

const simpan = async (wb, namaFile) => {
  const blob = new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = namaFile;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
};

const kepala = (ws, baris, judul) => {
  const r = ws.getRow(baris);
  judul.forEach((t, i) => {
    const c = r.getCell(i + 1);
    c.value = t;
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BIRU } };
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    c.border = TEPI;
  });
  r.height = 24;
};

/** format impor kosong: lembar "Renbis" untuk diisi dan lembar "Petunjuk" */
export const unduhFormatRenbis = async () => {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'PT Pembangunan Aceh';
  const ws = wb.addWorksheet('Renbis', { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = [{ width: 60 }, { width: 10 }, { width: 24 }];
  kepala(ws, 1, ['Renbis', 'Tahun', 'RKAP (Rp)']);
  // 300 baris siap isi: Tahun hanya boleh bilangan bulat 2000-2100, RKAP angka tidak negatif
  for (let r = 2; r <= 301; r += 1) {
    ['A', 'B', 'C'].forEach((k) => {
      ws.getCell(`${k}${r}`).border = TEPI;
    });
    ws.getCell(`B${r}`).alignment = { horizontal: 'center' };
    ws.getCell(`B${r}`).dataValidation = { type: 'whole', operator: 'between', formulae: [2000, 2100], allowBlank: true, showErrorMessage: true, errorTitle: 'Tahun tidak valid', error: 'Isi tahun 2000 sampai 2100.' };
    ws.getCell(`C${r}`).numFmt = FORMAT_RUPIAH;
    ws.getCell(`C${r}`).dataValidation = { type: 'decimal', operator: 'greaterThanOrEqual', formulae: [0], allowBlank: true, showErrorMessage: true, errorTitle: 'RKAP tidak valid', error: 'Isi angka, tidak boleh negatif.' };
  }

  const pt = wb.addWorksheet('Petunjuk');
  pt.columns = [{ width: 110 }];
  [
    ['Format impor Renbis (RKAP PEMA)', true],
    ['1. Isi lembar "Renbis" mulai baris 2. Satu baris = satu renbis. Jangan mengubah judul kolom di baris 1.', false],
    ['2. Renbis: nama renbis (maksimal 255 karakter). Tahun: tahun anggaran, 2000 sampai 2100. RKAP: nilai dalam rupiah, angka saja (tanpa "Rp"), tidak negatif.', false],
    ['3. Renbis yang SUDAH ADA (nama dan tahun sama, huruf besar-kecil tidak dibedakan) otomatis dilewati, tidak diubah. Baris ganda di dalam file juga dilewati.', false],
    ['4. Baris yang tidak valid (nama kosong, tahun atau RKAP salah) ditolak dan dilaporkan dengan nomor barisnya; baris lain tetap diproses.', false],
    ['5. Maksimal 1.000 baris per impor. Untuk mengubah renbis yang sudah ada, gunakan tombol Ubah di halaman Renbis.', false],
  ].forEach(([teks, tebal], i) => {
    const c = pt.getCell(`A${i + 1}`);
    c.value = teks;
    c.font = { bold: tebal, size: tebal ? 13 : 11 };
    c.alignment = { wrapText: true, vertical: 'top' };
  });
  await simpan(wb, 'Format Impor Renbis.xlsx');
};

// nilai sel Excel menjadi teks atau angka apa adanya
const nilaiSel = (c) => {
  const v = c.value;
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') {
    if (v.result !== undefined) return v.result ?? '';
    if (v.richText) return v.richText.map((t) => t.text).join('');
    if (v.text !== undefined) return v.text;
    if (v instanceof Date) return v;

    return '';
  }

  return v;
};

// "Rp 1.500.000", "1.500.000,00", "1,500,000" dan sejenisnya menjadi angka; teks selain angka dikembalikan apa adanya agar ditolak server
const keAngka = (v) => {
  if (typeof v === 'number') return v;
  const t = String(v ?? '').trim();
  if (t === '') return '';
  let bersih = t.replace(/rp\.?/gi, '').replace(/\s+/g, '');
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(bersih)) bersih = bersih.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(bersih)) bersih = bersih.replace(/,/g, '');
  else bersih = bersih.replace(',', '.');

  return /^-?\d+(\.\d+)?$/.test(bersih) ? Number(bersih) : t;
};

/** baca berkas impor: { baris: [{ no, renbis, tahun, rkap }] } dengan nomor baris Excel; judul kolom dicari lewat namanya (Renbis, Tahun, RKAP) */
export const bacaExcelRenbis = async (berkas) => {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await berkas.arrayBuffer());
  const ws = wb.getWorksheet('Renbis') || wb.worksheets[0];
  if (!ws) throw new Error('Berkas tidak berisi lembar kerja.');
  let kolom = { renbis: 1, tahun: 2, rkap: 3 };
  const judul = ws.getRow(1);
  const cari = (kata) => {
    for (let c = 1; c <= 10; c += 1) if (String(nilaiSel(judul.getCell(c))).toLowerCase().includes(kata)) return c;

    return null;
  };
  const kr = cari('renbis');
  const kt = cari('tahun');
  const kk = cari('rkap');
  // judul dikenali: kolom mengikuti judul; bila tidak, dianggap kolom A, B, C dan baris 1 ikut dibaca sebagai data
  if (kr && kt && kk) kolom = { renbis: kr, tahun: kt, rkap: kk };
  const baris = [];
  const awal = kr && kt && kk ? 2 : 1;
  for (let r = awal; r <= ws.rowCount; r += 1) {
    const row = ws.getRow(r);
    const renbis = String(nilaiSel(row.getCell(kolom.renbis)) ?? '').trim();
    const tahunMentah = nilaiSel(row.getCell(kolom.tahun));
    const rkapMentah = nilaiSel(row.getCell(kolom.rkap));
    const kosongSemua = renbis === '' && String(tahunMentah).trim() === '' && String(rkapMentah).trim() === '';
    if (!kosongSemua) baris.push({ no: r, renbis, tahun: keAngka(tahunMentah), rkap: keAngka(rkapMentah) });
  }

  return { baris };
};

/** unduh daftar renbis satu tahun beserta pemakaiannya */
export const unduhRenbisTahun = async (tahun, data) => {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'PT Pembangunan Aceh';
  const ws = wb.addWorksheet(`Renbis ${tahun}`, { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = [{ width: 6 }, { width: 60 }, { width: 10 }, { width: 22 }, { width: 22 }, { width: 24 }, { width: 22 }, { width: 14 }, { width: 12 }];
  kepala(ws, 1, ['No', 'Renbis', 'Tahun', 'RKAP (Rp)', 'Realisasi (Rp)', 'Realisasi + Pengajuan (Rp)', 'Sisa RKAP (Rp)', 'Terpakai (%)', 'Dipakai (SPPD)']);
  data.forEach((r, i) => {
    const baris = i + 2;
    const rkap = Number(r.rkap) || 0;
    const pakai = Number(r.realisasi_pengajuan) || 0;
    const nilai = [i + 1, r.renbis, Number(r.tahun) || tahun, rkap, Math.round(Number(r.realisasi) || 0), Math.round(pakai)];
    nilai.forEach((v, k) => {
      ws.getCell(baris, k + 1).value = v;
    });
    ws.getCell(baris, 7).value = { formula: `D${baris}-F${baris}`, result: rkap - Math.round(pakai) };
    ws.getCell(baris, 8).value = { formula: `IF(D${baris}>0,F${baris}/D${baris},0)`, result: rkap > 0 ? Math.round(pakai) / rkap : 0 };
    ws.getCell(baris, 9).value = Number(r.dipakai) || 0;
    for (let k = 1; k <= 9; k += 1) ws.getCell(baris, k).border = TEPI;
    [4, 5, 6, 7].forEach((k) => {
      ws.getCell(baris, k).numFmt = FORMAT_RUPIAH;
    });
    ws.getCell(baris, 8).numFmt = '0.0%';
    [1, 3, 9].forEach((k) => {
      ws.getCell(baris, k).alignment = { horizontal: 'center' };
    });
  });
  const akhir = data.length + 1;
  const total = akhir + 1;
  ws.getCell(total, 2).value = 'Total';
  ['D', 'E', 'F', 'G'].forEach((k) => {
    const c = ws.getCell(`${k}${total}`);
    c.value = { formula: `SUM(${k}2:${k}${akhir})` };
    c.numFmt = FORMAT_RUPIAH;
  });
  for (let k = 1; k <= 9; k += 1) {
    const c = ws.getCell(total, k);
    c.font = { bold: true };
    c.border = TEPI;
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE7EBF0' } };
  }
  await simpan(wb, `Renbis ${tahun}.xlsx`);
};
