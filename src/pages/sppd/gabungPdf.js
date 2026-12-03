import { PDFDocument } from 'pdf-lib';

// Menggabungkan beberapa dokumen menjadi satu PDF menurut urutan daftar: PDF disalin halaman demi halaman, gambar (JPG/PNG) ditaruh pada halaman A4.
// pdf-lib dimuat saat dibutuhkan saja. Tanda tangan digital tingkat-berkas pada tiap PDF tidak ikut terbawa (kode QR TTE pada halamannya tetap tampil).

const A4 = [595.28, 841.89];

const dariBase64 = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

/**
 * @param daftar  [{ tipe: 'application/pdf' | 'image/png' | 'image/jpeg', b64 }] atau { bytes }
 * @returns Uint8Array PDF gabungan
 */
const gabungkanPdf = async (daftar) => {
  const hasil = await PDFDocument.create();
  for (let i = 0; i < daftar.length; i += 1) {
    const d = daftar[i];
    const bytes = d.bytes || dariBase64(d.b64);
    if (d.tipe === 'application/pdf') {
      // eslint-disable-next-line no-await-in-loop
      const sumber = await PDFDocument.load(bytes, { ignoreEncryption: true });
      // eslint-disable-next-line no-await-in-loop
      const halaman = await hasil.copyPages(sumber, sumber.getPageIndices());
      halaman.forEach((h) => hasil.addPage(h));
    } else if (d.tipe === 'image/png' || d.tipe === 'image/jpeg') {
      // eslint-disable-next-line no-await-in-loop
      const gambar = d.tipe === 'image/png' ? await hasil.embedPng(bytes) : await hasil.embedJpg(bytes);
      const halaman = hasil.addPage(A4);
      const skala = Math.min((A4[0] - 56) / gambar.width, (A4[1] - 56) / gambar.height, 1);
      const lebar = gambar.width * skala;
      const tinggi = gambar.height * skala;
      halaman.drawImage(gambar, { x: (A4[0] - lebar) / 2, y: A4[1] - 28 - tinggi, width: lebar, height: tinggi });
    } else {
      throw new Error(`Jenis berkas ${d.nama || ''} tidak didukung untuk digabung.`);
    }
  }

  return hasil.save();
};

export default gabungkanPdf;
