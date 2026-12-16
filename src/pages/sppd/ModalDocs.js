import React, { useState, useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { Alert, Button, Card, Col, FormGroup, Input, Label, Modal, ModalBody, ModalFooter, ModalHeader, Row } from 'reactstrap';
import MaterialIcon from '@material/react-material-icon';
import pdfMake from 'pdfmake/build/pdfmake';
import htmlToPdfmake from 'html-to-pdfmake';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import './ModalDocs.scss';
import { QRCode } from 'react-qrcode-logo';
import { siapkanTab, tampilkanBerkas, tutupTab } from '../../utils/bukaDokumen';
import { alert } from '../../components/atoms/Toast';
import logo from '../../assets/images/qrcode/qr-code-logo.png';
import openSignedPdf from './openSignedPdf';
import { poles, kakiHalaman } from './polesPdf';
import { docRincianBiayaPdf } from './rincianBiayaPdf';
import { catatanBelumVerifikasiHtml, gabungUang, kursHtml, teksKomponen, teksTotalTujuan } from './kursDokumen';
import { barisSerahTerima, docSerahTerima } from './serahTerimaPdf';
import logoRincianBiaya from '../../assets/images/logos/logo-rincian-biaya.png';
import useAxios from '../../hooks/useAxios';
import image from '../../assets/image';
import rupiah from '../../utils/rupiah';


const pdfFonts = require('../../assets/vfs_fonts');

pdfMake.vfs = pdfFonts.pdfMake.vfs;
pdfMake.fonts = {
  Archivo: {
    normal: 'Archivo-Regular.ttf',
    bold: 'Archivo-SemiBold.ttf',
    italics: 'Archivo-Italic.ttf',
    bolditalics: 'Archivo-SemiBoldItalic.ttf',
  },
};

// namaUnduh: bila diisi, dokumen langsung dibuat dan diunduh dengan nama file itu, lalu selesaiUnduh dipanggil.
// jenisUnduh 'ST' = surat tugas (Rekap SPPD), 'biaya' = dokumen perhitungan uang muka (lembar proses KeuanganSppd)
// cetakLengkap: dialog untuk admin; memilih dokumen (serah terima, ST, laporan, extend, hotel 30%, pernyataan rill) lalu mencetaknya jadi satu PDF berurutan
const ModalDocs = ({ modalDoc, toggleDoc, sppdDetail, namaUnduh, selesaiUnduh, jenisUnduh, cetakLengkap }) => {
  const baseURL = process.env.REACT_APP_FRONTEND;

  // selalu berakhiran "/" (di .env lokal tanpa "/" tautan file menjadi http://host:8000sppd/... dan diblokir browser)
  const baseURL1 = `${(process.env.REACT_APP_BASEURL || '').replace(/\/+$/, '')}/`;

  const [loading, setLoading] = useState(false);
  const [detailSppd, setDetailSppd] = useState();
  const [typeSign, setTypeSign] = useState('');

  const [typeSign2, setTypeSign2] = useState('');

  // penanda tangan menurut jenis langkah; pemohon yang tidak ada di daftar approval (pelaksana tamu bukan karyawan)
  // memakai nama dan jabatan pelaksana SPPD agar tidak tertulis 'undefined'
  const ambilTtd = (tipe) =>
    (detailSppd?.approval || []).find((a) => a.type === tipe) ||
    (tipe === 'pemohon' ? { first_name: detailSppd?.nama, position_name: detailSppd?.jabatan, status: null } : undefined);

  dayjs.locale('id');
  const api = useAxios();
  const qrCodeRef = useRef();
  const qrCodeRef2 = useRef();
  const kindRef = useRef('');
  const unduhJalan = useRef(false);
  const ambilRef = useRef(null); // bila terisi, dokumen yang dibuat dikirim ke fungsi ini (base64) alih-alih dibuka di tab baru (cetak lengkap)

  useEffect(() => {
    if (modalDoc && sppdDetail) {
      api.get(`dapi/sppd/pengajuan/${sppdDetail?.id}`).then((res) => {
        setDetailSppd(res.data.data);
        console.log(res.data.data);
      });
    } else {
      setDetailSppd(null);
    }
    console.log(detailSppd);
  }, [modalDoc, sppdDetail]);

  // ---- cetak lengkap (admin): pilihan dokumen, penerima di Divisi Keuangan, dan kemajuan
  const [infoCetak, setInfoCetak] = useState(null); // { penerima: [], penyerah, penerima_bawaan }
  const [pilihPenerima, setPilihPenerima] = useState('');
  const [pilihDok, setPilihDok] = useState({}); // kunci dokumen -> dicetak atau tidak
  const [prosesCetak, setProsesCetak] = useState({ jalan: false, langkah: '', galat: '', selesai: '' });

  useEffect(() => {
    if (!cetakLengkap || !modalDoc) return;
    setProsesCetak({ jalan: false, langkah: '', galat: '', selesai: '' });
    api
      .get('dapi/sppd/serah-terima/info')
      .then((res) => {
        setInfoCetak(res.data.data);
        setPilihPenerima(res.data.data?.penerima_bawaan || '');
      })
      .catch(() => setInfoCetak({ penerima: [], penyerah: null, penerima_bawaan: null, galat: true }));
  }, [cetakLengkap, modalDoc]); // eslint-disable-line react-hooks/exhaustive-deps

  const print = (html, orientationPage, head, foot, lebar, l, t, r, b, ts, opsi = {}) => {
    setLoading(false);
    let qrcode = ``;
    if (qrCodeRef.current) {
      const canvas = qrCodeRef.current.querySelector('canvas');

      if (canvas) {
        qrcode = canvas.toDataURL();
      }
    }
    const ubahHtml = (h) => htmlToPdfmake(h, {
      defaultStyles: {
        p: { margin: [0, 3, 0, -3] },
        columnGap: 0,
        td: {
          verticalAlign: 'top',
          marginBottom: -4,
        },
        ol: {
          margin: [0, 0, 0, 0],
          padding: [0, 0, 0, 0],
        },
        li: {
          marginBottom: 2,
        },
        tr: {
          margin: [-5, 0, 0, 0],
        },
        table: {
          margin: [0, 0, 0, 0],
          width: '100%',
        },
        br: {
          margin: [0, 2, 0, 0],
        },
      },
      tableAutoSize: true,
    });
    const pdfContent = ubahHtml(html);
    poles(pdfContent);
    // opsi.catatan: catatan di sisi kiri, tanda tangan di sisi kanan pada baris yang sama (satu lembar)
    let catatanKiri = null;
    if (opsi.catatan) {
      catatanKiri = ubahHtml(opsi.catatan);
      poles(catatanKiri);
    }

    const ttdBlok = {
      stack: [
        {
          text: `Banda Aceh, ${ambilTtd(ts)?.updated_at
            ? dayjs(ambilTtd(ts)?.updated_at)
              .locale('id')
              .format('DD MMMM YYYY')
            : ' . . . . . . . . '
            }`,
          style: 'normal',
        },
        {
          text: 'PT PEMBANGUNAN ACEH',
          style: 'boldText',
        },
        {
          image: `${ambilTtd(ts)?.status === 'approve'
            ? qrcode
            : image.placeholder
            }`,
          width: 60, // Sesuaikan lebar logo sesuai kebutuhan
        },
        {
          text: `${ambilTtd(ts)?.first_name}`,
          style: 'boldText',
        },
        {
          text: `${ambilTtd(ts)?.position_name}`,
          style: 'normal',
        },
      ],
      unbreakable: true, // This ensures the entire stack stays together on the same page
      margin: [0, 1],
    };

    // Create a document definition for pdfmake
    const docDefinition = {
      pageOrientation: orientationPage,
      pageSize: 'A4',
      pageMargins: [l, t, r, b],
      content: [
        pdfContent,
        opsi.catatan ? { columns: [{ width: '*', stack: [catatanKiri] }, { width: 230, alignment: 'left', ...ttdBlok }], columnGap: 10, unbreakable: true } : ttdBlok,
      ],
      styles: {
        boldText: {
          bold: true,
        },
      },
      images: html.images,
      header: (page) => {
        if (page !== 1) return { text: '' };

        return {
          image: head,
          width: lebar,
        };
      },
      footer: kakiHalaman(foot, lebar),
      defaultStyle: {
        font: 'Archivo',
        fontSize: opsi.fontSize || 10,
        color: '#000',
        ol: {
          margin: [0, 0, 0, 0],
          padding: [0, 0, 0, 0],
        },
      },
    };
    const unduhST = kindRef.current === jenisUnduh && namaUnduh;
    openSignedPdf(api, pdfMake, docDefinition, sppdDetail?.id, ts, kindRef.current, ambilRef.current ? { ambil: ambilRef.current } : unduhST ? { namaFile: namaUnduh, selesai: selesaiUnduh } : {});
  };

  const print2 = (html, orientationPage, head, foot, lebar, l, t, r, b, ts, ts2) => {
    setLoading(false);
    let qrcode = ``;
    if (qrCodeRef.current) {
      const canvas = qrCodeRef.current.querySelector('canvas');
      if (canvas) qrcode = canvas.toDataURL();
    }

    let qrcode2 = ``;
    if (qrCodeRef2.current) {
      const canvas = qrCodeRef2.current.querySelector('canvas');
      if (canvas) qrcode2 = canvas.toDataURL();
    }
    // determine approval info for the given ts (fallback to first approval)
    const appro = (ts && detailSppd?.approval?.find((a) => a.type === ts)) || detailSppd?.approval?.[0] || {};
    const topText = `Banda Aceh, ${appro?.updated_at ? dayjs(appro.updated_at).locale('id').format('DD MMMM YYYY') : ' . . . . . . . . '}`;

    const pdfContent = htmlToPdfmake(html, {
      defaultStyles: {
        p: { margin: [0, 3, 0, -3] },
        columnGap: 0,
        td: { verticalAlign: 'top', marginBottom: -4 },
        ol: { margin: [0, 0, 0, 0], padding: [0, 0, 0, 0] },
        li: { marginBottom: 2 },
        tr: { margin: [-5, 0, 0, 0] },
        table: { margin: [0, 0, 0, 0], width: '100%' },
        br: { margin: [0, 2, 0, 0] },
      },
      tableAutoSize: true,
    });
    poles(pdfContent);

    const docDefinition = {
      pageOrientation: orientationPage,
      pageSize: 'A4',
      pageMargins: [l, t, r, b],
      content: [
        pdfContent,
        { text: topText, style: 'normal', alignment: 'left', margin: [0, 0, 0, 6] },
        {
          columns: [
            {
              stack: [
                { text: 'Pemohon,', style: 'normal', alignment: 'left', marginBottom: 5 },
                {
                  image: `${ambilTtd(ts)?.status === 'approve'
                    ? qrcode
                    : image.placeholder
                    }`, width: 60, alignment: 'left'
                },
                {
                  text: `${ambilTtd(ts)?.first_name}`,
                  style: 'boldText'
                }
                , {
                  text: `${ambilTtd(ts)?.position_name}`,
                  style: 'normal',
                }
              ],
              width: 100,
              alignment: 'left',
            },

            { width: '*', text: '' },
            {
              stack: [
                { text: 'Disetujui Oleh,', style: 'normal', alignment: 'left', marginBottom: 5 },
                {
                  image: `${ambilTtd(ts2)?.status === 'approve'
                    ? qrcode2
                    : image.placeholder
                    }`, width: 60, alignment: 'left'
                },
                {
                  text: `${ambilTtd(ts2)?.first_name}`,
                  style: 'boldText',alignment: 'left'
                }
                , {
                  text: `${ambilTtd(ts2)?.position_name}`,
                  style: 'normal',alignment: 'left',
                }
              ],
              width: 100,
              alignment: 'right',
            },
          ],
          unbreakable: true,
          margin: [0, 1],
        },
      ],
      styles: { boldText: { bold: true } },
      images: html.images,
      header: (page) => {
        if (page !== 1) return { text: '' };
        return { image: head, width: lebar };
      },
      footer: kakiHalaman(foot, lebar),
      defaultStyle: {
        font: 'Archivo',
        fontSize: 10,
        color: '#000',
        ol: { margin: [0, 0, 0, 0], padding: [0, 0, 0, 0] },
      },
    };

    openSignedPdf(api, pdfMake, docDefinition, sppdDetail?.id, ts2, kindRef.current, ambilRef.current ? { ambil: ambilRef.current } : {});
  };

  const printST = () => {
    kindRef.current = 'ST';
    setLoading(true);
    setTypeSign('sign');
    let tujuans = ``;
    for (let i = 0; i < detailSppd?.tujuan_sppd?.length; i++) {
      tujuans += `<table cellpadding="5" cellspacing="0" width="100%">
        <tbody>
        <tr style="border:none">
          <td style="width: 30%; text-align: left; height:15px; vertical-align:middle!important">TUGAS</td>
          <td style="width: 70%; text-align: left;height:15px; vertical-align:middle!important">: ${detailSppd?.tujuan_sppd[i].tugas
        }</td>
        </tr>
         <tr style="border:none">
          <td style="width: 30%; text-align: left; height:15px; vertical-align:middle!important">TUJUAN</td>
          <td style="width: 70%; text-align: left;height:15px; vertical-align:middle!important">: ${detailSppd?.tujuan_sppd[i].detail_tujuan
        }</td>
        </tr>
         <tr style="border:none">
          <td style="width: 30%; text-align: left; height:15px; vertical-align:middle!important">LAMA TUGAS</td>
          <td style="width: 70%; text-align: left;height:15px; vertical-align:middle!important">: ${detailSppd?.tujuan_sppd[i].jumlah_hari
        } hari</td>
        </tr>
         <tr style="border:none">
          <td style="width: 30%; text-align: left; height:15px; vertical-align:middle!important">MULAI TUGAS</td>
          <td style="width: 70%; text-align: left;height:15px; vertical-align:middle!important">: ${dayjs(
          detailSppd?.tujuan_sppd[i].waktu_berangkat,
        )
          .locale('id')
          .format('dddd, DD MMMM YYYY HH:mm')}</td>
        </tr>
         <tr style="border:none">
          <td style="width: 30%; text-align: left; height:15px; vertical-align:middle!important">SELESAI TUGAS</td>
          <td style="width: 70%; text-align: left;height:15px; vertical-align:middle!important">:  ${dayjs(
            detailSppd?.tujuan_sppd[i].waktu_kembali,
          )
          .locale('id')
          .format('dddd, DD MMMM YYYY HH:mm')}</td>
        </tr>
        </tr>
         <tr style="border:none">
          <td style="width: 30%; text-align: left; height:15px; vertical-align:middle!important">SUMBER ANGGARAN</td>
          <td style="width: 70%; text-align: left;height:15px; vertical-align:middle!important">: ${detailSppd?.tujuan_sppd[i].sumber_biaya
        }</td>
        </tr>
        <tr style="border:none">
          <td style="width: 30%; text-align: left; height:15px; vertical-align:middle!important">NAMA PROYEK</td>
          <td style="width: 70%; text-align: left;height:15px; vertical-align:middle!important">: ${detailSppd?.tujuan_sppd[i].renbis
        }</td>
        </tr>
        </tbody>
      </table><br>`;
    }

    const html = `
        <p style="text-align:center;"><strong style="text-decoration:underline">SURAT TUGAS</strong><br>Nomor : ${detailSppd?.nomor_sppd}</p>
        <p style="text-align: justify;
  text-justify: inter-word;">${detailSppd?.narasi_st}</p>
      <table cellpadding="5" cellspacing="0" width="100%">
        <thead>
          <tr>
            <th style="width: 6%; text-align: center;height:18px; vertical-align:middle;">No</th>
            <th style="width: 47%; text-align: center;height:18px; vertical-align:middle">Nama</th>
            <th style="width: 47%; text-align: center;height:18px; vertical-align:middle">Pangkat / Jabatan</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="width: 6%; text-align: center; height:18px; vertical-align:middle!important">1</td>
            <td style="width: 47%; text-align: left; height:18px; vertical-align:middle!important">${detailSppd?.nama}</td>
            <td style="width: 47%; text-align: left;height:18px; vertical-align:middle!important">${detailSppd?.jabatan}</td>
          </tr>
        </tbody>
      </table>
      <br>${tujuans}

     `;
    setTimeout(() => {
      print(html, 'potrait', image.headSurat, image.footSurat, '595', 60, 100, 60, 80, 'sign');
    }, 2000);
  };

  // berkas pengesahan (lembar SPPD bertanda tangan) yang diunggah admin saat realisasi; satu berkas sama untuk beberapa tujuan hanya ditampilkan sekali
  const sppdBertandaTangan = (() => {
    const hasil = [];
    (detailSppd?.realisasi_biaya || []).forEach((r) => {
      const path = r.rincian?.pengesahan?.[0]?.bukti;
      if (path && !hasil.some((h) => h.path === path)) hasil.push({ path, tujuan: r.detail_tujuan });
    });

    return hasil;
  })();

  const printSPPD = () => {
    kindRef.current = 'SPPD';
    setLoading(true);
    setTypeSign('sign');

    let tujuan = ``;
    let transport = ``;
    let lama = ``;
    let maksud = ``;
    let sumber = ``;
    let paraf = ``;
    if (detailSppd?.tujuan_sppd?.length === 1) {
      tujuan = detailSppd?.tujuan_sppd[0].detail_tujuan;
      transport = detailSppd?.tujuan_sppd[0].moda;
      lama = `<table width="100%">
      <tbody>
        <tr style="border:none">
          <td style="width:35%; ">Selama</td>
          <td style="width: 65%;">: ${detailSppd?.tujuan_sppd[0].jumlah_hari} hari</td>
        </tr>
        <tr style="border:none">
          <td style="width:35%; ">Dari Tgl</td>
          <td style="width: 65%;">: ${dayjs(detailSppd?.tujuan_sppd[0].waktu_berangkat)
          .locale('id')
          .format('DD MMMM YYYY')} </td>
        </tr>
         <tr style="border:none">
          <td style="width:35%; ">s/d Tgl</td>
          <td style="width: 65%;">: ${dayjs(detailSppd?.tujuan_sppd[0].waktu_kembali)
          .locale('id')
          .format('DD MMMM YYYY')} </td>
        </tr>
      </tbody>
      </table>`;
      maksud = detailSppd?.tujuan_sppd[0].tugas;
      sumber = detailSppd?.tujuan_sppd[0].sumber_biaya;
      paraf = `<tr><td style="width: 43%;margin-bottom:5px; margin-top:4px;">
                      Tiba di\t\t :<br>
                      Tanggal\t  :<br><br>
                      Kepala \t. . . . .
                    </td>
                    <td style="width: 50%;margin-bottom:5px; margin-top:4px;">
                      Kembali dari\t:<br>
                      Tanggal\t\t\t :<br><br>
                      Kepala \t. . . . .
                    </td></tr>`;
    } else {
      tujuan = `<ol>`;
      transport = `<ol>`;
      lama = `<ol>`;
      maksud = `<ol>`;
      sumber = `<ol>`;

      for (let i = 0; i < detailSppd?.tujuan_sppd?.length; i++) {
        tujuan += `<li>${detailSppd?.tujuan_sppd[i].detail_tujuan}</li>`;
        transport += `<li>${detailSppd?.tujuan_sppd[i].moda}</li>`;
        lama += `<li><table width="100%">
      <tbody>
        <tr style="border:none">
          <td style="width:35%; ">Selama</td>
          <td style="width: 65%;">: ${detailSppd?.tujuan_sppd[i].jumlah_hari} hari</td>
        </tr>
        <tr style="border:none">
          <td style="width:35%; ">Dari Tgl</td>
          <td style="width: 65%;">: ${dayjs(detailSppd?.tujuan_sppd[i].waktu_berangkat)
            .locale('id')
            .format('DD MMMM YYYY')} </td>
        </tr>
         <tr style="border:none">
          <td style="width:35%; ">s/d Tgl</td>
          <td style="width: 65%;">: ${dayjs(detailSppd?.tujuan_sppd[i].waktu_kembali)
            .locale('id')
            .format('DD MMMM YYYY')} </td>
        </tr>
      </tbody>
      </table></li>`;
        maksud += `<li>${detailSppd?.tujuan_sppd[i].tugas}</li>`;
        sumber += `<li>${detailSppd?.tujuan_sppd[i].sumber_biaya}</li>`;
        paraf += `<tr><td style="width: 43%;margin-bottom:5px; margin-top:4px;">
                      Tiba di\t\t :<br>
                      Tanggal\t  :<br><br>
                      Kepala \t. . . . .
                    </td>
                    <td style="width: 50%;margin-bottom:5px; margin-top:4px;">
                      Kembali dari\t:<br>
                      Tanggal\t\t\t :<br><br>
                      Kepala \t. . . . .
                    </td></tr>`;
      }
      tujuan += `</ol>`;
      transport += `</ol>`;
      lama += `</ol>`;
      maksud += `</ol>`;
      sumber += `</ol>`;
    }

    const catatanDokumen = `
        <small><i>Untuk keperluan klaim biaya perjalanan dinas (SPPD), mohon agar melampirkan dokumen pendukung sebagai berikut: :
      <ul>
      <li>Invoice atau bukti pembayaran hotel</li>
    <li>E-tiket perjalanan</li>
    <li>Boarding pass</li>
    <li>Kwitansi transportasi lokal (jika ada)</li>
    <li>Kwitansi transportasi umum (jika ada)</li>
    <li>Foto Kegiatan</li>
    <li>Laporan Kegiatan</li>
      </ul></i></small><br>
    `;

    const html = `
      <p style="text-align:center;"><strong style="text-decoration:underline">SURAT PERINTAH PERJALANAN DINAS (SPPD)</strong><br>Nomor : ${detailSppd?.nomor_sppd.replaceAll(
      'ST',
      'SPPD',
    )}</p>

      <table cellpadding="5" cellspacing="0" width="100%">
        <tbody>
          <tr>
            <td style="width: 50%;border:none;">

              <table cellpadding="5" cellspacing="0" width="100%">
                <tbody>
                  <tr>
                    <td style="width:7%; margin-bottom:5px; margin-top:4px;">1.</td>
                    <td style="width: 43%;margin-bottom:5px; margin-top:4px;">Nama / Pegawai yang melaksanan perjalanan dinas </td>
                    <td style="width: 50%;margin-bottom:5px; margin-top:4px;">${detailSppd?.nama
      }</td>
                  </tr>
                  <tr>
                    <td style="width:7%; margin-bottom:5px; margin-top:4px;">2.</td>
                    <td style="width: 43%;margin-bottom:5px; margin-top:4px;">Jabatan </td>
                    <td style="width: 50%;margin-bottom:5px; margin-top:4px;">${detailSppd?.jabatan
      }</td>
                  </tr>
                  <tr>
                    <td style="width:7%; margin-bottom:5px; margin-top:4px;">3.</td>
                    <td style="width: 43%;margin-bottom:5px; margin-top:4px;">Tujuan Perjalanan Dinas </td>
                    <td style="width: 50%;margin-bottom:5px; margin-top:4px;">${tujuan}</td>
                  </tr>
                  <tr>
                    <td style="width:7%; margin-bottom:5px; margin-top:4px;">4.</td>
                    <td style="width: 43%;margin-bottom:5px; margin-top:4px;">Transportasi yang digunakan </td>
                    <td style="width: 50%;margin-bottom:5px; margin-top:4px;">${transport}</td>
                  </tr>
                  <tr>
                    <td style="width:7%; margin-bottom:5px; margin-top:4px;">5.</td>
                    <td style="width: 43%;margin-bottom:5px; margin-top:4px;">Lama Perjalanan Dinas </td>
                    <td style="width: 50%;margin-bottom:5px; margin-top:4px;">${lama}</td>
                  </tr>
                  <tr>
                    <td style="width:7%; margin-bottom:5px; margin-top:4px;">6.</td>
                    <td style="width: 43%;margin-bottom:5px; margin-top:4px;">Maksud Perjalanan Dinas </td>
                    <td style="width: 50%;margin-bottom:5px; margin-top:4px;">${maksud}</td>
                  </tr>
                  <tr>
                    <td style="width:7%; margin-bottom:5px; margin-top:4px;">7.</td>
                    <td style="width: 43%;margin-bottom:5px; margin-top:4px;">Pembebanan Biaya Perjalanan Dinas </td>
                    <td style="width: 50%;margin-bottom:5px; margin-top:4px;">${sumber}</td>
                  </tr>

                </tbody>
              </table>

            </td>

            <td style="width: 50%;border:none;">

               <table cellpadding="5" cellspacing="0" width="100%" style="margin-top:-5">
                <tbody>
                <tr style="border:none">
                    <td style="width: 7%;margin-bottom:0px; margin-top:0px; height: 0px;"></td>
                    <td style="width: 43%;margin-bottom:0px; margin-top:0px;height: 0px;"></td>
                    <td style="width: 50%;margin-bottom:0px; margin-top:0px;height: 0px;" ></td>
                  <tr>
                    <td style="width: 7%;margin-bottom:5px; margin-top:4px;" rowspan="${detailSppd?.tujuan_sppd?.length + 1
      }">8.</td>
                    <td style="width: 93%;margin-bottom:5px; margin-top:4px;" colspan="2">MENGETAHUI PEJABAT DAERAH YANG DIKUNJUNGI<br><span>Tempat Kedudukan Melaksanakan Perintah</span></td>
                  </tr>

                    ${paraf}

                   <tr>
                    <td style="width: 7%;margin-bottom:5px; margin-top:4px;" rowspan="2">9.</td>
                    <td style="width: 93%;margin-bottom:5px; margin-top:4px;" colspan="2">CATATAN</td>
                  </tr>
                   <tr>
                    <td style="width: 93%;margin-bottom:8px; margin-top:7px;" colspan="3"><i>${detailSppd?.approval.filter((a) => a.type === typeSign)[0]?.ket || '<br><br>'
      }</i></td>
                  </tr>
                </tbody>
              </table>

            </td>
          </tr>
        </tbody>
       </table>

    `;

    setTimeout(() => {
      console.log(typeSign);
      print(html, 'landscape', image.headSurat2, image.footSurat2, '860', 60, 60, 60, 70, 'sign', { catatan: catatanDokumen, fontSize: 9 });
    }, 2000);
  };

  const printRealisasi = async () => {
    kindRef.current = 'realisasi';
    setLoading(true);
    setTypeSign('verif_realisasi'); // kode QR dibuat untuk tanda tangan verifikasi realisasi
    if (detailSppd.realisasi) {
      console.log(detailSppd);

      // data realisasi lengkap dengan isi gambar bukti (hanya diambil saat mencetak lembar realisasi)
      let rbList = detailSppd.realisasi_biaya || [];
      try {
        const res = await api.get(`dapi/sppd/pengajuan/${detailSppd.id}?bukti=1`);
        rbList = res.data.data?.realisasi_biaya || rbList;
      } catch (e) {
        // tanpa gambar bukti: kolom bukti tetap tampil, lampiran gambar dilewati
      }
      const urlBerkas = (path) => `${(process.env.REACT_APP_BASEURL || '').replace(/\/+$/, '')}/sppd/${path}`;
      // bukti per biaya: nomor lampiran di tabel, isinya (gambar / tautan PDF) di bagian LAMPIRAN BUKTI
      const lampiran = [];
      const bukti = (r, kode, label) => {
        const nomor = [];
        const tambah = (lbl, path, b64) => {
          lampiran.push({ no: lampiran.length + 1, label: lbl, tujuan: r.detail_tujuan, path, b64 });
          nomor.push(lampiran.length);
        };
        // tiket yang sudah diupload divisi umum ikut dilampirkan; yang diunggah admin berupa baris rincian dan boarding pass
        const tiketUmum = kode === 'tiket' ? (detailSppd?.proses_tiket || []).filter((x) => String(x.id_tujuan) === String(r?.id_tujuan) && x.file) : [];
        tiketUmum.forEach((x) => tambah(`Tiket ${x.arah || ''} (sudah diupload divisi umum)`.replace('  ', ' '), x.file, null));
        (r?.rincian?.[kode] || []).forEach((x) => {
          if (x.bukti) tambah(`${kode === 'tiket' ? 'Tiket / Invoice - ' : ''}${x.keterangan || label} - ${rupiah(x.jumlah)}`, x.bukti, x.bukti_b64);
        });
        // tiket: tiket dan boarding pass dipasangkan dengan invoice-nya menurut urutan baris
        if (kode === 'tiket') {
          [['etiket', 'Tiket / Invoice (dokumen lanjutan)'], ['boarding', 'Boarding Pass']].forEach(([jenisBerkas, nama]) => {
            (r?.rincian?.[jenisBerkas] || []).forEach((x) => {
              if (x.bukti) tambah(`${nama}${x.keterangan ? ` - ${x.keterangan}` : ''}`, x.bukti, x.bukti_b64);
            });
          });
        }
        if (!nomor.length) return '-';

        return `Lampiran ${nomor.join(', ')}`;
      };
      // PDF mengikuti lembar "Rincian" formulir keuangan (rincianBiayaPdf); lampiran bukti ditaruh di halaman sesudahnya.
      // Nomor lampiran dibentuk lewat bukti() untuk tiap tujuan, urutannya sama seperti sebelumnya.
      const tahan = '{&quot;unbreakable&quot;:true}';
      rbList.forEach((r) => {
        bukti(r, 'tiket', 'Tiket Pesawat');
        bukti(r, 't_lokal', 'Transport Lokal');
        bukti(r, 'hotel', 'Bill Hotel');
        bukti(r, 'bbm', 'BBM');
        bukti(r, 't_umum', 'Transport Umum');
      });
      const lampiranHtml = `${lampiran.length ? `<p data-pdfmake="{&quot;pageBreak&quot;:&quot;before&quot;}" style="text-align:center;"><strong style="text-decoration:underline">LAMPIRAN BUKTI</strong><br><span style="font-size:9">Nomor SPPD : ${detailSppd?.nomor_sppd.replaceAll('ST', 'SPPD')}</span></p>${lampiran.map((l) => `<div data-pdfmake="${tahan}"><p><strong>Lampiran ${l.no}</strong> - ${l.label}<br><span style="font-size:9">Tujuan : ${l.tujuan}</span></p>${l.b64 ? `<img src="${l.b64}" style="width:320px" />` : `<p>Berkas PDF: <a href="${urlBerkas(l.path)}">${l.path.split('/').pop()}</a></p>`}<br></div>`).join('')}` : ''}`;
      const lampiranContent = lampiranHtml.trim()
        ? [htmlToPdfmake(lampiranHtml, { defaultStyles: { p: { margin: [0, 3, 0, 3] }, table: { margin: [0, 0, 0, 0], width: '100%' } }, tableAutoSize: true })]
        : [];
      const logoPdf = await new Promise((selesai) => {
        fetch(logoRincianBiaya)
          .then((r) => r.blob())
          .then((blob) => {
            const baca = new FileReader();
            baca.onload = () => selesai(baca.result);
            baca.readAsDataURL(blob);
          });
      });
      const orang = (tipe) => ({ nama: ambilTtd(tipe)?.first_name, jabatan: ambilTtd(tipe)?.position_name });
      // kode QR TTE seperti dokumen lama: berlaku bila langkah verifikasi realisasi sudah disetujui, selain itu placeholder.
      // Kode QR dirender tersembunyi dan baru menyesuaikan jenis tanda tangan setelah state diperbarui, jadi diberi jeda dulu.
      await new Promise((selesai) => {
        setTimeout(selesai, 1200);
      });
      let qrVerifikasi = image.placeholder;
      if (ambilTtd('verif_realisasi')?.status === 'approve' && qrCodeRef.current) {
        const kanvas = qrCodeRef.current.querySelector('canvas');
        if (kanvas) qrVerifikasi = kanvas.toDataURL();
      }
      const docDefinition = docRincianBiayaPdf({ ...detailSppd, realisasi_biaya: rbList }, logoPdf, { verifikasi: orang('verif_realisasi'), qrVerifikasi, tanggal: ambilTtd('verif_realisasi')?.status === 'approve' ? ambilTtd('verif_realisasi')?.updated_at : undefined }, lampiranContent);
      setLoading(false);
      openSignedPdf(api, pdfMake, docDefinition, detailSppd?.id, 'verif_realisasi', kindRef.current);
    } else {
      alert('error', 'Data Realisasi Belum Ada');
      setLoading(false);
    }
  };

  // cetak surat penambahan hari untuk SATU extend; penyetujunya diambil dari langkah bertipe extend-<no_urut> (extend lama: 'extend')
  const printekstend = (detailektend) => {
    const tipeApproval = detailektend?.tipe_approval || 'extend';
    kindRef.current = `extend-${detailektend?.id}`;
    setLoading(true);
    setTypeSign(tipeApproval);
    const ekstenddata = detailSppd?.approval?.find((f) => f.type === tipeApproval);

    const html = `<p style="text-align:center;"><strong style="text-decoration:underline">SURAT PERNYATAAN PENAMBAHAN HARI</strong><br>Nomor SPPD : ${detailSppd?.nomor_sppd.replaceAll(
      'ST',
      'SPPD',
    )}</p><br>

      <p>Yang Bertanda Tangan di Bawah ini</p>
      <table cellpadding="5" cellspacing="0" width="100%" >
        <tbody>
          <tr>
            <td style="width:20%;margin-bottom:0px; margin-top:0px; border:none">Nama</td </td>
            <td style="width:80%;margin-bottom:0px; margin-top:0px;border:none" >: ${ekstenddata?.first_name
      }</td>
          </tr>
          <tr>
            <td style="width:80%;margin-bottom:0px; margin-top:0px; border:none">Jabatan</td </td>
            <td style="width:70%;margin-bottom:0px; margin-top:0px;border:none" >: ${ekstenddata?.position_name
      }</td>
          </tr>
        </tbody>
      </table>
      <p style="text-align:justify; line-height:1.3; margin-top:-3">
        Dengan ini menyatakan bahwa atas nama <strong>${detailSppd?.nama}</strong> Jabatan <strong>${detailSppd?.jabatan}</strong> sesuai dengan Surat Tugas Nomor <strong>${detailSppd?.nomor_sppd}</strong> tanggal ${dayjs(detailSppd?.approval?.find((f) => f.type === 'sign')?.updated_at).format('DD MMMM YYYY')} melakukan penambahan perjalanan dinas selama
        ${detailektend?.start && detailektend?.end ? dayjs(detailektend?.end).diff(dayjs(detailektend?.start), 'day') + 1 : '-'} hari mulai  tanggal ${dayjs(detailektend?.start).format('DD MMMM YYYY')} - ${dayjs(detailektend?.end).format('DD MMMM YYYY')} dikarenakan ${detailektend?.alasan}.
      </p>
      <p style="text-align:justify; line-height:1.3; margin-top:-3">
        Demikian surat pernyataan ini dibuat dengan sebenarnya untuk ditindaklanjuti sebagaimana mestinya.
      </p>

   `;
    setTimeout(() => {
      print(
        html,
        'potrait',
        image.headSurat,
        image.footSurat,
        '595',
        60,
        80,
        60,
        80,
        tipeApproval,
      );
    }, 2000);

  };

  const printBiaya = () => {
    kindRef.current = 'biaya';
    setLoading(true);
    setTypeSign('verifikasi_biaya');
    let tets = ``;
    for (let i = 0; i < detailSppd?.tujuan_sppd?.length; i++) {
      let termin = ``;
      // termin='ete';
      // console.log( detailSppd?.tujuan_sppd[i]?.termin?.length)

      termin = `
        <tr>
         <td style="width:12%;margin-bottom:5px; margin-top:4px;background-color:#eef2f7"><strong>Termin</strong></td>
         <td style="width:30%;margin-bottom:5px; margin-top:4px;background-color:#eef2f7"><strong>Tanggal Bayar</strong></td>
         <td style="width:28%;margin-bottom:5px; margin-top:4px;background-color:#eef2f7"><strong>Periode</strong></td>
         <td style="width:30%;margin-bottom:5px; margin-top:4px;background-color:#eef2f7"><strong>Jumlah</strong></td>
        </tr>`;
      for (let j = 0; j < detailSppd?.tujuan_sppd[i]?.termin?.length; j++) {
        termin += `
        <tr>
         <td style="margin-bottom:5px; margin-top:4px; border-right:none;border-left:none">${detailSppd?.tujuan_sppd[i]?.termin[j]?.no ?? (detailSppd?.tujuan_sppd[i]?.termin[j]?.id + 1)}</td>
         <td style="margin-bottom:5px; margin-top:4px; border-right:none;border-left:none">${dayjs(detailSppd?.tujuan_sppd[i]?.termin[j]?.tgl_bayar).format('DD MMMM YYYY')}</td>
         <td style="margin-bottom:5px; margin-top:4px; border-right:none;border-left:none">${detailSppd?.tujuan_sppd[i]?.termin[j]?.keterangan || ''}</td>
         <td style="margin-bottom:5px; margin-top:4px; border-right:none;border-left:none">${rupiah(detailSppd?.tujuan_sppd[i]?.termin[j]?.jumlah)}</td>
        </tr>`;
      }

      tets += `<li style="margin-bottom:10px;">


      <table cellspacing="0" width="100%" style="margin-top:-17">
        <tbody>
          <tr>
            <td style="width:48%;margin-bottom:5px; margin-top:4px; border-right:none;border-left:none">Jenis Perjalanan Dinas</td </td>
            <td style="width:50%;margin-bottom:5px; margin-top:4px;border-left:none;border-right:none" >: ${detailSppd?.tujuan_sppd[i]?.jenis_sppd
        }</td>
          </tr>
          <tr>
            <td style="width:48%;margin-bottom:5px; margin-top:4px; border-right:none;border-left:none">Kategori</td </td>
            <td style="width:50%;margin-bottom:5px; margin-top:4px;border-left:none;border-right:none" >: ${detailSppd?.tujuan_sppd[i]?.categori_sppd
        }</td>
          </tr>
           <tr>
            <td style="width:48%;margin-bottom:5px; margin-top:4px; border-right:none;border-left:none">Detail Tujuan</td </td>
            <td style="width:50%;margin-bottom:5px; margin-top:4px;border-left:none;border-right:none" >: ${detailSppd?.tujuan_sppd[i]?.detail_tujuan
        }</td>
          </tr>
          <tr>
            <td style="width:48%;margin-bottom:5px; margin-top:4px; border-right:none;border-left:none">Sumber Biaya</td </td>
            <td style="width:50%;margin-bottom:5px; margin-top:4px;border-left:none;border-right:none" >: ${detailSppd?.tujuan_sppd[i]?.sumber_biaya
        }</td>
          </tr>
          <tr>
            <td style="width:48%;margin-bottom:5px; margin-top:4px; border-right:none;border-left:none">RKAP</td </td>
            <td style="width:50%;margin-bottom:5px; margin-top:4px;border-left:none;border-right:none" >: ${detailSppd?.tujuan_sppd[i]?.renbis || '-'
        }</td>
          </tr>
          <tr>
            <td style="width:48%;margin-bottom:5px; margin-top:4px; border-right:none;border-left:none">Waktu Berangkat</td </td>
            <td style="width:50%;margin-bottom:5px; margin-top:4px;border-left:none;border-right:none" >: ${dayjs(
          detailSppd?.tujuan_sppd[i]?.waktu_berangkat,
        )
          .locale('id')
          .format('dddd, DD MMMM YYYY HH:mm')} (${detailSppd?.tujuan_sppd[i].rate_wb * 100
        }%*)</td>
          </tr>
          <tr>
            <td style="width:48%;margin-bottom:5px; margin-top:4px; border-right:none;border-left:none">Waktu Kembali</td </td>
            <td style="width:50%;margin-bottom:5px; margin-top:4px;border-left:none;border-right:none" >: ${dayjs(
          detailSppd?.tujuan_sppd[i]?.waktu_kembali,
        )
          .locale('id')
          .format('dddd, DD MMMM YYYY HH:mm')} (${detailSppd?.tujuan_sppd[i].rate_wt * 100
        }%*)</td>
          </tr>
        </tbody>
      </table>

      <table cellspacing="0" width="100%" style="margin-top:4">
        <tbody>
          <tr>
            <td style="width:34%;margin-bottom:5px; margin-top:4px;background-color:#eef2f7"><strong>Komponen Biaya</strong></td>
            <td style="width:24%;margin-bottom:5px; margin-top:4px;background-color:#eef2f7"><strong>Perkiraan Biaya</strong></td>
            <td style="width:12%;margin-bottom:5px; margin-top:4px;background-color:#eef2f7"><strong>Uang Muka</strong></td>
            <td style="width:30%;margin-bottom:5px; margin-top:4px;background-color:#eef2f7"><strong>Jumlah Uang Muka</strong></td>
          </tr>
          ${(detailSppd?.tujuan_sppd[i]?.rincian_uang_muka?.komponen || [])
            .map(
              (k) => `<tr>
            <td style="margin-bottom:5px; margin-top:4px; border-right:none;border-left:none">${k.nama}${k.catatan ? ` (${k.catatan})` : ''}</td>
            <td style="margin-bottom:5px; margin-top:4px; border-right:none;border-left:none">${k.kode === 'hotel' && !(k.dasar > 0) && detailSppd?.tujuan_sppd[i]?.share_with ? `Sharing dengan SPPD No. ${detailSppd?.tujuan_sppd[i]?.share_label}` : teksKomponen(detailSppd?.tujuan_sppd[i], k, 'dasar', rupiah)}</td>
            <td style="margin-bottom:5px; margin-top:4px; border-right:none;border-left:none">${k.persen}%</td>
            <td style="margin-bottom:5px; margin-top:4px; border-right:none;border-left:none">${teksKomponen(detailSppd?.tujuan_sppd[i], k, 'jumlah', rupiah)}</td>
          </tr>`,
            )
            .join('')}
          <tr>
            <td style="margin-bottom:5px; margin-top:4px; border-right:none;border-left:none"><strong>Total</strong></td>
            <td style="margin-bottom:5px; margin-top:4px; border-right:none;border-left:none"><strong>${teksTotalTujuan(detailSppd?.tujuan_sppd[i], detailSppd?.tujuan_sppd[i]?.total_biaya, rupiah)}</strong></td>
            <td style="margin-bottom:5px; margin-top:4px; border-right:none;border-left:none"></td>
            <td style="margin-bottom:5px; margin-top:4px; border-right:none;border-left:none"><strong>${teksTotalTujuan(detailSppd?.tujuan_sppd[i], detailSppd?.tujuan_sppd[i]?.uang_muka, rupiah)}</strong></td>
          </tr>
        </tbody>
      </table>
      <p style="font-size:10px">Tiket : ${detailSppd?.tujuan_sppd[i]?.rincian_uang_muka?.tiket?.ada ? `${rupiah(detailSppd.tujuan_sppd[i].rincian_uang_muka.tiket.jumlah)} (biaya aktual, dibayar ke vendor, tidak termasuk uang muka)` : 'biaya aktual, dibayar ke vendor (tidak termasuk uang muka)'}</p>

      ${kursHtml(detailSppd?.tujuan_sppd[i])}

      ${detailSppd?.tujuan_sppd[i]?.rincian_uang_muka?.termin_aktif === false ? '' : `      <div data-pdfmake="{&quot;unbreakable&quot;:true}">
      <p style="margin-top:8"><strong>Termin Pembayaran Uang Muka${detailSppd?.tujuan_sppd?.length > 1 ? ` - ${detailSppd?.tujuan_sppd[i]?.detail_tujuan}` : ''}</strong></p>
        <table cellspacing="0" width="100%" style="margin-top:4">
        <tbody>
        ${termin}
        </tbody>
      </table>
      </div>
`}

    </li>`;
    }

    const html = `<p style="text-align:center;"><strong style="text-decoration:underline">PENGAJUAN BIAYA PERJALANAN DINAS</strong><br>Nomor SPPD : ${detailSppd?.nomor_sppd.replaceAll(
      'ST',
      'SPPD',
    )}</p><br>

      <table cellpadding="5" cellspacing="0" width="100%">
        <tbody>
          <tr>
            <td style="width:50%;margin-bottom:5px; margin-top:4px; border-right:none">Nomor Pengajuan</td </td>
            <td style="width:50%;margin-bottom:5px; margin-top:4px;border-left:none" >: ${detailSppd?.nomor_sppd
      }</td>
          </tr>
          <tr>
            <td style="width:50%;margin-bottom:5px; margin-top:4px; border-right:none">Internal / Eksternal</td </td>
            <td style="width:50%;margin-bottom:5px; margin-top:4px;border-left:none" >: ${detailSppd?.pihak_name
      }</td>
          </tr>
          <tr>
            <td style="width:50%;margin-bottom:5px; margin-top:4px; border-right:none">ID Karyawan</td </td>
            <td style="width:50%;margin-bottom:5px; margin-top:4px;border-left:none" >: ${detailSppd?.employe_id
      }</td>
          </tr>
          <tr>
            <td style="width:50%;margin-bottom:5px; margin-top:4px; border-right:none">Nama Yang Melakukan Perjalanan Dinas</td </td>
            <td style="width:50%;margin-bottom:5px; margin-top:4px;border-left:none" >: ${detailSppd?.nama
      }</td>
          </tr>
          <tr>
            <td style="width:50%;margin-bottom:5px; margin-top:4px; border-right:none">Jabatan</td </td>
            <td style="width:50%;margin-bottom:5px; margin-top:4px;border-left:none" >: ${detailSppd?.jabatan
      }</td>
          </tr>
          <tr>
            <td style="width:50%;margin-bottom:5px; margin-top:4px; border-right:none">Golongan / Rate</td </td>
            <td style="width:50%;margin-bottom:5px; margin-top:4px;border-left:none" >: ${detailSppd?.golongan
      }</td>
          </tr>
          <tr>
            <td style="width:50%;margin-bottom:5px; margin-top:4px; border-right:none">Diajukan pada</td </td>
            <td style="width:50%;margin-bottom:5px; margin-top:4px;border-left:none" >: ${dayjs(
        detailSppd?.created_at,
      )
        .locale('id')
        .format('dddd, DD MMMM YYYY HH:mm')}</td>
          </tr>
        </tbody>
      </table>
    <table width="100%">
      <tbody>
      <tr>
        <td style="width:100%; margin-top:7px"><strong>TUJUAN SPPD</strong><br>
        <ol style="margin-top:-15;margin-bottom:-10">
    ${tets}
          </ol>
          <p><strong>TOTAL SEMUA PERKIRAAN BIAYA : ${gabungUang(detailSppd, detailSppd?.perkiraan_total, rupiah)}**</strong>
          <br/>
          <span>Total Semua Uang Muka : ${gabungUang(detailSppd, detailSppd?.uang_muka, rupiah)}***</span>
          </p>
          ${catatanBelumVerifikasiHtml(detailSppd)}

          <span style="font-size:10px; font-style:italic">* Persentase Rate hitungan biaya sesuai jam berangkat / tiba<br>
          ** Perkiraan biaya ini tidak termasuk tiket <br>*** Uang Muka = uang makan 100% + transportasi lokal 100% + hotel 100% + BBM 100% dari perkiraan biaya; komponen lain 0%; hotel dihitung per malam (jumlah hari - 1). Tiket dibayar sesuai biaya aktual. SPPD lebih dari 4 hari dibayar bertahap per 4 hari.</span>
      </td>
     </tr>
    </tbody>
   </table>
        <br>
      `;
    setTimeout(() => {
      print(
        html,
        'potrait',
        image.headSurat,
        image.footSurat,
        '595',
        60,
        80,
        60,
        80,
        'verifikasi_biaya',
      );
    }, 2000);
  };

  // teks rentang tanggal Hotel 30%: "01 - 02 November 2026", beberapa rentang digabung "..., ... dan ..."
  const teksRentangHotel = (daftar) => {
    const satu = (r) => {
      const m = dayjs(r.mulai).locale('id');
      const h = dayjs(r.selesai).locale('id');
      if (m.isSame(h, 'day')) return m.format('DD MMMM YYYY');
      if (m.isSame(h, 'month')) return `${m.format('DD')} - ${h.format('DD MMMM YYYY')}`;

      return `${m.format('DD MMMM YYYY')} - ${h.format('DD MMMM YYYY')}`;
    };
    const teks = daftar.map(satu);

    return teks.length > 1 ? `${teks.slice(0, -1).join(', ')} dan ${teks[teks.length - 1]}` : teks[0] || '-';
  };

  // satu dokumen Surat Keterangan untuk seluruh tujuan yang mengajukan Hotel 30% (tiap tujuan boleh punya beberapa rentang tanggal)
  const printHotelTigap = () => {
    const klaim = (detailSppd?.tujuan_sppd || [])
      .filter((t) => t?.tigapuluh)
      .map((t) => ({
        id: t.id,
        tujuan: t.detail_tujuan,
        rentang: Array.isArray(t.tigapuluh.rentang) && t.tigapuluh.rentang.length ? t.tigapuluh.rentang : [{ mulai: t.tigapuluh.mulai, selesai: t.tigapuluh.selesai }],
      }));
    if (!klaim.length) {
      alert('error', 'Belum ada pengajuan Hotel 30%');

      return;
    }
    // satu tujuan satu rentang tetap memakai nama berkas lama (hotel-<id>) agar dokumen yang sudah ditandatangani tetap dipakai;
    // selain itu nama berkas mengikuti isi (tujuan dan tanggal) supaya perubahan tanggal tidak memakai berkas lama
    if (klaim.length === 1 && klaim[0].rentang.length === 1) {
      kindRef.current = `hotel-${klaim[0].id}`;
    } else {
      const isi = JSON.stringify(klaim.map((k) => [k.id, k.rentang.map((r) => [r.mulai, r.selesai])]));
      let hash = 5381;
      for (let i = 0; i < isi.length; i += 1) hash = (hash * 33 + isi.charCodeAt(i)) % 4294967296;
      kindRef.current = `hotel-gabungan-${hash.toString(36)}`;
    }
    setLoading(true);
    setTypeSign('pemohon');
    setTypeSign2('approval_hotel');
    const tanggalST = dayjs(detailSppd?.mulai_tugas).locale('id').format('DD MMMM YYYY');
    const permohonan = 'memohon untuk persetujuan pembayaran sebesar 30% dari standar anggaran penginapan yang sudah ditetapkan oleh perusahaan.';
    // satu tujuan: satu kalimat; beberapa tujuan: daftar bernomor (tujuan dan tanggalnya) lalu kalimat permohonan
    const kalimatTanggal =
      klaim.length === 1
        ? `pada tanggal ${teksRentangHotel(klaim[0].rentang)}, ${permohonan}</p>`
        : `pada tanggal berikut:</p>${klaim
            .map((k, i) => `<p style="margin-left:20px">${i + 1}. ${k.tujuan}: ${teksRentangHotel(k.rentang)}</p>`)
            .join('')}<p>Memohon untuk persetujuan pembayaran sebesar 30% dari standar anggaran penginapan yang sudah ditetapkan oleh perusahaan.</p>`;
    const html = `<p style="text-align:center;"><strong style="text-decoration:underline">SURAT KETERANGAN</strong></p>
    <p>Yang bertanda tangan di bawah ini :</p>
    <table cellpadding="5" cellspacing="0" width="100%">
        <tbody>
        <tr style="border:none">
          <td style="width: 30%; text-align: left; height:15px; vertical-align:middle!important">Nama</td>
          <td style="width: 70%; text-align: left;height:15px; vertical-align:middle!important">: ${detailSppd?.nama}</td>
        </tr>
        <tr style="border:none">
          <td style="width: 30%; text-align: left; height:15px; vertical-align:middle!important">Jabatan</td>
          <td style="width: 70%; text-align: left;height:15px; vertical-align:middle!important">: ${detailSppd?.jabatan}</td>
        </tr>
        </tbody>
      </table>

    <p>Bahwa dalam melaksanakan Surat Tugas Nomor : ${detailSppd?.nomor_sppd} tanggal ${tanggalST} benar adanya tidak menginap di Hotel/Tempat Penginapan ${kalimatTanggal}
    <p>Demikian surat keterangan ini kami buat dengan sebenarnya untuk disetujui sebagaimana mestinya.</p>

      `;
    setTimeout(() => {
      print2(
        html,
        'potrait',
        image.headSurat,
        image.footSurat,
        '595',
        60,
        80,
        60,
        80,
        'pemohon',
        'approval_hotel',
      );
    }, 2000);
  };

  // ---- cetak lengkap: urutan dokumen mengikuti permintaan; dokumen yang tidak ada pada SPPD ini tidak bisa dipilih
  const daftarCetak = () => {
    const tujuan = detailSppd?.tujuan_sppd || [];
    const extend = (detailSppd?.ekstend || []).filter((x) => x.status_approval !== 'dibatalkan');
    const adaRill = (detailSppd?.realisasi_biaya || []).some((r) => (r.rincian?.pernyataan || []).some((b) => b.bukti));

    return [
      { kunci: 'serah', label: 'Serah terima dokumen', ada: true },
      { kunci: 'st', label: 'Surat Tugas (ST)', ada: true },
      { kunci: 'laporan', label: 'Laporan kegiatan dan foto', ada: !!detailSppd?.realisasi?.doc_file },
      { kunci: 'extend', label: extend.length > 1 ? `Surat penambahan hari / extend (${extend.length})` : 'Surat penambahan hari / extend', ada: extend.length > 0 },
      { kunci: 'hotel30', label: 'Surat permohonan hotel 30%', ada: tujuan.some((t) => t.tigapuluh) },
      { kunci: 'rill', label: 'Surat pernyataan rill', ada: adaRill },
    ];
  };

  // semua dokumen yang ada terpilih sebagai bawaan begitu detail SPPD termuat
  useEffect(() => {
    if (cetakLengkap && modalDoc && detailSppd) setPilihDok(Object.fromEntries(daftarCetak().map((d) => [d.kunci, d.ada])));
  }, [cetakLengkap, modalDoc, detailSppd]); // eslint-disable-line react-hooks/exhaustive-deps

  // jalankan salah satu fungsi cetak di atas, tetapi PDF-nya diambil (base64) dan tidak dibuka di tab baru
  const ambilDokumen = (jalankan) =>
    new Promise((selesai, gagal) => {
      const batas = setTimeout(() => {
        ambilRef.current = null;
        gagal(new Error('Dokumen terlalu lama dibuat.'));
      }, 90000);
      ambilRef.current = (b64) => {
        clearTimeout(batas);
        ambilRef.current = null;
        selesai(b64);
      };
      jalankan();
    });

  const cetakLengkapJalan = async () => {
    const daftar = daftarCetak().filter((d) => d.ada && pilihDok[d.kunci]);
    if (daftar.length === 0) {
      alert('error', 'Pilih minimal satu dokumen untuk dicetak.');
      return;
    }
    const penerima = (infoCetak?.penerima || []).find((x) => x.employe_id === pilihPenerima);
    if (daftar.some((d) => d.kunci === 'serah') && !penerima) {
      alert('error', 'Pilih yang menerima di Divisi Keuangan terlebih dahulu.');
      return;
    }
    // tab dibuka sekarang (saat tombol ditekan) supaya tidak diblokir peramban; isinya diisi setelah semua dokumen siap
    const jendela = siapkanTab('Menyiapkan dokumen...');
    const hasil = [];
    const ikut = [];
    const lewat = [];
    const kabar = (langkah) => setProsesCetak({ jalan: true, langkah, galat: '', selesai: '' });
    try {
      kabar('Menyiapkan dokumen...');
      const butuhBerkas = daftar.some((d) => d.kunci === 'laporan' || d.kunci === 'rill');
      const berkas = butuhBerkas ? (await api.get(`dapi/sppd/pengajuan/${detailSppd.id}/berkas-cetak`)).data.data || {} : {};
      const dariBerkas = (b, nama) => {
        if (b?.b64) {
          hasil.push({ tipe: b.tipe, b64: b.b64, nama: b.nama });
          ikut.push(nama);
        } else lewat.push(`${nama}${b?.dilewati ? ` (${b.dilewati})` : ' (berkas tidak ditemukan)'}`);
      };
      for (let i = 0; i < daftar.length; i += 1) {
        const d = daftar[i];
        kabar(`Menyiapkan ${d.label} (${i + 1}/${daftar.length})...`);
        if (d.kunci === 'serah') {
          const def = docSerahTerima({ detail: detailSppd, baris: barisSerahTerima(detailSppd), penyerah: infoCetak?.penyerah, penerima });
          // eslint-disable-next-line no-await-in-loop
          const b64 = await new Promise((ok) => {
            pdfMake.createPdf(def).getBase64(ok);
          });
          hasil.push({ tipe: 'application/pdf', b64, nama: 'serah-terima' });
          ikut.push(d.label);
        } else if (d.kunci === 'st') {
          // eslint-disable-next-line no-await-in-loop
          hasil.push({ tipe: 'application/pdf', b64: await ambilDokumen(printST), nama: 'st' });
          ikut.push(d.label);
        } else if (d.kunci === 'laporan') dariBerkas(berkas.laporan, d.label);
        else if (d.kunci === 'extend') {
          const daftarExtend = (detailSppd?.ekstend || []).filter((x) => x.status_approval !== 'dibatalkan');
          for (let n = 0; n < daftarExtend.length; n += 1) {
            // eslint-disable-next-line no-await-in-loop
            hasil.push({ tipe: 'application/pdf', b64: await ambilDokumen(() => printekstend(daftarExtend[n])), nama: `extend-${n + 1}` });
          }
          ikut.push(d.label);
        } else if (d.kunci === 'hotel30') {
          // eslint-disable-next-line no-await-in-loop
          hasil.push({ tipe: 'application/pdf', b64: await ambilDokumen(printHotelTigap), nama: 'hotel30' });
          ikut.push(d.label);
        } else if (d.kunci === 'rill') dariBerkas(berkas.pernyataan, d.label);
      }
      if (hasil.length === 0) throw new Error('Tidak ada dokumen yang dapat digabung.');
      kabar('Menggabungkan dokumen...');
      const { default: gabungkanPdf } = await import('./gabungPdf');
      const gabung = await gabungkanPdf(hasil);
      const url = URL.createObjectURL(new Blob([gabung], { type: 'application/pdf' }));
      const cara = tampilkanBerkas(jendela, url, `${String(detailSppd?.nomor_sppd || 'sppd').replace(/[^\w.-]+/g, '-')}.pdf`);
      setProsesCetak({ jalan: false, langkah: '', galat: '', selesai: `${cara === 'tab' ? 'Terbuka di tab baru' : 'Diunduh'}: ${ikut.join(', ')}.${lewat.length ? ` Dilewati: ${lewat.join('; ')}.` : ''}` });
    } catch (e) {
      tutupTab(jendela);
      setLoading(false);
      setProsesCetak({ jalan: false, langkah: '', galat: e?.response?.data?.message || e?.message || 'Dokumen gagal dibuat.', selesai: '' });
    }
  };

  // mode unduh (Rekap SPPD / lembar proses Keuangan): begitu detail SPPD termuat, dokumennya dibuat dan diunduh otomatis satu kali
  useEffect(() => {
    if (!modalDoc || !namaUnduh) {
      unduhJalan.current = false;
      return;
    }
    if (detailSppd && !unduhJalan.current) {
      unduhJalan.current = true;
      if (jenisUnduh === 'biaya') printBiaya();
      else printST();
    }
  }, [modalDoc, namaUnduh, detailSppd]); // eslint-disable-line react-hooks/exhaustive-deps

  // kode QR dipakai saat membuat PDF; dirender tersembunyi
  const qrBlok = (
    <>
        <div ref={qrCodeRef} style={{ display: 'none' }}>
            <QRCode
              value={`${baseURL}verification/${detailSppd?.nomor_dokumen}?type=${typeSign}`}
              size={400}
              qrStyle="dots"
              logoImage={logo} // Ganti dengan URL logo kamu
              logoWidth={100}
              logoHeight={100}
              eyeRadius={20}
              fgColor="#0F52BA"
            />
          </div>
  
          <div ref={qrCodeRef2} style={{ display: 'none' }}>
            <QRCode
              value={`${baseURL}verification/${detailSppd?.nomor_dokumen}?type=${typeSign2}`}
              size={400}
              qrStyle="dots"
              logoImage={logo} // Ganti dengan URL logo kamu
              logoWidth={100}
              logoHeight={100}
              eyeRadius={20}
              fgColor="#0F52BA"
            />
          </div>
      </>
  );

  // mode cetak lengkap (admin): pilih dokumen dan penerima, lalu cetak jadi satu PDF berurutan
  if (cetakLengkap) {
    const daftar = daftarCetak();
    const tutup = prosesCetak.jalan ? undefined : toggleDoc;

    return (
      <>
        <Modal isOpen={modalDoc} toggle={tutup} centered>
          <ModalHeader toggle={tutup}>Cetak Dokumen Lengkap</ModalHeader>
          <ModalBody>
            {!detailSppd ? (
              <Alert color="info">Memuat data SPPD . . .</Alert>
            ) : (
              <>
                <p className="small text-muted">
                  SPPD <b>{detailSppd?.nomor_sppd}</b> a.n. {detailSppd?.nama}. Dokumen yang dicentang dicetak sebagai <b>satu PDF</b> menurut urutan di bawah dan langsung terbuka di tab baru.
                </p>
                <FormGroup tag="fieldset" className="mb-3">
                  {daftar.map((d, i) => (
                    <FormGroup check key={d.kunci} className="mb-1">
                      <Input type="checkbox" id={`cl-${d.kunci}`} disabled={!d.ada || prosesCetak.jalan} checked={!!pilihDok[d.kunci] && d.ada} onChange={(e) => setPilihDok((lama) => ({ ...lama, [d.kunci]: e.target.checked }))} />
                      <Label check for={`cl-${d.kunci}`} className={d.ada ? '' : 'text-muted'}>
                        {i + 1}. {d.label}
                        {d.ada ? '' : ' (tidak ada pada SPPD ini)'}
                      </Label>
                    </FormGroup>
                  ))}
                </FormGroup>
                {pilihDok.serah ? (
                  <>
                    <FormGroup className="mb-2">
                      <Label for="cl-penyerah" className="small mb-1">
                        Yang menyerahkan
                      </Label>
                      <Input id="cl-penyerah" bsSize="sm" readOnly value={infoCetak?.penyerah ? `${infoCetak.penyerah.nama}${infoCetak.penyerah.jabatan ? `, ${infoCetak.penyerah.jabatan}` : ''}` : ''} />
                    </FormGroup>
                    <FormGroup className="mb-2">
                      <Label for="cl-penerima" className="small mb-1">
                        Yang menerima (Divisi Keuangan)
                      </Label>
                      <Input id="cl-penerima" type="select" bsSize="sm" disabled={prosesCetak.jalan} value={pilihPenerima} onChange={(e) => setPilihPenerima(e.target.value)}>
                        <option value="">- pilih penerima -</option>
                        {(infoCetak?.penerima || []).map((x) => (
                          <option key={x.employe_id} value={x.employe_id}>
                            {x.nama} - {x.jabatan}
                          </option>
                        ))}
                      </Input>
                      {infoCetak?.galat ? <small className="text-danger">Daftar Divisi Keuangan gagal dimuat.</small> : null}
                    </FormGroup>
                  </>
                ) : null}
                {prosesCetak.jalan ? <Alert color="success">{prosesCetak.langkah || 'Memproses...'}</Alert> : null}
                {prosesCetak.galat ? <Alert color="danger">{prosesCetak.galat}</Alert> : null}
                {prosesCetak.selesai ? <Alert color="info">{prosesCetak.selesai}</Alert> : null}
              </>
            )}
          </ModalBody>
          <ModalFooter>
            <Button color="secondary" outline disabled={prosesCetak.jalan} onClick={toggleDoc}>
              Tutup
            </Button>
            <Button color="primary" disabled={!detailSppd || prosesCetak.jalan} onClick={cetakLengkapJalan}>
              {prosesCetak.jalan ? 'Memproses...' : 'Cetak'}
            </Button>
          </ModalFooter>
        </Modal>
        {qrBlok}
      </>
    );
  }

  // mode unduh ST: tanpa membuka jendela modal, hanya kode QR tersembunyi yang dibutuhkan pembuat PDF
  if (namaUnduh) {
    return modalDoc ? qrBlok : null;
  }

  return (
    <Modal isOpen={modalDoc} toggle={toggleDoc} size="xl" className="modal1 modal-docs" centered scrollable>
      <ModalHeader toggle={toggleDoc}>Cetak Dokumen SPPD</ModalHeader>
      <ModalBody className="p-3 ">
        {loading ? (
          <Alert color="success">Silakan Tunggu, Dokumen sedang diproses . . . . </Alert>
        ) : null}
        {qrBlok}
        <Row className="mt-2 d-flex justify-content-center">
          {/* <Col md={3}>
            <Card className="  mx-sm-1 p-3 col-card border border-info" onClick={detailSppd ? printPengajuan : null}>
              <Card className=" bg-info my-card border shadow text-light p-3">
                <MaterialIcon icon="description" />
              </Card>
              <div className="text-center mt-3">
                <h4 className="text-info">Pengajuan</h4>
              </div>
            </Card>
          </Col> */}
          <Col sm={6} md={3} className="mt-3">
            <Card
              className="  mx-sm-1 p-3 col-card border border-danger"
              onClick={detailSppd ? printST : null}
            >
              <Card className=" bg-danger my-card border shadow text-light p-3">
                <MaterialIcon icon="description" />
              </Card>
              <div className="text-center mt-3">
                <h4 className="text-danger">Surat Tugas</h4>
              </div>
            </Card>
          </Col>
          {/* setelah realisasi diupload: lembar SPPD yang sudah ditandatangani dan dicap pejabat yang dikunjungi (diunggah admin) yang ditampilkan, bukan hasil cetak otomatis */}
          {sppdBertandaTangan.length > 0 ? (
            sppdBertandaTangan.map((x) => (
              <Col sm={6} md={3} className="mt-3" key={`sppd-ttd-${x.path}`}>
                <a href={`${baseURL1}sppd/${x.path}`} target="_blank" rel="noreferrer">
                  <Card className="  mx-sm-1 p-3 col-card border border-success">
                    <Card className=" bg-success my-card border shadow text-light p-3">
                      <MaterialIcon icon="description" />
                    </Card>
                    <div className="text-center mt-3">
                      <h4 className="text-success">SPPD</h4>
                      {sppdBertandaTangan.length > 1 ? <small>{x.tujuan}</small> : <small>Sudah ditandatangani</small>}
                    </div>
                  </Card>
                </a>
              </Col>
            ))
          ) : (
            <Col sm={6} md={3} className="mt-3">
              <Card
                className="  mx-sm-1 p-3 col-card border border-success"
                onClick={detailSppd ? printSPPD : null}
              >
                <Card className=" bg-success my-card border shadow text-light p-3">
                  <MaterialIcon icon="description" />
                </Card>
                <div className="text-center mt-3">
                  <h4 className="text-success">SPPD</h4>
                </div>
              </Card>
            </Col>
          )}
          <Col sm={6} md={3} className="mt-3">
            <Card
              className="  mx-sm-1 p-3 col-card border border-dark"
              onClick={detailSppd ? printBiaya : null}
            >
              <Card className=" bg-dark my-card border shadow text-light p-3">
                <MaterialIcon icon="description" />
              </Card>
              <div className="text-center mt-3">
                <h4 className="text-dark">P Biaya</h4>
              </div>
            </Card>
          </Col>

          {detailSppd?.realisasi ? (
            <>
              <Col sm={6} md={3} className="mt-3">
                <Card
                  className="  mx-sm-1 p-3 col-card border border-dark"
                  onClick={detailSppd ? printRealisasi : null}
                >
                  <Card className=" bg-info my-card border shadow text-light p-3">
                    <MaterialIcon icon="description" />
                  </Card>
                  <div className="text-center mt-3">
                    <h4 className="text-info">R Biaya</h4>
                  </div>
                </Card>
              </Col>

              <Col sm={6} md={3} className="mt-3">
                <a
                  href={`${baseURL1}sppd/${detailSppd?.realisasi?.doc_file}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Card className="  mx-sm-1 p-3 col-card border border-success">
                    <Card className=" bg-success my-card border shadow text-light p-3">
                      <MaterialIcon icon="description" />
                    </Card>
                    <div className="text-center mt-3">
                      <h4 className="text-success">Laporan SPPD</h4>
                    </div>
                  </Card>
                </a>
              </Col>

              {/* daftar rincian pengeluaran riil (surat pernyataan rill): unggahan manual atau versi bertanda tangan digital */}
              {(detailSppd?.realisasi_biaya || []).map((x) => x.rincian?.pernyataan?.[0]?.bukti).find(Boolean) ? (
                <Col sm={6} md={3} className="mt-3">
                  <a
                    href={`${baseURL1}sppd/${(detailSppd?.realisasi_biaya || []).map((x) => x.rincian?.pernyataan?.[0]?.bukti).find(Boolean)}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Card className="  mx-sm-1 p-3 col-card border border-success">
                      <Card className=" bg-success my-card border shadow text-light p-3">
                        <MaterialIcon icon="description" />
                      </Card>
                      <div className="text-center mt-3">
                        <h4 className="text-success">Pernyataan Rill</h4>
                      </div>
                    </Card>
                  </a>
                </Col>
              ) : null}
            </>
          ) : null}

          {detailSppd?.proses?.filter((p) => p.as === 'umum')[0]?.file ? (
            <>
              <Col sm={6} md={3} className="mt-3">
                <a
                  href={`${baseURL1}sppd/${detailSppd?.proses?.filter((p) => p.as === 'umum')[0]?.file
                    }`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Card
                    className="  mx-sm-1 p-3 col-card border border-success"
                  >
                    <Card className=" bg-success my-card border shadow text-light p-3">
                      <MaterialIcon icon="description" />
                    </Card>
                    <div className="text-center mt-3">
                      <h4 className="text-success">Tiket</h4>
                    </div>
                  </Card>
                </a>
              </Col>
            </>
          ) : null}

          {(detailSppd?.proses_tiket || []).map((t) => (
            <Col sm={6} md={3} className="mt-3" key={`tiket-${t.id}`}>
              <a href={`${baseURL1}sppd/${t.file}`} target="_blank" rel="noreferrer">
                <Card className="  mx-sm-1 p-3 col-card border border-success">
                  <Card className=" bg-success my-card border shadow text-light p-3">
                    <MaterialIcon icon="description" />
                  </Card>
                  <div className="text-center mt-3">
                    <h4 className="text-success">Tiket {t.arah === 'pulang' ? 'Pulang' : 'Pergi'}</h4>
                    <small>{t.keterangan}</small>
                    <div>
                      <small>Rp {Number(t.harga).toLocaleString('id-ID')}</small>
                    </div>
                  </div>
                </Card>
              </a>
            </Col>
          ))}

          {(detailSppd?.proses_termin || []).map((t) => (
            <Col sm={6} md={3} className="mt-3" key={`termin-${t.id}`}>
              <a href={`${baseURL1}sppd/${t.file}`} target="_blank" rel="noreferrer">
                <Card className="  mx-sm-1 p-3 col-card border border-success">
                  <Card className=" bg-success my-card border shadow text-light p-3">
                    <MaterialIcon icon="receipt_long" />
                  </Card>
                  <div className="text-center mt-3">
                    <h4 className="text-success">Bukti Transfer Termin {t.termin}</h4>
                    <small>{rupiah(t.jumlah)}</small>
                  </div>
                </Card>
              </a>
            </Col>
          ))}

          {detailSppd?.proses?.filter((p) => p.as === 'uangmuka')[0]?.file ? (
            <>
              <Col sm={6} md={3} className="mt-3">
                <a
                  href={`${baseURL1}sppd/${detailSppd?.proses?.filter((p) => p.as === 'uangmuka')[0]?.file
                    }`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Card
                    className="  mx-sm-1 p-3 col-card border border-success"
                  >
                    <Card className=" bg-success my-card border shadow text-light p-3">
                      <MaterialIcon icon="description" />
                    </Card>
                    <div className="text-center mt-3">
                      <h4 className="text-success">Uang Muka</h4>
                    </div>
                  </Card>
                </a>
              </Col>
            </>
          ) : null}


          {detailSppd?.proses?.filter((p) => p.as === 'keuangan')[0]?.file ? (
            <>
              <Col sm={6} md={3} className="mt-3">
                <a
                  href={`${baseURL1}sppd/${detailSppd?.proses?.filter((p) => p.as === 'keuangan')[0]?.file
                    }`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Card
                    className="  mx-sm-1 p-3 col-card border border-success"
                  >
                    <Card className=" bg-success my-card border shadow text-light p-3">
                      <MaterialIcon icon="description" />
                    </Card>
                    <div className="text-center mt-3">
                      <h4 className="text-success">Bukti Bayar</h4>
                    </div>
                  </Card>
                </a>
              </Col>
            </>
          ) : null}

          {detailSppd?.ekstend?.length > 0 ? (
            <>
              {detailSppd?.ekstend?.filter((i) => i.status_approval !== 'dibatalkan').map((i) => (
                <Col sm={6} md={3} key={i.id} className="mt-3" onClick={detailSppd ? () => printekstend(i) : null}>

                  <Card
                    className="  mx-sm-1 p-3 col-card border border-success"
                  >
                    <Card className=" bg-success my-card border shadow text-light p-3">
                      <MaterialIcon icon="description" />
                    </Card>
                    <div className="text-center mt-3">
                      <h4 className="text-success">Ekstend{i.no_urut ? ` ${i.no_urut}` : ''}</h4>
                      <small>({i.detail_tujuan})</small>
                    </div>
                  </Card>
                </Col>
              ))}
            </>
          ) : null}

          {detailSppd?.tigap === true && (detailSppd?.tujuan_sppd || []).some((t) => t?.tigapuluh) ? (
            <Col sm={6} md={3} className="mt-3">
              <Card className="mx-sm-1 p-3 col-card border border-secondary" onClick={printHotelTigap}>
                <Card className="bg-secondary my-card border shadow text-light p-3">
                  <MaterialIcon icon="room" />
                </Card>
                <div className="text-center mt-3">
                  <h6 className="text-secondary">Biaya Hotel 30%</h6>
                  <small>
                    {(detailSppd?.tujuan_sppd || [])
                      .filter((t) => t?.tigapuluh)
                      .map((t) => t.detail_tujuan)
                      .join(', ')}
                  </small>
                </div>
              </Card>
            </Col>
          ) : null}

        </Row>
      </ModalBody>
    </Modal>
  );
};

ModalDocs.propTypes = {
  modalDoc: PropTypes.bool,
  toggleDoc: PropTypes.func,
  sppdDetail: PropTypes.object,
  namaUnduh: PropTypes.string,
  selesaiUnduh: PropTypes.func,
  jenisUnduh: PropTypes.string,
  cetakLengkap: PropTypes.bool,
};

ModalDocs.defaultProps = {
  namaUnduh: '',
  selesaiUnduh: undefined,
  jenisUnduh: 'ST',
  cetakLengkap: false,
};

export default ModalDocs;
