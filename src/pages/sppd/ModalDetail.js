import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { Modal } from 'reactstrap';
import MaterialIcon from '@material/react-material-icon';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import Loader from '../../layouts/loader/Loader';
import rupiah from '../../utils/rupiah';
import useAxios from '../../hooks/useAxios';
import './ModalDetail.css';

// selalu berakhiran "/" supaya tautan file valid walau .env tanpa "/" di akhir
const baseURL = `${(process.env.REACT_APP_BASEURL || '').replace(/\/+$/, '')}/`;

const LABEL_REALISASI = { under_review: 'Under Review', verified: 'Verified', rejected: 'Rejected' };

const tgl = (v, pola = 'DD MMM YYYY') => (v && dayjs(v).isValid() ? dayjs(v).locale('id').format(pola) : '-');
const persen = (v) => (v === null || v === undefined || v === '' ? '' : ` (${Math.round(Number(v) * 100)}%)`);

// kotak status kecil berwarna (success | warning | danger | muted | info)
const Chip = ({ nada, children }) => <span className={`md-chip md-${nada}`}>{children}</span>;
Chip.propTypes = { nada: PropTypes.string.isRequired, children: PropTypes.node.isRequired };

const Bagian = ({ judul, ikon, aksi, children }) => (
  <section className="md-bagian">
    <header className="md-bagian-kepala">
      <h6>
        {ikon ? <MaterialIcon icon={ikon} /> : null}
        {judul}
      </h6>
      {aksi || null}
    </header>
    {children}
  </section>
);
Bagian.propTypes = { judul: PropTypes.string.isRequired, ikon: PropTypes.string, aksi: PropTypes.node, children: PropTypes.node };

// satu pasang label - nilai; baris dilewati bila nilainya kosong dan `wajib` tidak diisi
const Info = ({ nama, children, lebar }) => (
  <div className={`md-info${lebar ? ' md-lebar' : ''}`}>
    <dt>{nama}</dt>
    <dd>{children === null || children === undefined || children === '' ? '-' : children}</dd>
  </div>
);
Info.propTypes = { nama: PropTypes.string.isRequired, children: PropTypes.node, lebar: PropTypes.bool };

const ModalDetail = ({ modalD, toggleDetail, sppdDetail }) => {
  const [detailSppd, setDetailSppd] = useState();

  dayjs.locale('id');
  const api = useAxios();

  useEffect(() => {
    if (modalD && sppdDetail) {
      api.get(`dapi/sppd/pengajuan/${sppdDetail?.id}`).then((res) => {
        setDetailSppd(res.data.data);
      });
    } else {
      setDetailSppd(null);
    }
  }, [modalD, sppdDetail]);

  const d = detailSppd;
  const tujuan = d?.tujuan_sppd || [];
  const extend = (d?.ekstend || []).filter((x) => x.status_approval !== 'dibatalkan');

  const statusSppd =
    d?.current_status === 'signed'
      ? ['success', 'Approved']
      : d?.current_status === 'rejected'
      ? ['danger', 'Rejected']
      : ['warning', 'Under Review'];
  const statusReal = d?.realisasi_status
    ? [d.realisasi_status === 'verified' ? 'success' : d.realisasi_status === 'rejected' ? 'danger' : 'warning', LABEL_REALISASI[d.realisasi_status] || d.realisasi_status]
    : ['muted', 'Belum ada'];

  const biayaTujuan = (t) => {
    const baris = [
      ['Uang makan', rupiah(t.fix_um)],
      ['Transportasi lokal', rupiah(t.fix_tl)],
      ['Uang saku', rupiah(t.fix_us)],
      ['Hotel', Number(t.fix_hotel) > 0 ? rupiah(t.fix_hotel) : t.share_label ? `Sharing dengan SPPD No. ${t.share_label}` : '-'],
    ];
    if (Number(t.bbm) > 0) baris.push(['Uang BBM', rupiah(t.bbm)]);
    baris.push(['Tiket', Number(t.fix_tiket) > 0 ? rupiah(t.fix_tiket) : 'Aktual **']);

    return baris;
  };

  return (
    <Modal isOpen={modalD} toggle={toggleDetail} size="xl" scrollable fullscreen="md" className="md-modal" contentClassName="md-isi">
      <div className="md-atas">
        <div>
          <span className="md-judul">Detail Pengajuan</span>
          {d ? <span className="md-sub">{d.nomor_sppd}</span> : null}
        </div>
        <button type="button" className="md-tutup" onClick={toggleDetail} aria-label="Tutup">
          <MaterialIcon icon="close" />
        </button>
      </div>

      <div className="md-badan">
        {d ? (
          <>
            {/* ringkasan: status, pengaju, dan total biaya */}
            <div className="md-ringkas">
              <div className="md-ringkas-kiri">
                <div className="md-nomor">{d.nomor_sppd}</div>
                <div className="md-chips">
                  <Chip nada={statusSppd[0]}>SPPD: {statusSppd[1]}</Chip>
                  <Chip nada={statusReal[0]}>Realisasi: {statusReal[1]}</Chip>
                  {d.tigap ? <Chip nada="info">Hotel 30%</Chip> : null}
                  {extend.length > 0 ? <Chip nada="info">Extend {extend.length}x</Chip> : null}
                </div>
                <div className="md-meta">
                  Diajukan {tgl(d.created_at, 'dddd, DD MMMM YYYY HH:mm')}
                  {d.first_name ? ` oleh ${d.first_name}` : ''}
                </div>
              </div>
              <div className="md-ringkas-kanan">
                <div className="md-angka">
                  <span>Total perkiraan biaya</span>
                  <strong>{rupiah(d.perkiraan_total)}</strong>
                </div>
                <div className="md-angka">
                  <span>Uang muka</span>
                  <strong>{rupiah(d.uang_muka)}</strong>
                </div>
              </div>
            </div>

            <Bagian judul="Pelaksana" ikon="person">
              <dl className="md-grid">
                <Info nama="Nama">
                  <strong>{d.nama}</strong>
                </Info>
                <Info nama="ID karyawan">{d.employe_id}</Info>
                <Info nama="Jabatan">{d.jabatan}</Info>
                <Info nama="Golongan / rate">{d.golongan}</Info>
                <Info nama="Internal / eksternal">{d.pihak_name}</Info>
                <Info nama="Aturan perusahaan">{d.dasar_ketetapan}</Info>
                {d.narasi_st ? (
                  <Info nama="Narasi surat tugas" lebar>
                    {d.narasi_st}
                  </Info>
                ) : null}
              </dl>
            </Bagian>

            <Bagian judul={`Tujuan perjalanan dinas (${tujuan.length})`} ikon="place">
              <div className="md-tujuan-daftar">
                {tujuan.map((t, i) => (
                  <article className="md-tujuan" key={t.id}>
                    <div className="md-tujuan-kepala">
                      <span className="md-nomor-tujuan">{i + 1}</span>
                      <div className="md-tujuan-judul">
                        <strong>{t.detail_tujuan || t.categori_sppd}</strong>
                        <small>{[t.categori_sppd, t.jenis_sppd, t.moda ? `moda ${t.moda}` : null].filter(Boolean).join(' · ')}</small>
                      </div>
                      <Chip nada="muted">{t.jumlah_hari} hari</Chip>
                    </div>

                    <div className="md-waktu">
                      <div>
                        <span>Berangkat</span>
                        <strong>{tgl(t.waktu_berangkat, 'ddd, DD MMM YYYY HH:mm')}</strong>
                        <small>rate {persen(t.rate_wb).replace(/[() ]/g, '') || '-'}</small>
                      </div>
                      <MaterialIcon icon="arrow_forward" className="md-panah" />
                      <div>
                        <span>Tiba kembali</span>
                        <strong>{tgl(t.waktu_kembali, 'ddd, DD MMM YYYY HH:mm')}</strong>
                        <small>rate {persen(t.rate_wt).replace(/[() ]/g, '') || '-'}</small>
                      </div>
                    </div>

                    <dl className="md-grid">
                      <Info nama="Dasar SPPD">
                        {t.dasar_sppd}
                        {t.file_undangan && t.file_undangan !== '-' ? (
                          <a className="md-tautan" href={`${baseURL}sppd/${t.file_undangan}`} target="_blank" rel="noreferrer">
                            <MaterialIcon icon="description" /> Lihat berkas
                          </a>
                        ) : null}
                      </Info>
                      <Info nama="Sumber biaya">{t.sumber_biaya}</Info>
                      <Info nama="RKAP">{t.renbis}</Info>
                      <Info nama="Klasifikasi bisnis">{t.k_bisnis}</Info>
                      <Info nama="Tugas" lebar>
                        {t.tugas}
                      </Info>
                      <Info nama="Tiket">
                        {t.perlu_tiket === 0 ? 'Tidak perlu (langsung ke keuangan)' : t.perlu_tiket === 2 ? 'Dipesan admin/mandiri (langsung ke keuangan)' : 'Dipesan divisi umum'}
                      </Info>
                      <Info nama="Hotel dipesan oleh">{t.hotel_oleh === 'admin' ? 'Admin (tidak termasuk uang muka)' : t.hotel_oleh === 'tidak' ? 'Tidak menginap' : 'Yang berangkat'}</Info>
                      <Info nama="Transportasi lokal">{t.transport_lokal === 'vendor' ? 'Vendor (tidak termasuk uang muka)' : t.transport_lokal === 'kantor' ? 'Kendaraan kantor (tidak dihitung)' : 'Mandiri'}</Info>
                      {t.tigapuluh ? (
                        <Info nama="Hotel 30%">
                          {(t.tigapuluh.rentang || [{ mulai: t.tigapuluh.mulai, selesai: t.tigapuluh.selesai }]).map((rg) => (
                            <span className="md-baris-kecil" key={`${rg.mulai}-${rg.selesai}`}>
                              {tgl(rg.mulai)} s.d. {tgl(rg.selesai)}
                            </span>
                          ))}
                        </Info>
                      ) : null}
                    </dl>

                    <div className="md-biaya">
                      {biayaTujuan(t).map(([nama, nilai]) => (
                        <div className="md-biaya-baris" key={nama}>
                          <span>{nama}</span>
                          <span>{nilai}</span>
                        </div>
                      ))}
                      <div className="md-biaya-baris md-total">
                        <span>Total perkiraan</span>
                        <span>{rupiah(t.total_biaya)}</span>
                      </div>
                      {Number(t.uang_muka) > 0 ? (
                        <div className="md-biaya-baris md-redup">
                          <span>Uang muka</span>
                          <span>{rupiah(t.uang_muka)}</span>
                        </div>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
              <p className="md-catatan">** Sesuai dengan rate golongan yang telah ditetapkan.</p>
            </Bagian>

            {extend.length > 0 ? (
              <Bagian judul={`Penambahan hari / extend (${extend.length})`} ikon="event_repeat">
                <div className="md-daftar">
                  {extend.map((x) => (
                    <div className="md-daftar-baris" key={x.id || `${x.detail_tujuan}-${x.start}`}>
                      <div className="md-daftar-utama">
                        <strong>{x.tipe === 'tujuan_baru' ? `Tujuan baru: ${x.nama_tujuan_baru || '-'}` : `Tambah hari: ${x.detail_tujuan || '-'}`}</strong>
                        <small>
                          {tgl(x.start)} s.d. {tgl(x.end)}
                          {x.alasan ? ` · ${x.alasan}` : ''}
                        </small>
                      </div>
                      <Chip nada={x.status_approval === 'disetujui' ? 'success' : x.status_approval === 'ditolak' ? 'danger' : 'warning'}>
                        {x.status_approval === 'disetujui' ? 'Disetujui' : x.status_approval === 'ditolak' ? 'Ditolak' : 'Menunggu'}
                      </Chip>
                    </div>
                  ))}
                </div>
              </Bagian>
            ) : null}
          </>
        ) : (
          <Loader style={{ height: '50px!important' }} />
        )}
      </div>
    </Modal>
  );
};

ModalDetail.propTypes = {
  modalD: PropTypes.bool,
  toggleDetail: PropTypes.func,
  sppdDetail: PropTypes.object,
};
export default ModalDetail;
