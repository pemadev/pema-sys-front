// Membaca berkas yang dilampirkan ke Agen AI menjadi bentuk yang dikirim ke server:
//  gambar -> JPEG yang diperkecil (sisi terpanjang <= 1568 px, ukuran yang dipakai Claude); PDF dan DOCX -> base64; berkas teks -> teks.
// Claude hanya membaca gambar; tidak mengedit atau membuat gambar.

export const MAKS_LAMPIRAN = 6;
export const MAKS_BYTE_BERKAS = 10 * 1024 * 1024;
export const MAKS_BYTE_TOTAL = 18 * 1024 * 1024; // di bawah batas 20 MB server

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const EKSTENSI_EXCEL = ['xlsx', 'xls', 'xlsm', 'ods'];
const EKSTENSI_TEKS = ['txt', 'md', 'csv', 'tsv', 'json', 'xml', 'html', 'htm', 'log', 'sql', 'js', 'ts', 'jsx', 'tsx', 'py', 'php', 'java', 'css', 'scss', 'yml', 'yaml', 'ini', 'env', 'sh', 'bat', 'ps1', 'rtf'];
const GAMBAR = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

export const JENIS_TERIMA = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf', DOCX, ...EKSTENSI_EXCEL.map((e) => `.${e}`), ...EKSTENSI_TEKS.map((e) => `.${e}`)].join(',');

const ekstensi = (nama) => (nama.includes('.') ? nama.split('.').pop().toLowerCase() : '');

const bacaSebagai = (berkas, cara) =>
  new Promise((selesai, gagal) => {
    const pembaca = new FileReader();
    pembaca.onload = () => selesai(pembaca.result);
    pembaca.onerror = () => gagal(new Error(`Berkas ${berkas.name} tidak dapat dibaca.`));
    if (cara === 'teks') pembaca.readAsText(berkas);
    else pembaca.readAsDataURL(berkas);
  });

const base64Dari = (dataUrl) => String(dataUrl).split(',')[1] || '';

// perkecil gambar dan ubah ke JPEG: menjaga ukuran kiriman kecil dan seragam untuk semua jenis gambar
const perkecilGambar = (berkas) =>
  new Promise((selesai, gagal) => {
    const url = URL.createObjectURL(berkas);
    const gambar = new Image();
    gambar.onload = () => {
      const MAKS = 1568;
      const skala = Math.min(1, MAKS / Math.max(gambar.width, gambar.height));
      const kanvas = document.createElement('canvas');
      kanvas.width = Math.max(1, Math.round(gambar.width * skala));
      kanvas.height = Math.max(1, Math.round(gambar.height * skala));
      const ctx = kanvas.getContext('2d');
      ctx.fillStyle = '#fff'; // PNG transparan menjadi latar putih
      ctx.fillRect(0, 0, kanvas.width, kanvas.height);
      ctx.drawImage(gambar, 0, 0, kanvas.width, kanvas.height);
      const dataUrl = kanvas.toDataURL('image/jpeg', 0.85);
      URL.revokeObjectURL(url);
      selesai({ dataUrl });
    };
    gambar.onerror = () => {
      URL.revokeObjectURL(url);
      gagal(new Error(`Gambar ${berkas.name} tidak dapat dibuka.`));
    };
    gambar.src = url;
  });

export const bacaLampiran = async (berkas) => {
  const nama = berkas.name || 'berkas';
  const tipe = (berkas.type || '').toLowerCase();
  const eks = ekstensi(nama);
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  if (GAMBAR.includes(tipe)) {
    if (berkas.size > 25 * 1024 * 1024) throw new Error(`Gambar ${nama} terlalu besar (maksimal 25 MB).`);
    const { dataUrl } = await perkecilGambar(berkas);
    const data = base64Dari(dataUrl);

    return { id, name: nama, media_type: 'image/jpeg', data, previewUrl: dataUrl, ukuran: Math.round((data.length * 3) / 4) };
  }
  if (berkas.size > MAKS_BYTE_BERKAS) throw new Error(`Berkas ${nama} terlalu besar (maksimal 10 MB).`);
  if (tipe === 'application/pdf' || eks === 'pdf') {
    return { id, name: nama, media_type: 'application/pdf', data: base64Dari(await bacaSebagai(berkas, 'url')), ukuran: berkas.size };
  }
  if (tipe === DOCX || eks === 'docx') {
    return { id, name: nama, media_type: DOCX, data: base64Dari(await bacaSebagai(berkas, 'url')), ukuran: berkas.size };
  }
  if (EKSTENSI_EXCEL.includes(eks)) {
    // lembar kerja dibaca di peramban dan dikirim sebagai teks CSV per lembar (rumus diganti nilainya)
    const XLSX = await import('xlsx');
    const buku = XLSX.read(await berkas.arrayBuffer(), { type: 'array' });
    let isi = buku.SheetNames.map((n) => `### Lembar: ${n}${String.fromCharCode(10)}${XLSX.utils.sheet_to_csv(buku.Sheets[n], { blankrows: false })}`).join(String.fromCharCode(10, 10));
    if (!isi.trim()) throw new Error(`Berkas ${nama} kosong.`);
    if (isi.length > 190000) isi = `${isi.slice(0, 190000)}${String.fromCharCode(10)}[... dipotong: berkas terlalu besar]`;

    return { id, name: nama, media_type: 'text/plain', text: isi, ukuran: isi.length };
  }
  if (EKSTENSI_TEKS.includes(eks) || tipe.startsWith('text/')) {
    const teks = await bacaSebagai(berkas, 'teks');
    if (!String(teks).trim()) throw new Error(`Berkas ${nama} kosong.`);

    return { id, name: nama, media_type: 'text/plain', text: String(teks), ukuran: berkas.size };
  }
  throw new Error(`Jenis berkas ${nama} belum didukung. Gunakan PDF, DOCX, gambar, atau berkas teks (Word, Excel, CSV).`);
};

export const ukuranTeks = (byte) => (byte >= 1024 * 1024 ? `${(byte / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(byte / 1024))} KB`);

// riwayat yang dikirim ke server: lampiran lama dilepas (diganti catatan teks) bila total ukuran melewati batas
export const susunRiwayat = (pesan) => {
  // lampiran dari riwayat lama tidak punya isi (tidak disimpan); cukup disebut namanya dalam teks
  const salinan = pesan.map((p) => {
    const semua = (p.attachments || []).map((l) => ({ ...l }));
    const tanpaIsi = semua.filter((l) => !l.data && !l.text);

    return {
      role: p.role,
      text: tanpaIsi.length ? `${p.text || ''}
[Lampiran sebelumnya tidak disertakan lagi: ${tanpaIsi.map((l) => l.name).join(', ')}]`.trim() : p.text || '',
      attachments: semua.filter((l) => l.data || l.text),
    };
  });
  const total = () => salinan.reduce((a, p) => a + p.attachments.reduce((b, l) => b + (l.ukuran || 0), 0), 0);
  for (let i = 0; i < salinan.length - 1 && total() > MAKS_BYTE_TOTAL; i += 1) {
    if (salinan[i].attachments.length) {
      const nama = salinan[i].attachments.map((l) => l.name).join(', ');
      salinan[i].text = `${salinan[i].text}\n[Lampiran sebelumnya tidak disertakan lagi: ${nama}]`.trim();
      salinan[i].attachments = [];
    }
  }

  return salinan.map((p) => ({
    role: p.role,
    text: p.text,
    attachments: p.attachments.map((l) => ({ name: l.name, media_type: l.media_type, data: l.data, text: l.text })),
  }));
};
