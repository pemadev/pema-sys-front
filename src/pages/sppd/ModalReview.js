import React, { useState, useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { Modal } from 'reactstrap';
import MaterialIcon from '@material/react-material-icon';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import useAxios from '../../hooks/useAxios';
import Loader from '../../layouts/loader/Loader';
import rupiah from '../../utils/rupiah';
import { alert } from '../../components/atoms/Toast';
import { jenisPersetujuan } from './labelLangkah';
import { periodeText, susunRincianAktual } from './rincianAktual';
import PemakaianRenbis from './PemakaianRenbis';
import { CATATAN_KURS_PERSETUJUAN, adaLuarNegeriBelumKurs, gabungUang, hariTeks, rincianLuarNegeri, teksHotelLn, teksTotalTujuan, teksUsd } from './kursDokumen';
import './ModalProses.css';

// selalu berakhiran "/" supaya tautan file valid walau .env tanpa "/" di akhir
const baseURL = `${(process.env.REACT_APP_BASEURL || '').replace(/\/+$/, '')}/`;

const JUDUL_DOK = { rincian: 'Daftar Rincian Biaya Aktual', st: 'Surat Tugas', hotel: 'Permohonan Hotel 30%', extend: 'Permohonan Penambahan Hari' };

const LABEL_RINCIAN = { tiket: 'Tiket Pesawat', etiket: 'Tiket', boarding: 'Boarding pass', hotel: 'Hotel', t_lokal: 'Transport Lokal', t_umum: 'Transport Umum', bbm: 'BBM', pengesahan: 'Pengesahan pejabat', pernyataan: 'Surat pernyataan rill' };

const tgl = (v, pola = 'DD MMM YYYY') => (v && dayjs(v).isValid() ? dayjs(v).locale('id').format(pola) : '-');

const Baris = ({ nama, children }) => (
  <div className="lp-baris">
    <span className="lp-baris-nama">{nama}</span>
    <span className="lp-baris-isi">{children}</span>
  </div>
);
Baris.propTypes = { nama: PropTypes.string.isRequired, children: PropTypes.node };
Baris.defaultProps = { children: '-' };

const TautanBerkas = ({ href, children }) => (
  <a className="lp-lihat lp-lihat-blok" href={href} target="_blank" rel="noreferrer">
    <MaterialIcon icon="description" /> {children}
  </a>
);
TautanBerkas.propTypes = { href: PropTypes.string.isRequired, children: PropTypes.node.isRequired };

const ModalReview = ({ modalR, toggleR, sppdDetail, refetchNumber, refetchSubmitted }) => {
  const [detailSppd, setDetailSppd] = useState();
  const [stat, setStat] = useState('approve');
  const [catatan, setCatatan] = useState('');
  const [penilaian, setPenilaian] = useState({}); // id jenis dokumen -> 'sesuai' | 'tidak' (cek dokumen dan verifikasi dokumen)
  const [mengirim, setMengirim] = useState(false);
  const [lihatDok, setLihatDok] = useState(null); // dokumen yang sedang dilihat: rincian | st | hotel | extend

  const api = useAxios();

  dayjs.locale('id');

  useEffect(() => {
    if (modalR && sppdDetail) {
      setPenilaian({});
      api.get(`dapi/sppd/pengajuan/${sppdDetail?.id}`).then((res) => {
        setDetailSppd(res.data.data);
      });
    } else {
      setDetailSppd(null);
    }
  }, [modalR, sppdDetail]);

  const tipe = detailSppd?.current_type;
  // tipe 'extend' (lama) atau 'extend-<n>' (approval per extend): hanya extend yang sedang direview yang ditampilkan
  const adalahExtend = tipe === 'extend' || /^extend-\d+$/.test(tipe || '');
  const daftarExtend = (detailSppd?.ekstend || []).filter((x) => (x.tipe_approval ? x.tipe_approval === tipe && x.status_approval !== 'dibatalkan' : true));
  const tujuan = detailSppd?.tujuan_sppd || [];
  const berangkat = tujuan.map((t) => t.waktu_berangkat).filter(Boolean).sort()[0];
  const kembali = tujuan.map((t) => t.waktu_kembali).filter(Boolean).sort().slice(-1)[0];
  const totalHari = tujuan.reduce((a, t) => a + (Number(t.jumlah_hari) || 0), 0);
  // rincian biaya hanya ditampilkan pada tahap verifikasi biaya
  const tampilBiaya = tipe === 'verifikasi_biaya';
  const adaTiket = tujuan.some((t) => t.perlu_tiket === 1);
  const tiketMandiri = !adaTiket && tujuan.some((t) => t.perlu_tiket === 2);
  const adaHotelAdmin = tujuan.some((t) => t.hotel_oleh === 'admin');
  const adaHotelTidak = tujuan.some((t) => t.hotel_oleh === 'tidak');
  const adaVendor = tujuan.some((t) => t.transport_lokal === 'vendor');
  const adaKantor = tujuan.some((t) => t.transport_lokal === 'kantor');
  const fileLaporan = detailSppd?.realisasi?.doc_file;
  // berkas pendukung per jenis dokumen checklist (id master_docs), hanya untuk dilihat pemeriksa
  const rincianBiaya = detailSppd?.realisasi_biaya || [];
  // hotel yang dibayar: nilai input dibatasi rate hotel x malam (bayar_hotel dari view realisasi_biaya); data lama tanpa kolom itu memakai input apa adanya
  const hotelDibayar = (r) => (r.bayar_hotel !== undefined && r.bayar_hotel !== null ? Number(r.bayar_hotel) || 0 : Number(r.rill_hotel) || 0);
  // Hotel 30% (bila ada pengajuan): hotel tidak dibayar 100% melainkan 30% dari rate hotel x malam; nilainya MENGGANTIKAN hotel riil pada tujuan itu
  const penyesuaianHotel30 = rincianBiaya.reduce((a2, r) => (r.hotel30 === undefined ? a2 : a2 + (Number(r.hotel30) || 0) - hotelDibayar(r)), 0);
  const namaTujuan = Object.fromEntries(tujuan.map((t) => [t.id, t.detail_tujuan]));
  // bukti realisasi biaya (dipakai lembar verifikasi realisasi): satu baris per berkas, urut menurut jenis
  const IKON_RINCIAN = { tiket: 'flight', etiket: 'confirmation_number', boarding: 'flight_takeoff', hotel: 'hotel', bbm: 'local_gas_station', t_lokal: 'local_taxi', t_umum: 'directions_bus', pengesahan: 'verified', pernyataan: 'task_alt' };
  const URUTAN_RINCIAN = Object.keys(IKON_RINCIAN);
  const dokRealisasi = [];
  rincianBiaya.forEach((r) => {
    Object.entries(r.rincian || {}).forEach(([jenis, daftarItem]) => {
      daftarItem.forEach((x) => {
        if (!x.bukti || !IKON_RINCIAN[jenis]) return;
        dokRealisasi.push({ kunci: `rin-${x.id}`, urut: URUTAN_RINCIAN.indexOf(jenis), path: x.bukti, ikon: IKON_RINCIAN[jenis], judul: LABEL_RINCIAN[jenis] || jenis, sub: [jenis === 'pernyataan' ? null : namaTujuan[r.id_tujuan], x.keterangan].filter(Boolean).join(' · '), jumlah: Number(x.jumlah) > 0 ? x.jumlah : null });
      });
    });
  });
  (detailSppd?.proses_tiket || []).forEach((t) => {
    if (t.file) dokRealisasi.push({ kunci: `tkt-${t.id}`, urut: 0, path: t.file, ikon: 'flight', judul: `Tiket ${t.arah === 'pulang' ? 'Pulang' : 'Pergi'} (divisi umum)`, sub: [namaTujuan[t.id_tujuan], t.keterangan].filter(Boolean).join(' · '), jumlah: Number(t.harga) > 0 ? t.harga : null });
  });
  dokRealisasi.sort((a2, b2) => a2.urut - b2.urut);
  // pembayaran langsung (bukan lewat pelaksana), menurut pilihan di form pengajuan:
  //   vendor = tiket yang tidak dipesan admin (transportasi lokal via vendor atau kendaraan kantor tidak dihitung di realisasi); admin = tiket dipesan admin/mandiri + hotel dipesan admin
  let bayarVendor = 0;
  let bayarAdmin = 0;
  rincianBiaya.forEach((r) => {
    const tj = tujuan.find((t) => t.id === r.id_tujuan);
    const tiket = Number(r.rill_tiket) || 0;
    if (tj?.perlu_tiket === 2) bayarAdmin += tiket;
    else bayarVendor += tiket;
    if (tj?.hotel_oleh === 'admin' && r.hotel30 === undefined) bayarAdmin += hotelDibayar(r);
  });
  const totalSemuaAktual = (Number(detailSppd?.rill_biaya) || 0) + penyesuaianHotel30;
  const totalAktualPelaksana = totalSemuaAktual - bayarVendor - bayarAdmin;
  const berkasPerDok = {};
  const tambahBerkas = (idDoc, kunci, label, path, aksi = null) => {
    berkasPerDok[idDoc] = [...(berkasPerDok[idDoc] || []), { kunci, label, path, aksi }];
  };
  const semuaExtend = (detailSppd?.ekstend || []).filter((x) => x.status_approval !== 'dibatalkan');
  if (rincianBiaya.length > 0) tambahBerkas(1, 'rincian-biaya', 'Rincian total biaya SPPD', null, 'rincian');
  if (detailSppd) tambahBerkas(3, 'surat-tugas', 'Surat Tugas', null, 'st');
  if (semuaExtend.length > 0) tambahBerkas(8, 'surat-extend', 'Surat permohonan penambahan hari', null, 'extend');
  if (tujuan.some((t) => t.tigapuluh)) tambahBerkas(9, 'surat-hotel', 'Surat permohonan hotel 30%', null, 'hotel');
  if (fileLaporan) {
    tambahBerkas(7, 'laporan-7', 'Laporan SPPD (hasil rapat/notulensi/foto)', fileLaporan);
  }
  tujuan.forEach((t) => {
    if (t.file_undangan && t.file_undangan !== '-') tambahBerkas(2, `und-${t.id}`, `Undangan: ${t.detail_tujuan}`, t.file_undangan);
  });
  const DOK_RINCIAN = { tiket: 5, etiket: 5, boarding: 5, bbm: 5, hotel: 6, t_lokal: 1, t_umum: 1, pengesahan: 4, pernyataan: 10 };
  (detailSppd?.realisasi_biaya || []).forEach((r) => {
    Object.entries(r.rincian || {}).forEach(([jenis, items]) => {
      items.forEach((x) => {
        if (x.bukti && DOK_RINCIAN[jenis]) {
          tambahBerkas(DOK_RINCIAN[jenis], `rin-${x.id}`, [LABEL_RINCIAN[jenis] || jenis, jenis === 'pernyataan' ? null : namaTujuan[r.id_tujuan], x.keterangan, x.jumlah ? rupiah(x.jumlah) : null].filter(Boolean).join(' · '), x.bukti);
        }
      });
    });
  });
  (detailSppd?.proses_tiket || []).forEach((t) => {
    if (t.file) tambahBerkas(5, `tkt-${t.id}`, `Tiket ${t.arah === 'pulang' ? 'Pulang' : 'Pergi'} (divisi umum)${t.keterangan ? ` · ${t.keterangan}` : ''}`, t.file);
  });

  // hotel dan transport lokal yang diinput melebihi batas: tampilkan yang diinput dan yang tercover
  const biayaMelebihi = rincianBiaya.flatMap((r) => {
    const hasil = [];
    if (r.bayar_hotel !== undefined && r.bayar_hotel !== null && Number(r.rill_hotel) > Number(r.bayar_hotel) + 0.5) {
      hasil.push({ kunci: `h${r.id_tujuan}`, jenis: 'Hotel', tujuan: namaTujuan[r.id_tujuan], input: r.rill_hotel, bayar: r.bayar_hotel, ket: `rate ${rupiah(r.rate_hotel)} × ${r.malam_hotel} malam` });
    }
    const tanpaTl = ['vendor', 'kantor'].includes(tujuan.find((t) => t.id === r.id_tujuan)?.transport_lokal);
    if (!tanpaTl && r.bayar_t_lokal !== undefined && r.bayar_t_lokal !== null && Number(r.fix_tr) > Number(r.bayar_t_lokal) + 0.5) {
      const hari = Number(r.rate_hari) || 0;
      const rate = hari > 0 ? Number(r.batas_t_lokal) / (hari * ((Number(r.p_tl) || 100) / 100)) : 0;
      hasil.push({ kunci: `t${r.id_tujuan}`, jenis: 'Transport lokal', tujuan: namaTujuan[r.id_tujuan], input: r.fix_tr, bayar: r.bayar_t_lokal, ket: `rate ${rupiah(rate)} × ${String(Number(hari.toFixed(2))).replace('.', ',')} hari` });
    }

    return hasil;
  });
  // dokumen yang diperiksa pada tahap cek dokumen dan verifikasi dokumen, urut menurut jenis dokumen (hanya untuk dilihat)
  const NAMA_DOK = { 1: 'Rincian biaya', 2: 'Undangan', 3: 'Surat tugas', 4: 'Pengesahan pejabat yang dikunjungi', 5: 'Tiket, kuitansi BBM, boarding pass', 6: 'Kuitansi hotel', 7: 'Hasil rapat (notulensi) dan foto', 8: 'Surat permohonan penambahan hari', 9: 'Surat permohonan hotel 30%', 10: 'Surat pernyataan rill' };
  const IKON_DOK = { 1: 'receipt_long', 2: 'event_note', 3: 'description', 4: 'verified', 5: 'flight', 6: 'hotel', 7: 'groups', 8: 'date_range', 9: 'hotel', 10: 'task_alt' };
  const dokGrup = Object.keys(NAMA_DOK).map((id) => ({ id: Number(id), nama: NAMA_DOK[id], berkas: berkasPerDok[id] || [] }));
  const tahapPeriksaNow = tipe === 'check_document' || tipe === 'verif_document';
  const adaTidakSesuai = tahapPeriksaNow && Object.values(penilaian).includes('tidak');
  // baris catatan otomatis dari penilaian "Tidak sesuai", mis. "Kuitansi hotel tidak sesuai"
  const barisOtomatis = (peta) => dokGrup.filter((g) => peta[g.id] === 'tidak').map((g) => `${g.nama} tidak sesuai`);
  const sebelumnyaTidakSesuai = useRef(false);
  useEffect(() => {
    if (adaTidakSesuai) setStat('rejected');
    else if (sebelumnyaTidakSesuai.current) setStat('approve'); // semua sudah sesuai lagi: kembali ke Terima
    sebelumnyaTidakSesuai.current = adaTidakSesuai;
  }, [adaTidakSesuai]);
  const nilaiDokumen = (id, nilai) => {
    const lama = barisOtomatis(penilaian);
    const baru = { ...penilaian, [id]: nilai };
    setPenilaian(baru);
    setCatatan((c) => {
      const manual = c
        .split(String.fromCharCode(10))
        .filter((l) => !lama.includes(l.trim()))
        .join(String.fromCharCode(10))
        .trim();

      return [...barisOtomatis(baru), ...(manual ? [manual] : [])].join(String.fromCharCode(10));
    });
  };

  const submit = async () => {
    if (stat !== 'approve' && catatan.trim() === '') {
      alert('error', 'Catatan harus diisi !');
      return;
    }
    // cek dokumen dan verifikasi dokumen: setiap dokumen yang ada harus ditandai Sesuai atau Tidak sesuai sebelum disetujui
    const tahapPeriksa = detailSppd?.current_type === 'check_document' || detailSppd?.current_type === 'verif_document';
    if (stat === 'approve' && tahapPeriksa && dokGrup.some((g) => g.berkas.length > 0 && !penilaian[g.id])) {
      alert('error', 'Tandai setiap dokumen yang ada Sesuai atau Tidak sesuai terlebih dahulu.');
      return;
    }
    setMengirim(true);
    await api
      .post(`dapi/sppd/pengajuan/review/${detailSppd?.nomor_dokumen}`, {
        status: stat,
        catatan_persetujuan: catatan,
        type: detailSppd?.current_type,
      })
      .then((res) => {
        if (res.status === 200) {
          alert('success', 'Lembar Persetujuan Berhasil');
          refetchNumber();
          refetchSubmitted();
          toggleR();
          setStat('approve');
          setCatatan('');
          setPenilaian({});
        }
      })
      .catch((err) => {
        alert('error', `${err.message}`);
      })
      .finally(() => setMengirim(false));
  };

  return (
    <>
    <Modal isOpen={modalR} toggle={toggleR} size="lg" centered scrollable fullscreen="md" contentClassName="lp">
      <div className="lp-head">
        <div className="lp-head-ikon" aria-hidden="true">
          <MaterialIcon icon="fact_check" />
        </div>
        <div className="lp-head-teks">
          <h5 className="lp-judul">Lembar Persetujuan</h5>
          <p className="lp-sub">{jenisPersetujuan(tipe)}</p>
        </div>
        <button type="button" className="lp-tutup" onClick={toggleR} aria-label="Tutup">
          <MaterialIcon icon="close" />
        </button>
      </div>

      <div className="lp-badan">
        {detailSppd ? (
          <>
            <div className="lp-jenis">
              <MaterialIcon icon="assignment_turned_in" />
              <span>Jenis persetujuan</span>
              <strong>{jenisPersetujuan(tipe)}</strong>
            </div>
            <div className="lp-bagian">
              <p className="lp-label">Ringkasan SPPD</p>
              <div className="lp-ringkas">
                <div className="lp-ringkas-no">{detailSppd.nomor_sppd || '-'}</div>
                <div className="lp-ringkas-meta">
                  {tgl(berangkat)} s.d. {tgl(kembali)}
                  {totalHari ? ` · ${totalHari} hari` : ''}
                </div>
                <div className="lp-baris-grid">
                  <Baris nama="Pelaksana">
                    <strong>{detailSppd.nama}</strong>
                    {detailSppd.jabatan ? <small className="lp-pct">{detailSppd.jabatan}</small> : null}
                  </Baris>
                  <Baris nama="Golongan / Rate">{detailSppd.golongan}</Baris>
                  <Baris nama="Internal / Eksternal">{detailSppd.pihak_name}</Baris>
                  <Baris nama="Diajukan">{tgl(detailSppd.created_at, 'DD MMM YYYY HH:mm')}</Baris>
                  <Baris nama="Aturan perusahaan">{detailSppd.dasar_ketetapan}</Baris>
                  <Baris nama="Tiket">{adaTiket ? 'Dipesan divisi umum' : tiketMandiri ? 'Dipesan admin/mandiri' : 'Tidak perlu'}</Baris>
                  {adaHotelAdmin ? <Baris nama="Hotel">Dipesan admin (tidak termasuk uang muka)</Baris> : null}
                  {adaHotelTidak ? <Baris nama="Hotel">Tidak menginap</Baris> : null}
                  {adaVendor ? <Baris nama="Transport lokal">Vendor (tidak termasuk uang muka)</Baris> : null}
                  {adaKantor ? <Baris nama="Transport lokal">Kendaraan kantor (tidak dihitung)</Baris> : null}
                </div>
              </div>
            </div>

            {/* penggunaan anggaran renbis (RKAP) yang dipilih SPPD ini, di setiap tahap approval */}
            <PemakaianRenbis idSppd={detailSppd.id} />

            <div className="lp-bagian">
              <p className="lp-label">Tujuan perjalanan ({tujuan.length})</p>
              <div className="lp-tujuan-daftar">
                {tujuan.map((t) => (
                  <div className="lp-tujuan-kartu" key={t.id}>
                    <div className="lp-rate-kepala">
                      <strong>{t.detail_tujuan}</strong>
                      <span className="lp-rate-chip">{t.categori_sppd || '-'}</span>
                    </div>
                    <div className="lp-rate-meta">
                      {tgl(t.waktu_berangkat, 'DD MMM YYYY HH:mm')} - {tgl(t.waktu_kembali, 'DD MMM YYYY HH:mm')} · {t.jumlah_hari} hari
                    </div>
                    <div className="lp-rate-meta">
                      {[t.jenis_sppd, t.moda ? `moda ${t.moda}` : null, t.sumber_biaya ? `biaya ${t.sumber_biaya}` : null].filter(Boolean).join(' · ')}
                    </div>
                    <div className="lp-rate-meta">
                      Renbis: <strong>{t.renbis || '-'}</strong>
                      {t.k_bisnis ? ` (${t.k_bisnis})` : ''}
                    </div>
                    {t.tugas ? <div className="lp-tugas">{t.tugas}</div> : null}
                    {tampilBiaya && rincianLuarNegeri(t) ? (
                    <div className="lp-biaya-grid">
                      <span>
                        Negara tujuan<b>{rincianLuarNegeri(t).negara} ({rincianLuarNegeri(t).benua})</b>
                      </span>
                      <span>
                        Uang harian<b>{teksUsd(rincianLuarNegeri(t).tarifUsd)} x {hariTeks(rincianLuarNegeri(t).hari)} hari</b>
                      </span>
                      <span>
                        Uang muka (uang harian)<b>{teksUsd(rincianLuarNegeri(t).usd)}</b>
                      </span>
                      <span>
                        Hotel (rate luar provinsi)<b>{teksHotelLn(t, rupiah)}</b>
                      </span>
                    </div>
                    ) : null}
                    {tampilBiaya && !rincianLuarNegeri(t) ? (
                    <div className="lp-biaya-grid">
                      <span>
                        Uang makan<b>{rupiah(t.fix_um)}</b>
                      </span>
                      <span>
                        Uang saku<b>{rupiah(t.fix_us)}</b>
                      </span>
                      <span>
                        Transport lokal<b>{rupiah(t.fix_tl)}</b>
                      </span>
                      <span>
                        Hotel<b>{Number(t.fix_hotel) > 0 ? rupiah(t.fix_hotel) : `Sharing${t.share_label ? ` SPPD ${t.share_label}` : ''}`}</b>
                      </span>
                    </div>
                    ) : null}
                    {t.file_undangan && t.file_undangan !== '-' ? (
                      <TautanBerkas href={`${baseURL}sppd/${t.file_undangan}`}>Dokumen dasar ({t.dasar_sppd})</TautanBerkas>
                    ) : null}
                    {tampilBiaya ? (
                      <div className="lp-subtotal">
                        <span>Perkiraan biaya</span>
                        <strong>{teksTotalTujuan(t, t.total_biaya, rupiah)}</strong>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
              {tampilBiaya ? (
              <div className="lp-total-kartu">
                <div>
                  <span>Total perkiraan biaya</span>
                  <strong>{gabungUang(detailSppd, detailSppd.perkiraan_total, rupiah)}</strong>
                </div>
                <div>
                  <span>Uang muka</span>
                  <strong>{gabungUang(detailSppd, detailSppd.uang_muka, rupiah)}</strong>
                </div>
              </div>
              ) : null}
              {tampilBiaya ? (
                <small className="lp-pct">Tiket dihitung aktual. Uang muka: uang makan, transport lokal, hotel, dan BBM 100%; komponen lain 0%.</small>
              ) : null}
              {tampilBiaya && adaLuarNegeriBelumKurs(detailSppd) ? <small className="lp-pct d-block mt-1">{CATATAN_KURS_PERSETUJUAN}</small> : null}
            </div>

            {tipe === 'check_document' || tipe === 'verif_document' || tipe === 'verif_realisasi' ? (
              <div className="lp-bagian">
                <p className="lp-label">{tipe === 'check_document' || tipe === 'verif_document' ? 'Dokumen untuk diperiksa' : 'Laporan realisasi'}</p>
                {biayaMelebihi.length > 0 ? (
                  <div className="lp-peringatan-hotel" role="status">
                    <MaterialIcon icon="info" />
                    <div>
                      <strong>Biaya melebihi batas</strong>
                      {biayaMelebihi.map((x) => (
                        <p key={x.kunci}>
                          {x.jenis}
                          {x.tujuan ? ` (${x.tujuan})` : ''}: diinput <b>{rupiah(x.input)}</b>, tercover <b>{rupiah(x.bayar)}</b>
                          <small>
                            {x.ket}; selisih {rupiah(Number(x.input) - Number(x.bayar))} tidak dibayarkan
                          </small>
                        </p>
                      ))}
                    </div>
                  </div>
                ) : null}
                {tipe === 'verif_realisasi' ? (
                  fileLaporan ? (
                    <TautanBerkas href={`${baseURL}sppd/${fileLaporan}`}>Laporan Realisasi SPPD</TautanBerkas>
                  ) : (
                    <div className="lp-kosong">Laporan realisasi belum tersedia.</div>
                  )
                ) : null}
                {tipe === 'verif_realisasi' ? (
                  // dokumen dari realisasi biaya, supaya verifikator realisasi dapat memeriksanya: daftar rincian biaya aktual dan bukti yang diunggah
                  <div className="lp-dr">
                    <div className="lp-dr-kepala">
                      <span>Dokumen realisasi biaya</span>
                      <small>{dokRealisasi.length + (rincianBiaya.length > 0 ? 1 : 0)} dokumen</small>
                    </div>
                    <ul className="lp-dr-daftar">
                      {rincianBiaya.length > 0 ? (
                        <li>
                          <button type="button" className="lp-dr-baris" onClick={() => setLihatDok('rincian')}>
                            <span className="lp-dr-ikon utama" aria-hidden="true">
                              <MaterialIcon icon="receipt_long" />
                            </span>
                            <span className="lp-dr-teks">
                              <strong>Daftar rincian biaya aktual</strong>
                              <small>
                                {rincianBiaya.length} tujuan · total {rupiah(totalSemuaAktual)}
                              </small>
                            </span>
                            <span className="lp-dr-aksi">
                              Lihat <MaterialIcon icon="chevron_right" />
                            </span>
                          </button>
                        </li>
                      ) : null}
                      {dokRealisasi.map((d) => (
                        <li key={d.kunci}>
                          <a className="lp-dr-baris" href={`${baseURL}sppd/${d.path}`} target="_blank" rel="noreferrer">
                            <span className="lp-dr-ikon" aria-hidden="true">
                              <MaterialIcon icon={d.ikon} />
                            </span>
                            <span className="lp-dr-teks">
                              <strong>{d.judul}</strong>
                              {d.sub ? <small>{d.sub}</small> : null}
                            </span>
                            {d.jumlah ? <span className="lp-dr-nilai">{rupiah(d.jumlah)}</span> : null}
                            <span className="lp-dr-aksi">
                              Lihat <MaterialIcon icon="open_in_new" />
                            </span>
                          </a>
                        </li>
                      ))}
                    </ul>
                    {rincianBiaya.length === 0 ? <div className="lp-kosong">Rincian biaya realisasi belum tersedia.</div> : null}
                  </div>
                ) : null}
                {tipe === 'check_document' || tipe === 'verif_document' ? (
                  // dokumen untuk diperiksa: lihat berkasnya, lalu tandai Sesuai atau Tidak sesuai; "Tidak sesuai" langsung masuk ke catatan
                  <div className="lp-dr" style={{ marginTop: 0 }}>
                    <div className="lp-dr-kepala">
                      <span>Dokumen SPPD dan realisasi</span>
                      <small>
                        {dokGrup.filter((g) => g.berkas.length > 0 && penilaian[g.id]).length}/{dokGrup.filter((g) => g.berkas.length > 0).length} diperiksa
                      </small>
                    </div>
                    <ul className="lp-dr-daftar">
                      {dokGrup.map((g) => {
                        const ada = g.berkas.length > 0;
                        const nilai = penilaian[g.id];

                        return (
                          <li key={g.id} className={`lp-dk${nilai === 'tidak' ? ' tidak-sesuai' : nilai === 'sesuai' ? ' sesuai' : ''}`}>
                            <div className="lp-dk-atas">
                              <span className="lp-dr-ikon" aria-hidden="true">
                                <MaterialIcon icon={IKON_DOK[g.id] || 'description'} />
                              </span>
                              <span className="lp-dr-teks">
                                <strong>{g.nama}</strong>
                                <small>{ada ? `${g.berkas.length} berkas` : 'Tidak ada'}</small>
                              </span>
                              <span className="lp-seg">
                                <label className={`lp-seg-opsi${nilai === 'sesuai' ? ' aktif ya' : ''}${ada ? '' : ' nonaktif'}`} htmlFor={`sesuai-${g.id}`} title={ada ? undefined : 'Dokumen tidak ada, tidak bisa diperiksa'}>
                                  <input id={`sesuai-${g.id}`} type="radio" name={`nilai-${g.id}`} checked={nilai === 'sesuai'} disabled={!ada} onChange={() => nilaiDokumen(g.id, 'sesuai')} />
                                  Sesuai
                                </label>
                                <label className={`lp-seg-opsi${nilai === 'tidak' ? ' aktif tidak' : ''}${ada ? '' : ' nonaktif'}`} htmlFor={`tidak-${g.id}`} title={ada ? undefined : 'Dokumen tidak ada, tidak bisa diperiksa'}>
                                  <input id={`tidak-${g.id}`} type="radio" name={`nilai-${g.id}`} checked={nilai === 'tidak'} disabled={!ada} onChange={() => nilaiDokumen(g.id, 'tidak')} />
                                  Tidak sesuai
                                </label>
                              </span>
                            </div>
                            {ada ? (
                              <div className="lp-dk-berkas">
                                {g.berkas.map((b) =>
                                  b.aksi ? (
                                    <button key={b.kunci} type="button" className="lp-dk-lihat" onClick={() => setLihatDok(b.aksi)}>
                                      <MaterialIcon icon="visibility" /> {b.label}
                                    </button>
                                  ) : (
                                    <a key={b.kunci} className="lp-dk-lihat" href={`${baseURL}sppd/${b.path}`} target="_blank" rel="noreferrer">
                                      <MaterialIcon icon="visibility" /> {b.label}
                                    </a>
                                  ),
                                )}
                              </div>
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : null}

            {tipe === 'rill_pelaksana' ? (
              <div className="lp-bagian">
                <p className="lp-label">Daftar rincian pengeluaran riil perjalanan dinas</p>
                <p className="lp-pct" style={{ margin: '0 0 8px' }}>
                  Periksa dokumen di bawah. Dengan memilih Terima, tanda tangan elektronik (TTE) Anda dibubuhkan pada kolom &quot;Yang melakukan perjalanan dinas&quot;, lalu approval realisasi
                  dilanjutkan ke pemeriksa dokumen.
                </p>
                {(berkasPerDok[10] || []).length > 0 ? (
                  (berkasPerDok[10] || []).map((b) => (
                    <TautanBerkas key={b.kunci} href={`${baseURL}sppd/${b.path}`}>
                      Daftar rincian pengeluaran riil
                    </TautanBerkas>
                  ))
                ) : (
                  <div className="lp-kosong">Dokumen belum tersedia.</div>
                )}
                {(detailSppd?.approval || [])
                  .filter((a) => a.type === 'rill_admin' && a.status === 'approve')
                  .map((a) => (
                    <Baris nama="Dibuat oleh" key={a.id || a.step}>
                      <strong>{a.first_name}</strong>
                      <small className="lp-pct">Sudah menandatangani secara elektronik</small>
                    </Baris>
                  ))}
              </div>
            ) : null}

            {adalahExtend && daftarExtend.length > 0 ? (
              <div className="lp-bagian">
                <p className="lp-label">Pengajuan perpanjangan</p>
                {daftarExtend.map((item) => (
                  <div className="lp-tujuan-kartu" key={item.id || `${item.detail_tujuan}-${item.start}`}>
                    <Baris nama="Jenis">{item.tipe === 'tujuan_baru' ? 'Tujuan baru' : 'Tambah hari tujuan yang ada'}</Baris>
                    <Baris nama="Tujuan">{item.tipe === 'tujuan_baru' ? item.nama_tujuan_baru : item.detail_tujuan}</Baris>
                    {item.tipe === 'tujuan_baru' ? <Baris nama="Kategori / moda">{[item.kategori_nama, item.moda].filter(Boolean).join(' · ') || '-'}</Baris> : null}
                    {item.butuh_proses ? <Baris nama="Tiket">{item.perlu_tiket ? 'Perlu (divisi umum)' : 'Tidak perlu'}</Baris> : null}
                    {Number(item.bbm) > 0 ? <Baris nama="Uang BBM">{rupiah(item.bbm)}</Baris> : null}
                    <Baris nama="Mulai">{item.start}</Baris>
                    <Baris nama="Hingga">{item.end}</Baris>
                    <Baris nama="Alasan">{item.alasan}</Baris>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="lp-bagian">
              <p className="lp-label">Keputusan</p>
              <div className="lp-keputusan">
                <label className={`lp-keputusan-opsi${stat === 'approve' ? ' aktif ya' : ''}${adaTidakSesuai ? ' nonaktif' : ''}`} htmlFor="keputusan-terima" title={adaTidakSesuai ? 'Ada dokumen yang tidak sesuai, sehingga hanya bisa ditolak' : undefined}>
                  <input id="keputusan-terima" type="radio" name="keputusan" value="approve" checked={stat === 'approve'} disabled={adaTidakSesuai} onChange={() => setStat('approve')} />
                  <MaterialIcon icon="check_circle" />
                  Terima
                </label>
                <label className={`lp-keputusan-opsi${stat === 'rejected' ? ' aktif tidak' : ''}`} htmlFor="keputusan-tolak">
                  <input id="keputusan-tolak" type="radio" name="keputusan" value="rejected" checked={stat === 'rejected'} onChange={() => setStat('rejected')} />
                  <MaterialIcon icon="cancel" />
                  Tolak
                </label>
              </div>
              {adaTidakSesuai ? <p className="lp-info-tolak">Ada dokumen yang ditandai Tidak sesuai, sehingga persetujuan otomatis menjadi penolakan. Catatan sudah terisi otomatis; tambahkan keterangan bila perlu.</p> : null}
              <label className="lp-field" style={{ marginTop: 12 }} htmlFor="review-catatan">
                <span className="lp-field-nama">Catatan persetujuan{stat !== 'approve' ? ' (wajib diisi)' : ' (opsional)'}</span>
                <textarea id="review-catatan" className="lp-input" rows={3} value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Tulis catatan untuk pengaju..." />
              </label>
            </div>
          </>
        ) : (
          <Loader style={{ height: '50px!important' }} />
        )}
      </div>

      <div className="lp-kaki">
        <button type="button" className="lp-tombol" onClick={toggleR}>
          Batal
        </button>
        <button type="button" className={`lp-tombol utama${stat === 'rejected' ? ' tolak' : ''}`} onClick={submit} disabled={!detailSppd || mengirim}>
          {mengirim ? 'Mengirim...' : stat === 'approve' ? 'Kirim persetujuan' : 'Kirim penolakan'}
        </button>
      </div>
    </Modal>

    <Modal isOpen={!!lihatDok} toggle={() => setLihatDok(null)} size={lihatDok === 'rincian' ? 'xl' : 'lg'} centered scrollable fullscreen="md" contentClassName="lp" className={lihatDok === 'rincian' ? 'lp-modal-lebar' : undefined}>
      <div className="lp-head">
        <div className="lp-head-ikon" aria-hidden="true">
          <MaterialIcon icon={lihatDok === 'rincian' ? 'receipt_long' : 'description'} />
        </div>
        <div className="lp-head-teks">
          <h5 className="lp-judul">{JUDUL_DOK[lihatDok] || 'Dokumen'}</h5>
          <p className="lp-sub">Nomor SPPD: {(detailSppd?.nomor_sppd || '-').replaceAll('ST', 'SPPD')}</p>
        </div>
        <button type="button" className="lp-tutup" onClick={() => setLihatDok(null)} aria-label="Tutup">
          <MaterialIcon icon="close" />
        </button>
      </div>
      <div className="lp-badan">
        <div className="lp-bagian">
          <div className="lp-baris-grid">
            <Baris nama="ID Karyawan">{detailSppd?.employe_id}</Baris>
            <Baris nama="Nama yang melakukan perjalanan dinas">{detailSppd?.nama}</Baris>
            <Baris nama="Jabatan">{detailSppd?.jabatan}</Baris>
            <Baris nama="Golongan / Rate">{detailSppd?.golongan}</Baris>
            {lihatDok === 'st' ? <Baris nama="Internal / Eksternal">{detailSppd?.pihak_name}</Baris> : null}
            {lihatDok === 'st' ? <Baris nama="Aturan perusahaan">{detailSppd?.dasar_ketetapan}</Baris> : null}
            {lihatDok === 'st' ? <Baris nama="Diajukan">{tgl(detailSppd?.created_at, 'DD MMM YYYY HH:mm')}</Baris> : null}
          </div>
        </div>

        {lihatDok === 'rincian' ? (
          <>
            <div className="lp-bagian">
              <div className="lp-baris-grid">
                <Baris nama="No. Surat Tugas">{detailSppd?.nomor_sppd || '-'}</Baris>
                <Baris nama="Tanggal pelaksanaan SPPD">{periodeText(rincianBiaya[0] && { rill_wb: rincianBiaya[0].rill_wb, rill_wt: rincianBiaya[rincianBiaya.length - 1].rill_wt }) || '-'}</Baris>
              </div>
            </div>
            {rincianBiaya.map((r, n) => {
              const { baris, total } = susunRincianAktual(
                r,
                tujuan.find((t) => t.id === r.id_tujuan),
                (detailSppd?.proses_tiket || []).filter((x) => String(x.id_tujuan) === String(r.id_tujuan)),
              );
              let terakhirNo = null;

              return (
                <div className="lp-bagian" key={r.id}>
                  <p className="lp-label">
                    Tujuan {n + 1}: {r.detail_tujuan}
                  </p>
                  <div className="lp-ra-gulir">
                    <table className="lp-rb-tabel lp-rb-kotak lp-ra">
                      <thead>
                        <tr>
                          <th>No</th>
                          <th>Uraian</th>
                          <th>Tanggal</th>
                          <th>Sarana pembayaran</th>
                          <th>Pembelian sarana</th>
                          <th className="lp-ra-tengah">Qty</th>
                          <th className="lp-ra-tengah">%</th>
                          <th className="lp-rb-nilai">@</th>
                          <th className="lp-rb-nilai">Jumlah</th>
                          <th>Dibayar oleh</th>
                        </tr>
                      </thead>
                      <tbody>
                        {baris.map((b, i) => {
                          const pertama = b.no !== terakhirNo;
                          terakhirNo = b.no;

                          return (
                            // eslint-disable-next-line react/no-array-index-key
                            <tr key={`${b.no}-${i}`} className={pertama ? undefined : 'lp-ra-lanjut'}>
                              <td>{pertama ? b.no : ''}</td>
                              <td>
                                {pertama ? b.uraian : ''}
                                {b.catatan ? <small className="lp-ra-catatan">{b.catatan}</small> : null}
                              </td>
                              <td>{b.tanggal}</td>
                              <td>{b.sarana}</td>
                              <td>{b.pembelian}</td>
                              <td className="lp-ra-tengah">{Number(b.qty.toFixed(2))}</td>
                              <td className="lp-ra-tengah">{Math.round(b.persen * 100)}%</td>
                              <td className="lp-rb-nilai">{rupiah(b.tarif)}</td>
                              <td className="lp-rb-nilai">{rupiah(b.jumlah)}</td>
                              <td>{b.dibayar}</td>
                            </tr>
                          );
                        })}
                        <tr className="lp-rb-total">
                          <td colSpan={8}>Total jumlah</td>
                          <td className="lp-rb-nilai">{rupiah(total)}</td>
                          <td />
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
            <div className="lp-bagian">
              <p className="lp-label">Ringkasan biaya</p>
              <table className="lp-rb-tabel lp-rb-kotak">
                <tbody>
                  <tr>
                    <td>Total semua aktual biaya</td>
                    <td className="lp-rb-nilai">{rupiah(totalSemuaAktual)}</td>
                  </tr>
                  <tr>
                    <td>
                      Bayar vendor
                      <small className="lp-pct">Tiket yang dibayar ke vendor</small>
                    </td>
                    <td className="lp-rb-nilai">{rupiah(bayarVendor)}</td>
                  </tr>
                  <tr>
                    <td>
                      Bayar admin
                      <small className="lp-pct">Tiket dan hotel yang dipesan admin</small>
                    </td>
                    <td className="lp-rb-nilai">{rupiah(bayarAdmin)}</td>
                  </tr>
                  <tr>
                    <td>Total aktual biaya pelaksana</td>
                    <td className="lp-rb-nilai">{rupiah(totalAktualPelaksana)}</td>
                  </tr>
                  <tr>
                    <td>Total uang muka pelaksana</td>
                    <td className="lp-rb-nilai">{rupiah(detailSppd?.uang_muka)}</td>
                  </tr>
                  <tr className="lp-rb-total">
                    <td>Total selisih biaya pelaksana</td>
                    <td className="lp-rb-nilai">{rupiah(totalAktualPelaksana - (Number(detailSppd?.uang_muka) || 0))}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </>
        ) : null}

        {lihatDok === 'st' ? (
          <div className="lp-bagian">
            <p className="lp-label">Tujuan perjalanan ({tujuan.length})</p>
            <div className="lp-tujuan-daftar">
              {tujuan.map((t) => (
                <div className="lp-tujuan-kartu" key={t.id}>
                  <div className="lp-rate-kepala">
                    <strong>{t.detail_tujuan}</strong>
                    <span className="lp-rate-chip">{t.categori_sppd || '-'}</span>
                  </div>
                  <div className="lp-rate-meta">
                    {tgl(t.waktu_berangkat, 'DD MMM YYYY HH:mm')} - {tgl(t.waktu_kembali, 'DD MMM YYYY HH:mm')} · {t.jumlah_hari} hari
                  </div>
                  <div className="lp-rate-meta">{[t.jenis_sppd, t.moda ? `moda ${t.moda}` : null, t.sumber_biaya ? `biaya ${t.sumber_biaya}` : null].filter(Boolean).join(' · ')}</div>
                  {t.tugas ? <div className="lp-tugas">{t.tugas}</div> : null}
                </div>
              ))}
            </div>
            {(detailSppd?.approval || []).filter((a) => a.type === 'sign').map((a) => (
              <Baris nama="Penandatangan" key={a.id || a.step}>
                <strong>{a.first_name}</strong>
                <small className="lp-pct">{a.status === 'approve' ? 'Sudah menandatangani' : 'Belum menandatangani'}</small>
              </Baris>
            ))}
          </div>
        ) : null}

        {lihatDok === 'hotel' ? (
          <div className="lp-bagian">
            <p className="lp-label">Permohonan hotel 30%</p>
            {tujuan
              .filter((t) => t.tigapuluh)
              .map((t) => (
                <div className="lp-tujuan-kartu" key={t.id}>
                  <div className="lp-rate-kepala">
                    <strong>{t.detail_tujuan}</strong>
                  </div>
                  {(t.tigapuluh.rentang || [{ mulai: t.tigapuluh.mulai, selesai: t.tigapuluh.selesai }]).map((rg) => (
                    <div className="lp-rate-meta" key={`${rg.mulai}-${rg.selesai}`}>
                      {tgl(rg.mulai)} s.d. {tgl(rg.selesai)} · {Math.max(0, dayjs(rg.selesai).diff(dayjs(rg.mulai), 'day'))} malam
                    </div>
                  ))}
                </div>
              ))}
            {(detailSppd?.approval || []).filter((a) => a.type === 'approval_hotel').map((a) => (
              <Baris nama="Persetujuan" key={a.id || a.step}>
                <strong>{a.first_name}</strong>
                <small className="lp-pct">{a.status === 'approve' ? 'Disetujui' : a.status === 'rejected' ? 'Ditolak' : 'Menunggu persetujuan'}</small>
              </Baris>
            ))}
          </div>
        ) : null}

        {lihatDok === 'extend' ? (
          <div className="lp-bagian">
            <p className="lp-label">Permohonan penambahan hari</p>
            {semuaExtend.map((item) => (
              <div className="lp-tujuan-kartu" key={item.id || `${item.detail_tujuan}-${item.start}`}>
                <Baris nama="Jenis">{item.tipe === 'tujuan_baru' ? 'Tujuan baru' : 'Tambah hari tujuan yang ada'}</Baris>
                <Baris nama="Tujuan">{item.tipe === 'tujuan_baru' ? item.nama_tujuan_baru : item.detail_tujuan}</Baris>
                <Baris nama="Mulai">{item.start}</Baris>
                <Baris nama="Hingga">{item.end}</Baris>
                <Baris nama="Alasan">{item.alasan}</Baris>
                <Baris nama="Status">{item.status_approval === 'disetujui' ? 'Disetujui' : item.status_approval || 'Menunggu persetujuan'}</Baris>
              </div>
            ))}
          </div>
        ) : null}
      </div>
      <div className="lp-kaki">
        <button type="button" className="lp-tombol utama" onClick={() => setLihatDok(null)}>
          Tutup
        </button>
      </div>
    </Modal>
    </>
  );
};

ModalReview.propTypes = {
  modalR: PropTypes.bool,
  toggleR: PropTypes.func,
  sppdDetail: PropTypes.object,
  refetchNumber: PropTypes.func,
  refetchSubmitted: PropTypes.func,
};

export default ModalReview;
