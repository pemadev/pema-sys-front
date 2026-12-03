import React, { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { Modal } from 'reactstrap';
import MaterialIcon from '@material/react-material-icon';
import dayjs from 'dayjs';
import 'dayjs/locale/id';

import Loader from '../../layouts/loader/Loader';
import useAxios from '../../hooks/useAxios';
import labelLangkah from './labelLangkah';
import './ModalApproval.css';

// status satu langkah: kelas warna, ikon, dan teks
const statusLangkah = (s) => {
  if (s === 'approve') return { kelas: 'ma-selesai', ikon: 'check', teks: 'Disetujui' };
  if (s === 'rejected' || s === 'reject') return { kelas: 'ma-ditolak', ikon: 'close', teks: 'Reject' };

  return { kelas: 'ma-menunggu', ikon: 'schedule', teks: 'Menunggu persetujuan' };
};

// penolakan pada tahap realisasi menahan langkah berikutnya sampai admin memperbaiki dan mengirim ulang realisasi
const TIPE_REALISASI = ['check_document', 'verif_document', 'verif_realisasi'];
const adalahTolak = (st) => st === 'rejected' || st === 'reject';

const ModalApproval = ({ modalA, toggleApproval, sppdDetail }) => {
  const [detail, setDetail] = useState();

  dayjs.locale('id');
  const api = useAxios();

  useEffect(() => {
    if (modalA && sppdDetail) {
      api.get(`dapi/sppd/pengajuan/${sppdDetail?.id}`).then((res) => {
        setDetail(res.data.data);
      });
    } else {
      setDetail(null);
    }
  }, [modalA, sppdDetail]);

  // nomor step di database bisa tidak berurutan, jadi tampilan mengikuti urutan daftar
  const langkah = detail?.approval || [];
  const selesai = langkah.filter((s) => s.status === 'approve').length;
  const ditolak = langkah.some((s) => s.status === 'rejected' || s.status === 'reject');
  // langkah yang sedang ditunggu: yang pertama belum diputuskan (bila tidak ada yang ditolak)
  const berjalan = ditolak ? null : langkah.find((s) => !s.status);
  const persen = langkah.length ? Math.round((selesai / langkah.length) * 100) : 0;

  return (
    <Modal isOpen={modalA} toggle={toggleApproval} size="lg" scrollable fullscreen="sm" className="ma-modal" contentClassName="ma-isi">
      <div className="ma-atas">
        <div className="ma-judul-blok">
          <span className="ma-judul">Status Pengajuan</span>
          <span className="ma-sub">{[sppdDetail?.nomor_sppd, sppdDetail?.nama].filter(Boolean).join(' · ')}</span>
        </div>
        <button type="button" className="ma-tutup" onClick={toggleApproval} aria-label="Tutup">
          <MaterialIcon icon="close" />
        </button>
      </div>

      {detail && langkah.length > 0 ? (
        <div className="ma-ringkas">
          <div className="ma-ringkas-teks">
            <strong>
              {selesai} dari {langkah.length} langkah disetujui
            </strong>
            <span className={ditolak ? 'ma-t-ditolak' : berjalan ? 'ma-t-menunggu' : 'ma-t-selesai'}>
              {ditolak ? 'Ada langkah yang di-reject' : berjalan ? `Menunggu: ${labelLangkah(berjalan.type)}` : 'Seluruh persetujuan selesai'}
            </span>
          </div>
          <div className="ma-bar" role="progressbar" aria-valuenow={persen} aria-valuemin={0} aria-valuemax={100}>
            <span className={ditolak ? 'ma-bar-ditolak' : ''} style={{ width: `${persen}%` }} />
          </div>
        </div>
      ) : null}

      <div className="ma-badan">
        {detail ? (
          langkah.length ? (
            <ol className="ma-alur">
              {langkah.map((s, i) => {
                const tertahan = !s.status && langkah.slice(0, i).some((x) => TIPE_REALISASI.includes(x.type) && adalahTolak(x.status));
                const st = tertahan ? { kelas: 'ma-menunggu', ikon: 'pause_circle', teks: 'Tertahan, menunggu perbaikan admin' } : statusLangkah(s.status);
                const sekarang = berjalan && berjalan.step === s.step && berjalan.type === s.type;

                return (
                  <li key={`${s.step}-${s.type}`} className={`${st.kelas}${sekarang ? ' ma-sekarang' : ''}`}>
                    <span className="ma-penanda" aria-hidden="true">
                      <MaterialIcon icon={st.ikon} />
                    </span>
                    <div className="ma-kartu">
                      <div className="ma-kartu-atas">
                        <strong className="ma-langkah">{labelLangkah(s.type)}</strong>
                        {/* langkah yang sudah disetujui tidak diberi teks status: ikon centang, nama, dan waktu sudah cukup */}
                        {s.status === 'approve' ? null : <span className="ma-status">{st.teks}</span>}
                      </div>
                      <div className="ma-orang">{s.first_name}</div>
                      {s.position_name ? <div className="ma-jabatan">{s.position_name}</div> : null}
                      {s.status ? <div className="ma-waktu">{dayjs(s.updated_at).locale('id').format('dddd, DD MMMM YYYY HH:mm')}</div> : null}
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : (
            <div className="ma-kosong">
              <MaterialIcon icon="verified" />
              <span>Belum ada langkah persetujuan</span>
            </div>
          )
        ) : (
          <Loader style={{ height: '50px!important' }} />
        )}
      </div>
    </Modal>
  );
};

ModalApproval.propTypes = {
  modalA: PropTypes.bool,
  toggleApproval: PropTypes.func,
  sppdDetail: PropTypes.object,
};

export default ModalApproval;
