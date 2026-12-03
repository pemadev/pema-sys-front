import React, { useState, useEffect, useMemo } from 'react';
import PropTypes from 'prop-types';
import { Modal } from 'reactstrap';
import MaterialIcon from '@material/react-material-icon';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import Loader from '../../layouts/loader/Loader';
import useAxios from '../../hooks/useAxios';
import './ModalLogs.css';

const ModalLogs = ({ modalLog, toggleLog, sppdDetail }) => {
  const [log, setLog] = useState();
  const [terbaruDulu, setTerbaruDulu] = useState(true);

  dayjs.locale('id');
  const api = useAxios();

  useEffect(() => {
    if (modalLog && sppdDetail) {
      api.get(`dapi/sppd/pengajuan/${sppdDetail?.id}`).then((res) => {
        // log dobel (user, aktivitas, dan waktu sama sampai menit) hanya ditampilkan satu kali
        const lihat = new Set();
        setLog(
          (res.data.data.log_pengajuan || []).filter((l) => {
            const kunci = `${l.employe_id}|${l.activity}|${dayjs(l.created_at).format('YYYY-MM-DD HH:mm')}`;
            if (lihat.has(kunci)) return false;
            lihat.add(kunci);

            return true;
          }),
        );
      });
    } else {
      setLog(null);
    }
  }, [modalLog, sppdDetail]);

  // kelompokkan per tanggal; urutan mengikuti pilihan (terbaru atau terlama di atas)
  const kelompok = useMemo(() => {
    const urut = [...(log || [])].sort((a, b) => dayjs(a.created_at).valueOf() - dayjs(b.created_at).valueOf() || a.id - b.id);
    if (terbaruDulu) urut.reverse();
    const peta = new Map();
    urut.forEach((l) => {
      const kunci = dayjs(l.created_at).format('YYYY-MM-DD');
      if (!peta.has(kunci)) peta.set(kunci, []);
      peta.get(kunci).push(l);
    });

    return Array.from(peta.entries());
  }, [log, terbaruDulu]);

  return (
    <Modal isOpen={modalLog} toggle={toggleLog} size="lg" scrollable fullscreen="sm" className="ml-modal" contentClassName="ml-isi">
      <div className="ml-atas">
        <div className="ml-judul-blok">
          <span className="ml-judul">Riwayat Pengajuan</span>
          <span className="ml-sub">{[sppdDetail?.nomor_sppd, sppdDetail?.nama].filter(Boolean).join(' · ')}</span>
        </div>
        <button type="button" className="ml-tutup" onClick={toggleLog} aria-label="Tutup">
          <MaterialIcon icon="close" />
        </button>
      </div>

      {log && log.length > 0 ? (
        <div className="ml-bar">
          <span>{log.length} aktivitas</span>
          <button type="button" className="ml-urut" onClick={() => setTerbaruDulu((v) => !v)}>
            <MaterialIcon icon={terbaruDulu ? 'arrow_downward' : 'arrow_upward'} />
            {terbaruDulu ? 'Terbaru di atas' : 'Terlama di atas'}
          </button>
        </div>
      ) : null}

      <div className="ml-badan">
        {log ? (
          log.length ? (
            kelompok.map(([tanggal, daftar]) => (
              <section className="ml-hari" key={tanggal}>
                <h6 className="ml-tanggal">{dayjs(tanggal).locale('id').format('dddd, DD MMMM YYYY')}</h6>
                <ol className="ml-daftar">
                  {daftar.map((item) => (
                    <li key={item.id} className="ml-baris">
                      <span className="ml-jam">{dayjs(item.created_at).format('HH:mm')}</span>
                      <span className="ml-titik" aria-hidden="true" />
                      <div className="ml-isi-baris">
                        <p className="ml-aktivitas">{item.activity}</p>
                        <span className="ml-oleh">
                          {item.first_name}
                          {item.position_name ? <span className="ml-jabatan"> · {item.position_name}</span> : null}
                        </span>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            ))
          ) : (
            <div className="ml-kosong">
              <MaterialIcon icon="history" />
              <span>Belum ada riwayat aktivitas</span>
            </div>
          )
        ) : (
          <Loader style={{ height: '50px!important' }} />
        )}
      </div>
    </Modal>
  );
};

ModalLogs.propTypes = {
  modalLog: PropTypes.bool,
  toggleLog: PropTypes.func,
  sppdDetail: PropTypes.object,
};

export default ModalLogs;
