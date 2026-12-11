import React from 'react';
import PropTypes from 'prop-types';
import QRCode from 'qrcode';
import { Page, Text, Document, StyleSheet, View, Image, Font } from '@react-pdf/renderer';
import logoPema from './logoLabel';

// Jangan memenggal kata dengan tanda hubung (mis. "Penyim-panan") dan jangan memotong nomor aset di tengah
Font.registerHyphenationCallback((kata) => [kata]);

// Rasio logo setelah dipotong (726 x 328 px) agar tidak gepeng
const RASIO_LOGO = 726 / 328;

// Tiga ukuran label; jumlah kolom dan semua ukuran huruf/QR menyesuaikan agar tetap terbaca
export const UKURAN_LABEL = {
  kecil: { nama: 'Kecil (4 kolom)', keterangan: 'Hemat kertas, cocok untuk barang kecil. Hanya logo dan QR.', kolom: 4, qr: 40, logo: 11, noteks: 6, nama_aset: 5.5, instansi: false },
  sedang: { nama: 'Sedang (3 kolom)', keterangan: 'Ukuran umum, dengan logo dan tulisan instansi.', kolom: 3, qr: 56, logo: 15, noteks: 8, nama_aset: 7, instansi: true },
  besar: { nama: 'Besar (2 kolom)', keterangan: 'QR dan huruf lebih besar, mudah dipindai dari jarak jauh.', kolom: 2, qr: 84, logo: 22, noteks: 11, nama_aset: 9, instansi: true },
};

const styles = StyleSheet.create({
  page: {
    paddingTop: 28,
    paddingBottom: 28,
    paddingHorizontal: 24,
    backgroundColor: '#ffffff',
    fontFamily: 'Helvetica',
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', width: '100%' },
  luar: { padding: 3 },
  kartu: { border: '1px solid #1e5fb0', borderRadius: 3, overflow: 'hidden' },
  kepala: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f6fc',
    borderBottom: '1px solid #1e5fb0',
    paddingVertical: 2,
    paddingHorizontal: 4,
  },
  badan: { flexDirection: 'row', alignItems: 'center', padding: 4 },
  info: { flexDirection: 'column', marginLeft: 5, flex: 1, justifyContent: 'center' },
});

// "159-001-PEMA-PNM-XI-2026" -> ["159-001", "PEMA-PNM-XI-2026"] agar nomor tidak terpotong di tengah
const pecahNomor = (nomor = '') => {
  const i = nomor.indexOf('-PEMA-');
  return i > 0 ? [nomor.slice(0, i), nomor.slice(i + 1)] : [nomor];
};

// QR berisi tautan verifikasi aset (id unit); halaman tujuannya wajib login
const buatQr = async (teks) => {
  try {
    return await QRCode.toDataURL(teks, {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 256,
      color: { dark: '#0b2a4a', light: '#ffffff' },
    });
  } catch (err) {
    console.error('Gagal membuat QR:', err);
    return null;
  }
};

const PrintNumber = ({ acet, ukuran }) => {
  const baseURL1 = process.env.REACT_APP_FRONTEND;
  const [qrCodes, setQrCodes] = React.useState({});
  const u = UKURAN_LABEL[ukuran] || UKURAN_LABEL.sedang;

  React.useEffect(() => {
    let batal = false;
    (async () => {
      const hasil = await Promise.all(
        (acet || []).map(async (ast) => [ast.id, await buatQr(`${baseURL1}asset/v/${ast.id}`)]),
      );
      if (!batal) setQrCodes(Object.fromEntries(hasil));
    })();
    return () => {
      batal = true;
    };
  }, [acet, baseURL1]);

  return (
    <Document title="Label Aset PEMA">
      <Page size="A4" style={styles.page}>
        <View style={styles.wrap}>
          {acet?.map((ast) => (
            // wrap={false}: satu label tidak terpotong di pergantian halaman
            <View key={ast.id} style={{ ...styles.luar, width: `${100 / u.kolom}%` }} wrap={false}>
              <View style={styles.kartu}>
                <View style={styles.kepala}>
                  <Image src={logoPema} style={{ height: u.logo, width: u.logo * RASIO_LOGO }} />
                  {u.instansi && (
                    <Text style={{ marginLeft: 4, fontSize: u.nama_aset - 1, color: '#1e5fb0', fontFamily: 'Helvetica-Bold', flex: 1, textAlign: 'right' }}>
                      ASET PT PEMBANGUNAN ACEH
                    </Text>
                  )}
                </View>
                <View style={styles.badan}>
                  {qrCodes[ast.id] ? (
                    <Image src={qrCodes[ast.id]} style={{ width: u.qr, height: u.qr }} />
                  ) : (
                    <View style={{ width: u.qr, height: u.qr }} />
                  )}
                  <View style={styles.info}>
                    {pecahNomor(ast?.number).map((baris, i) => (
                      <Text
                        key={baris}
                        style={{
                          fontFamily: 'Helvetica-Bold',
                          fontSize: i === 0 ? u.noteks : u.noteks - 1.5,
                          color: i === 0 ? '#0b2a4a' : '#1e5fb0',
                          marginBottom: i === 0 ? 0 : 3,
                        }}
                      >
                        {baris}
                      </Text>
                    ))}
                    <Text style={{ fontSize: u.nama_aset, color: '#344054', lineHeight: 1.25 }}>{ast?.name}</Text>
                  </View>
                </View>
              </View>
            </View>
          ))}
        </View>
      </Page>
    </Document>
  );
};

PrintNumber.propTypes = {
  acet: PropTypes.array,
  ukuran: PropTypes.oneOf(['kecil', 'sedang', 'besar']),
};

export default PrintNumber;
