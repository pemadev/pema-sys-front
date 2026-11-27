// Membaca bukti realisasi (bill hotel, tiket, nota) di browser: mengambil TOTAL dan NAMA (hotel / maskapai + rute / penyedia).
// Hasilnya hanya usulan untuk mengisi form; pengguna tetap bisa mengubahnya. Berkas tidak dikirim ke layanan lain (diproses di browser).
// PDF yang berisi teks dibaca dengan pdf.js; foto (JPG/PNG) dan PDF hasil scan dibaca dengan OCR (tesseract.js).

// ---------------------------------------------------------------- angka
// "1.234.567", "1,234,567.00", "1.234.567,50", "250000" -> angka; null bila bukan angka rupiah yang wajar
export const ubahAngka = (teks) => {
  let t = String(teks).replace(/[^\d.,]/g, '');
  if (!t || !/\d/.test(t)) return null;
  const titik = t.lastIndexOf('.');
  const koma = t.lastIndexOf(',');
  if (titik !== -1 && koma !== -1) {
    // keduanya ada: yang paling kanan adalah pemisah desimal
    const desimal = titik > koma ? '.' : ',';
    const ribuan = desimal === '.' ? ',' : '.';
    t = t.split(ribuan).join('').replace(desimal, '.');
  } else if (titik !== -1 || koma !== -1) {
    const pemisah = titik !== -1 ? '.' : ',';
    const bagian = t.split(pemisah);
    const kelompokRibuan = bagian.length > 1 && bagian.slice(1).every((x) => x.length === 3) && bagian[0].length <= 3 && bagian[0].length > 0;
    // "1.234" / "12.345.678" = ribuan; "1.5" / "250,50" = desimal
    t = kelompokRibuan || bagian.length > 2 ? bagian.join('') : bagian.join('.');
  }
  const n = Number.parseFloat(t);

  return Number.isFinite(n) ? n : null;
};

const POLA_NOMINAL = /(?:rp\.?|idr)\s*([\d][\d.,]*)|([\d]{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?)(?!\d)/gi;

// semua nominal pada satu baris (diutamakan yang berawalan Rp/IDR bila ada)
export const nominalDalamBaris = (baris) => {
  const berawalan = [];
  const polos = [];
  let m = POLA_NOMINAL.exec(baris);
  while (m) {
    const n = ubahAngka(m[1] || m[2]);
    if (n !== null && n > 0) (m[1] ? berawalan : polos).push(n);
    m = POLA_NOMINAL.exec(baris);
  }
  POLA_NOMINAL.lastIndex = 0;

  return berawalan.length ? berawalan : polos;
};

// kata kunci total, dari yang paling kuat
const KUNCI_TOTAL = [
  /grand\s*total/i,
  /total\s*(?:yang\s*)?(?:harus\s*)?(?:dibayar|bayar|pembayaran|tagihan|amount|due|keseluruhan|harga|biaya|invoice)/i,
  /(?:jumlah|amount)\s*(?:yang\s*)?(?:dibayar|bayar|tagihan|total|due|paid)/i,
  /balance\s*due|amount\s*due|total\s*charges?/i,
  /\btotal\b/i,
];
const KUNCI_ABAIKAN = /sub\s*-?\s*total|pajak|tax|service|ppn|diskon|discount|deposit|kembali|change|tunai|cash\s*received/i;

// total pembayaran: nominal terbesar pada baris dengan kata kunci terkuat; cadangan: nominal berawalan Rp/IDR terbesar
export const ambilJumlah = (baris) => {
  for (let k = 0; k < KUNCI_TOTAL.length; k += 1) {
    const kandidat = [];
    baris.forEach((b, i) => {
      if (!KUNCI_TOTAL[k].test(b) || KUNCI_ABAIKAN.test(b.replace(KUNCI_TOTAL[k], ''))) return;
      // nominal di baris yang sama, atau di baris berikutnya bila baris ini hanya label
      const sama = nominalDalamBaris(b);
      (sama.length ? sama : nominalDalamBaris(baris[i + 1] || '')).forEach((n) => kandidat.push(n));
    });
    if (kandidat.length) return Math.max(...kandidat);
  }
  const semua = baris.flatMap((b) => (/(rp\.?|idr)/i.test(b) ? nominalDalamBaris(b) : []));

  return semua.length ? Math.max(...semua) : null;
};

// ---------------------------------------------------------------- nama
const MASKAPAI = [
  'Garuda Indonesia', 'Citilink', 'Lion Air', 'Batik Air', 'Super Air Jet', 'AirAsia', 'Air Asia', 'Sriwijaya Air', 'Wings Air', 'NAM Air',
  'TransNusa', 'Pelita Air', 'Susi Air', 'Singapore Airlines', 'Scoot', 'Malaysia Airlines', 'Jetstar', 'Emirates', 'Qatar Airways',
];
const KATA_HOTEL = /\b(hotel|resort|inn|villa|guest\s*house|guesthouse|penginapan|lodge|suites?|homestay|mercure|novotel|ibis|grand|swiss-?bel|aston|fave|oyo|reddoorz|harris|santika|amaris|whiz|favehotel|the\s+\w+)\b/i;
const KATA_PENYEDIA = /(grab|gojek|go-?jek|blue\s*bird|bluebird|taxi|taksi|maxim|indrive|kai|kereta\s*api|damri|trans\s*jakarta|transjakarta|mrt|krl|travel|pertamina|shell|spbu|vivo|bp\b|tol|parkir|traveloka|tiket\.com)/i;
const POLA_RUTE = /\b([A-Z]{3})\s*(?:[-–—>→]+|to|ke)\s*([A-Z]{3})\b/;
const BUKAN_NAMA = /^(invoice|faktur|receipt|bill|folio|tagihan|kwitansi|nota|e-?ticket|itinerary|boarding\s*pass|page|halaman|tanggal|date|no\.?|nomor|npwp)\b/i;

const rapikan = (teks) => String(teks).replace(/\s+/g, ' ').replace(/^[\s:.\-–|]+|[\s:.\-–|]+$/g, '').trim();
const potong = (teks, maks = 90) => (teks.length > maks ? `${teks.slice(0, maks - 1).trim()}…` : teks);

const namaTiket = (baris) => {
  const isi = baris.join(' ');
  const maskapai = MASKAPAI.find((x) => new RegExp(x.replace(/\s+/g, '\\s*'), 'i').test(isi));
  // rute: "CGK-BTJ" atau "Jakarta (CGK) - Banda Aceh (BTJ)" (dua kode bandara pertama dalam kurung)
  const kode = [...isi.matchAll(/\(([A-Z]{3})\)/g)].map((x) => x[1]);
  const rute = kode.length >= 2 ? [null, kode[0], kode[1]] : isi.match(POLA_RUTE);
  const bagian = [maskapai, rute ? `${rute[1]}-${rute[2]}` : null].filter(Boolean);

  return bagian.length ? bagian.join(' ') : null;
};

// nama hotel / tiket / penyedia dari teks bukti; null bila tidak yakin
export const ambilNama = (jenis, baris) => {
  const atas = baris.slice(0, 25).map(rapikan).filter((b) => b.length >= 3 && !/^[\d\s.,/:-]+$/.test(b));
  if (jenis === 'tiket' || jenis === 'boarding') return namaTiket(baris) || null;
  if (jenis === 'hotel') {
    const hotel = atas.find((b) => KATA_HOTEL.test(b) && !BUKAN_NAMA.test(b) && b.length <= 80);

    return hotel ? potong(hotel) : null;
  }
  const penyedia = baris.map(rapikan).find((b) => KATA_PENYEDIA.test(b) && b.length <= 80);
  if (penyedia) return potong(penyedia);
  const awal = atas.find((b) => !BUKAN_NAMA.test(b) && b.length <= 60);

  return awal ? potong(awal) : null;
};

// ---------------------------------------------------------------- susun baris dari item teks PDF
// item teks pdf.js -> baris (dikelompokkan menurut posisi vertikal, urut dari atas)
export const susunBaris = (itemHalaman) => {
  const peta = new Map();
  itemHalaman.forEach((it) => {
    if (!it.str || !it.str.trim()) return;
    const y = Math.round(it.transform[5] / 3) * 3;
    if (!peta.has(y)) peta.set(y, []);
    peta.get(y).push(it);
  });

  return [...peta.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([, daftar]) => rapikan(daftar.sort((a, b) => a.transform[4] - b.transform[4]).map((x) => x.str).join(' ')))
    .filter(Boolean);
};

// ---------------------------------------------------------------- OCR (foto dan PDF hasil scan)
// tesseract.js dimuat saat pertama dipakai; mesin dan data bahasa diunduh dari CDN sekali, gambar tetap diproses di browser
let pekerjaOcr = null;
const ambilPekerjaOcr = () => {
  if (!pekerjaOcr) {
    pekerjaOcr = import('tesseract.js').then(({ createWorker }) => createWorker('eng'));
    pekerjaOcr.catch(() => {
      pekerjaOcr = null; // gagal (mis. tanpa internet): boleh dicoba lagi
    });
  }

  return pekerjaOcr;
};

// foto kamera yang sangat besar diperkecil dulu agar OCR tidak lambat
const perkecil = async (sumber) => {
  const bitmap = await createImageBitmap(sumber);
  const skala = Math.min(1, 2200 / Math.max(bitmap.width, bitmap.height));
  if (skala === 1) return sumber;
  const kanvas = document.createElement('canvas');
  kanvas.width = Math.round(bitmap.width * skala);
  kanvas.height = Math.round(bitmap.height * skala);
  kanvas.getContext('2d').drawImage(bitmap, 0, 0, kanvas.width, kanvas.height);

  return new Promise((resolve) => {
    kanvas.toBlob((b) => resolve(b || sumber), 'image/jpeg', 0.92);
  });
};

const teksGambar = async (sumber) => {
  const pekerja = await ambilPekerjaOcr();
  const { data } = await pekerja.recognize(await perkecil(sumber));

  return String(data.text || '')
    .split(/\r?\n/)
    .map(rapikan)
    .filter(Boolean);
};

// ---------------------------------------------------------------- teks PDF
const bukaPdf = async (file) => {
  const pdfjs = await import('pdfjs-dist/build/pdf');
  await import('pdfjs-dist/build/pdf.worker.entry');

  return pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
};

// PDF bertulisan teks dibaca langsung; PDF hasil scan (tanpa teks) halaman pertamanya diubah jadi gambar lalu di-OCR
const teksPdf = async (file) => {
  const doc = await bukaPdf(file);
  const baris = [];
  const halaman = Math.min(doc.numPages, 5);
  for (let n = 1; n <= halaman; n += 1) {
    // eslint-disable-next-line no-await-in-loop
    const isi = await (await doc.getPage(n)).getTextContent();
    baris.push(...susunBaris(isi.items));
  }
  if (baris.length) return baris;

  const hal = await doc.getPage(1);
  const tampilan = hal.getViewport({ scale: 2 });
  const kanvas = document.createElement('canvas');
  kanvas.width = tampilan.width;
  kanvas.height = tampilan.height;
  await hal.render({ canvasContext: kanvas.getContext('2d'), viewport: tampilan }).promise;
  const gambar = await new Promise((resolve) => {
    kanvas.toBlob(resolve, 'image/png');
  });

  return teksGambar(gambar);
};

/**
 * Baca satu berkas bukti (PDF atau foto).
 * @returns {Promise<{jumlah: number|null, keterangan: string|null, dibaca: boolean, alasan?: string}>}
 */
export const bacaBukti = async (file, jenis) => {
  try {
    const baris = file.type === 'application/pdf' ? await teksPdf(file) : await teksGambar(file);
    if (!baris.length) {
      return { jumlah: null, keterangan: null, dibaca: false, alasan: 'Tulisan pada bukti tidak terbaca, isi jumlah dan keterangan manual.' };
    }
    const jumlah = jenis === 'boarding' ? null : ambilJumlah(baris);
    const keterangan = ambilNama(jenis, baris);

    return { jumlah, keterangan, dibaca: jumlah !== null || keterangan !== null };
  } catch (e) {
    return { jumlah: null, keterangan: null, dibaca: false, alasan: 'Bukti tidak dapat dibaca otomatis, isi jumlah dan keterangan manual.' };
  }
};
